import assert from "node:assert/strict";
import test from "node:test";
import { createTraffic, network, serializationMs, trafficAt } from "../src/lib/traffic.js";

function walk(model, until, visit) {
    do {
        const event = model.events[0];
        const time = Math.min(until, event.time);
        const state = trafficAt(model, time);
        visit?.(state, event);
    } while (model.time < until);
}

function record(until, options = {}) {
    const model = createTraffic(options);
    const packets = new Map();

    walk(model, until, () => {
        for (const packet of model.packets) packets.set(packet.id, packet);
    });

    return { model, packets: [...packets.values()] };
}

test("frame serialization follows byte size and link capacity", () => {
    assert.equal(serializationMs(1514, 100), 0.12112);
    assert.equal(serializationMs(1514, 10), 1.2112);
    assert.equal(serializationMs(66, 10), 0.0528);
});

test("the configured 40 ms round trip adds 2 ms and 18 ms access delays", () => {
    const { packets } = record(42);
    const data = packets.find((packet) => packet.id === 0);
    const ack = packets.find((packet) => packet.reverse && packet.flow === 0);
    assert.equal(data.firstDelay, 2);
    assert.equal(data.lastDelay, 18);
    assert.equal(ack.firstDelay, 18);
    assert.equal(ack.lastDelay, 2);
    assert.equal(data.service, data.arrival);
    assert.equal(ack.service, ack.arrival);
    assert.ok(Math.abs(ack.end - data.start - 41.5168) < 1e-9);
});

test("four concurrent senders wait for ACKs after their initial windows", () => {
    const model = createTraffic();
    trafficAt(model, 0);

    for (let flow = 0; flow < 4; flow++) {
        assert.equal(
            model.packets.find((packet) => !packet.reverse && packet.flow === flow).start,
            0,
        );
    }

    trafficAt(model, 40);
    assert.deepEqual(model.stats.offered, [10, 10, 10, 10]);
    assert.deepEqual(
        model.flows.map((flow) => flow.cwnd),
        [10, 10, 10, 10],
    );

    trafficAt(model, 60);
    assert.ok(model.stats.offered.every((count) => count > 10));
    assert.ok(model.flows.every((flow) => flow.cwnd > 10));
});

test("data and acknowledgments obey every access-link serialization limit", () => {
    const { packets } = record(1200);

    for (let flow = 0; flow < 4; flow++) {
        for (const reverse of [false, true]) {
            const source = packets.filter(
                (packet) => packet.flow === flow && packet.reverse === reverse,
            );

            for (let i = 1; i < source.length; i++) {
                assert.ok(source[i].start + 1e-9 >= source[i - 1].start + source[i - 1].firstTx);
            }
        }
    }
});

test("the shared cable serializes each direction independently without added propagation", () => {
    const { packets } = record(1200);

    for (const reverse of [false, true]) {
        const transmitted = packets
            .filter((packet) => packet.reverse === reverse && packet.sent !== undefined)
            .sort((a, b) => a.service - b.service);

        for (let i = 0; i < transmitted.length; i++) {
            const packet = transmitted[i];
            assert.ok(
                Math.abs(packet.sent - packet.service - serializationMs(packet.bytes, 10)) < 1e-9,
            );
            assert.equal(packet.outlet, packet.sent);
            assert.ok(
                Math.abs(packet.end - packet.outlet - packet.lastTx - packet.lastDelay) < 1e-9,
            );

            if (i) assert.ok(packet.service + 1e-9 >= transmitted[i - 1].sent);
        }
    }
});

test("drops occur only at full queues and never change a sender window directly", () => {
    const model = createTraffic();
    let drops = 0;
    let previous = model.flows.map((flow) => flow.cwnd);

    walk(model, 1200, (state, event) => {
        assert.ok(state.queues.every((count) => count >= 0 && count <= 100));

        if (state.dropped > drops) {
            assert.equal(event.type, "arrive");
            assert.deepEqual(
                model.flows.map((flow) => flow.cwnd),
                previous,
            );
            assert.equal(event.packet.queueBefore, 100);
            assert.equal(event.packet.service, undefined);
            assert.equal(event.packet.end, undefined);
            drops = state.dropped;
        }

        previous = model.flows.map((flow) => flow.cwnd);
    });

    assert.ok(drops > 0);
});

test("every transmission is pending, delivered or dropped, and only delivered data generates ACKs", () => {
    const model = createTraffic();

    walk(model, 1800, () => {
        for (const reverse of [false, true]) {
            const direction = reverse ? 1 : 0;
            const pending = model.packets.filter(
                (packet) =>
                    packet.reverse === reverse && !packet.dropped && !(packet.end <= model.time),
            ).length;
            assert.equal(
                model.stats.created[direction],
                pending + model.stats.delivered[direction] + model.stats.dropped[direction],
            );
        }

        assert.equal(model.stats.created[1], model.stats.delivered[0]);
    });
});

test("Reno halves the window on duplicate ACK feedback and retransmits SACK holes", () => {
    const model = createTraffic();
    let recoveries = 0;
    let reduced = 0;
    let previous = model.flows.map((flow) => ({
        cwnd: flow.cwnd,
        flight: flow.flight.size,
    }));

    walk(model, 1500, (_, event) => {
        if (model.stats.recoveries > recoveries) {
            assert.equal(event.type, "deliver");
            assert.equal(event.packet.reverse, true);
            const flow = model.flows[event.packet.flow];
            assert.ok(flow.duplicateAcks >= 3);
            assert.equal(flow.ssthresh, Math.max(Math.floor(previous[flow.index].flight / 2), 2));
            assert.equal(flow.cwnd, flow.ssthresh);
            assert.ok(flow.cwnd < previous[flow.index].cwnd);
            const retry = model.packets.findLast(
                (packet) =>
                    packet.flow === flow.index &&
                    !packet.reverse &&
                    packet.retransmitted &&
                    packet.sequence === flow.acked + 1,
            );
            assert.ok(retry);
            assert.equal(retry.start, event.time);
            recoveries = model.stats.recoveries;
            reduced++;
        }

        previous = model.flows.map((flow) => ({
            cwnd: flow.cwnd,
            flight: flow.flight.size,
        }));
    });

    assert.ok(reduced >= 4);
    assert.ok(model.stats.retransmissions > 0);
    assert.ok(model.flows.every((flow) => flow.acked > 100));
});

test("SACK blocks add their actual option length to ACK serialization", () => {
    const { packets } = record(1200);
    const sacks = packets.filter((packet) => packet.reverse && packet.sacks.length);
    assert.ok(sacks.length > 0);

    for (const packet of sacks) {
        assert.ok(packet.sacks.length <= 3);
        assert.equal(packet.bytes, 66 + 4 + packet.sacks.length * 8);
        assert.equal(packet.firstTx, serializationMs(packet.bytes, 100));

        if (packet.sent !== undefined) {
            assert.ok(
                Math.abs(packet.sent - packet.service - serializationMs(packet.bytes, 10)) < 1e-9,
            );
        }
    }
});

test("congestion avoidance grows by about one segment per window of ACKs", () => {
    const model = createTraffic();
    let checked = 0;
    let previous = model.flows.map((flow) => ({
        cwnd: flow.cwnd,
        ssthresh: flow.ssthresh,
        acked: flow.acked,
        recover: flow.recover,
    }));

    walk(model, 2500, () => {
        model.flows.forEach((flow, i) => {
            const before = previous[i];

            if (
                !before.recover &&
                !flow.recover &&
                before.cwnd >= before.ssthresh &&
                flow.acked > before.acked
            ) {
                assert.ok(Math.abs(flow.cwnd - before.cwnd - 1 / before.cwnd) < 1e-9);
                checked++;
            }
        });

        previous = model.flows.map((flow) => ({
            cwnd: flow.cwnd,
            ssthresh: flow.ssthresh,
            acked: flow.acked,
            recover: flow.recover,
        }));
    });

    assert.ok(checked > 100);
});

test("propagation delay affects travel without changing the initial cable transmission", () => {
    const short = createTraffic({ receiverDelayMs: 2 });
    const long = createTraffic({ receiverDelayMs: 18 });
    trafficAt(short, 5);
    trafficAt(long, 5);
    const a = short.packets.find((packet) => packet.id === 0);
    const b = long.packets.find((packet) => packet.id === 0);
    assert.equal(a.service, b.service);
    assert.equal(a.sent, b.sent);
    assert.ok(Math.abs(b.end - a.end - 16) < 1e-9);
});

test("more bottleneck bandwidth delivers more data over the same interval", () => {
    const slow = createTraffic({ linkMbps: 5 });
    const fast = createTraffic({ linkMbps: 20 });
    trafficAt(slow, 5000);
    trafficAt(fast, 5000);
    assert.ok(fast.stats.delivered[0] > slow.stats.delivered[0] * 3);
});

test("timeout recovery retransmits remaining holes as ACKs open the restarted window", () => {
    const model = createTraffic({ queuePackets: 1 });
    let first;
    let retransmissions = 0;
    let timeouts = 0;

    walk(model, 6000, () => {
        if (!first && model.stats.timeouts > timeouts) {
            const flow = model.flows.find((item) => item.lossAt === model.time);
            first = {
                time: model.time,
                flow: flow.index,
                acked: flow.acked,
                deadline: flow.deadline,
            };
            assert.ok(first.time >= 200 && first.time < 1000);
            assert.equal(flow.cwnd, 1);
            assert.ok(flow.lossRecover > flow.acked);
        }

        if (first && model.time < first.deadline) {
            const flow = model.flows[first.flow];
            retransmissions = Math.max(retransmissions, flow.acked - first.acked);
        }

        timeouts = model.stats.timeouts;
    });

    assert.ok(first);
    assert.ok(retransmissions > 1);
    assert.ok(model.flows.every((flow) => flow.acked > 2));
    assert.ok(model.flows.every((flow) => flow.flight.size <= network.receiveWindowPackets));
});

test("streams continue past the old cutoff with bounded records and visible packet count", () => {
    const model = createTraffic();
    let active = 0;
    let packets = 0;
    let events = 0;

    for (let time = 0; time <= 60000; time += 10) {
        const state = trafficAt(model, time);
        active = Math.max(active, state.active.length);
        packets = Math.max(packets, model.packets.length);
        events = Math.max(events, model.events.length);
        assert.ok(state.queues.every((count) => count >= 0 && count <= 100));
        assert.ok(
            model.flows.every(
                (flow) =>
                    flow.flight.size <= network.receiveWindowPackets &&
                    flow.received.size <= network.receiveWindowPackets,
            ),
        );
    }

    assert.ok(model.flows.every((flow) => flow.acked > 10000));
    assert.ok(model.stats.offered.every((count) => count > 10000));
    assert.ok(active < network.maxVisible);
    assert.ok(packets < 512);
    assert.ok(events < 512);
    const previous = model.flows.map((flow) => flow.acked);
    trafficAt(model, 61000);
    assert.ok(model.flows.every((flow, i) => flow.acked > previous[i]));
});

test("repeated timeout of the same segment backs off without halving ssthresh again", () => {
    const model = createTraffic({ queuePackets: 0 });
    trafficAt(model, 1001);
    assert.ok(
        model.flows.every((flow) => flow.cwnd === 1 && flow.ssthresh === 5 && flow.rto === 2000),
    );
    trafficAt(model, 3001);
    assert.ok(
        model.flows.every((flow) => flow.cwnd === 1 && flow.ssthresh === 5 && flow.rto === 4000),
    );
    assert.equal(model.stats.timeouts, 8);
    assert.equal(model.stats.delivered[0], 0);
});

test("views have separate clocks and a paused snapshot does not advance traffic", () => {
    const a = createTraffic();
    const b = createTraffic();
    const first = trafficAt(a, 200);
    const stats = structuredClone(a.stats);
    const second = trafficAt(a, 200);
    assert.deepEqual(second, first);
    assert.deepEqual(a.stats, stats);
    assert.equal(b.time, 0);
    assert.equal(b.nextId, 0);
    assert.throws(() => trafficAt(a, 199), RangeError);
});

test("port activity starts only when bits reach or leave that port", () => {
    const model = createTraffic();
    const before = trafficAt(model, 1.9);
    assert.ok(before.ports.flat().every((time) => time === -Infinity));
    const ingress = trafficAt(model, 2.05);
    assert.deepEqual(ingress.ports[0].slice(0, 4), [2.05, 2.05, 2.05, 2.05]);
    assert.equal(ingress.ports[0][4], -Infinity);
    const shared = trafficAt(model, 2.2);
    assert.equal(shared.ports[0][4], 2.2);
    assert.equal(shared.ports[1][4], 2.2);
});
