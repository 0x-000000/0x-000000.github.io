import { dropDuration } from "./drops.js";

export const network = {
    accessMbps: 100,
    linkMbps: 10,
    senderDelayMs: 2,
    receiverDelayMs: 18,
    queuePackets: 100,
    frameBytes: 1514,
    ackBytes: 66,
    receiveWindowPackets: 256,
    slowdown: 50,
    maxVisible: 512,
};

export function serializationMs(bytes, mbps) {
    return (bytes * 8) / (mbps * 1000);
}

function schedule(model, event) {
    let low = 0;
    let high = model.events.length;

    while (low < high) {
        const middle = (low + high) >>> 1;

        if (model.events[middle].time <= event.time) low = middle + 1;
        else high = middle;
    }

    model.events.splice(low, 0, event);
}

function armTimer(model, flow, time) {
    flow.deadline = time + flow.rto;

    if (flow.timer) {
        const timer = model.events.findIndex(
            (event) => event.type === "timeout" && event.flow === flow.index,
        );

        if (timer !== -1) model.events.splice(timer, 1);
    }

    flow.timer = true;
    schedule(model, { type: "timeout", flow: flow.index, time: flow.deadline });
}

function send(model, flow, sequence, time) {
    const settings = model.settings;
    const start = Math.max(time, flow.senderFree);
    const duration = serializationMs(settings.frameBytes, settings.accessMbps);
    let segment = flow.flight.get(sequence);

    if (segment) {
        segment.transmissions++;
        segment.resent = true;
        model.stats.retransmissions++;
    } else {
        segment = {
            sequence,
            start,
            transmissions: 1,
            sacked: false,
            resent: false,
        };
        flow.flight.set(sequence, segment);
    }

    segment.lastSent = start;
    flow.senderFree = start + duration;

    const packet = {
        id: model.nextId++,
        flow: flow.index,
        sequence,
        retransmitted: segment.transmissions > 1,
        bytes: settings.frameBytes,
        reverse: false,
        start,
        arrival: start + duration + settings.senderDelayMs,
        firstTx: duration,
        firstDelay: settings.senderDelayMs,
        lastTx: duration,
        lastDelay: settings.receiverDelayMs,
    };

    model.packets.push(packet);
    model.stats.created[0]++;
    model.stats.offered[flow.index]++;
    schedule(model, { type: "arrive", time: packet.arrival, packet });

    if (flow.flight.size === 1) armTimer(model, flow, start);
}

function fillWindow(model, flow, time) {
    if (flow.lossRecover) {
        let pipe = [...flow.flight.values()].filter(
            (segment) => !segment.sacked && segment.lastSent >= flow.lossAt,
        ).length;

        for (const segment of flow.flight.values()) {
            if (pipe >= Math.floor(flow.cwnd)) break;

            if (!segment.sacked && segment.lastSent < flow.lossAt) {
                send(model, flow, segment.sequence, time);
                pipe++;
            }
        }

        while (
            pipe < Math.floor(flow.cwnd) &&
            flow.next <= flow.acked + model.settings.receiveWindowPackets
        ) {
            send(model, flow, flow.next++, time);
            pipe++;
        }

        return;
    }

    if (flow.recover) {
        const segments = [...flow.flight.values()];
        const sacked = segments.filter((segment) => segment.sacked);

        for (const segment of segments) {
            if (segment.sacked) continue;

            segment.lost =
                segment.forced ||
                sacked.filter((other) => other.sequence > segment.sequence).length >= 3;
        }

        let pipe = segments.filter(
            (segment) => !segment.sacked && (!segment.lost || segment.resent),
        ).length;

        for (const segment of segments) {
            if (pipe >= Math.floor(flow.cwnd)) break;

            if (segment.lost && !segment.sacked && !segment.resent) {
                send(model, flow, segment.sequence, time);
                pipe++;
            }
        }

        while (
            pipe < Math.floor(flow.cwnd) &&
            flow.next <= flow.acked + model.settings.receiveWindowPackets
        ) {
            send(model, flow, flow.next++, time);
            pipe++;
        }

        return;
    }

    while (
        flow.flight.size < Math.floor(flow.cwnd) &&
        flow.next <= flow.acked + model.settings.receiveWindowPackets
    ) {
        send(model, flow, flow.next++, time);
    }
}

function acknowledge(model, packet, time) {
    const flow = model.flows[packet.flow];
    const blocks = [];

    if (packet.sequence >= flow.expected) flow.received.add(packet.sequence);

    while (flow.received.delete(flow.expected)) flow.expected++;

    for (const sequence of [...flow.received].sort((a, b) => a - b)) {
        const last = blocks.at(-1);

        if (last && last[1] + 1 === sequence) last[1] = sequence;
        else blocks.push([sequence, sequence]);
    }

    const recent = blocks.findIndex(
        ([first, last]) => packet.sequence >= first && packet.sequence <= last,
    );

    if (recent >= 0) blocks.unshift(...blocks.splice(recent, 1));

    const sacks = blocks.slice(0, 3);
    const bytes = model.settings.ackBytes + (sacks.length ? 4 + sacks.length * 8 : 0);
    const duration = serializationMs(bytes, model.settings.accessMbps);
    const start = Math.max(time, flow.ackFree);
    flow.ackFree = start + duration;

    const ack = {
        id: model.nextId++,
        parent: packet.id,
        flow: packet.flow,
        ack: flow.expected - 1,
        sacks,
        bytes,
        reverse: true,
        start,
        arrival: start + duration + model.settings.receiverDelayMs,
        firstTx: duration,
        firstDelay: model.settings.receiverDelayMs,
        lastTx: duration,
        lastDelay: model.settings.senderDelayMs,
    };

    model.packets.push(ack);
    model.stats.created[1]++;
    schedule(model, { type: "arrive", time: ack.arrival, packet: ack });
}

function receiveAck(model, packet, time) {
    const flow = model.flows[packet.flow];
    const advanced = packet.ack > flow.acked;
    const recovering = Boolean(flow.recover);

    for (const segment of flow.flight.values()) {
        if (
            packet.sacks.some(
                ([first, last]) => segment.sequence >= first && segment.sequence <= last,
            )
        ) {
            segment.sacked = true;
        }
    }

    if (advanced) {
        const acknowledged = [...flow.flight.values()].filter(
            (segment) => segment.sequence <= packet.ack,
        );

        if (acknowledged.length && acknowledged.every((segment) => segment.transmissions === 1)) {
            const sample = time - acknowledged.at(-1).start;

            if (flow.srtt === null) {
                flow.srtt = sample;
                flow.rttvar = sample / 2;
            } else {
                flow.rttvar = flow.rttvar * 0.75 + Math.abs(flow.srtt - sample) * 0.25;
                flow.srtt = flow.srtt * 0.875 + sample * 0.125;
            }

            flow.rto = Math.max(200, flow.srtt + Math.max(1, 4 * flow.rttvar));
        }

        for (const segment of acknowledged) flow.flight.delete(segment.sequence);

        flow.acked = packet.ack;
        flow.duplicateAcks = 0;

        if (flow.lossRecover && packet.ack >= flow.lossRecover) flow.lossRecover = 0;

        if (flow.recover && packet.ack >= flow.recover) {
            flow.recover = 0;
            flow.cwnd = flow.ssthresh;

            for (const segment of flow.flight.values()) {
                segment.resent = false;
                segment.forced = false;
            }
        } else if (!recovering) {
            flow.cwnd += flow.cwnd < flow.ssthresh ? 1 : 1 / flow.cwnd;
        }

        armTimer(model, flow, time);
    } else if (packet.ack === flow.acked && flow.flight.size) {
        flow.duplicateAcks++;
    }

    if (!flow.recover && !flow.lossRecover && flow.duplicateAcks >= 3) {
        flow.ssthresh = Math.max(Math.floor(flow.flight.size / 2), 2);
        flow.cwnd = flow.ssthresh;
        flow.recover = flow.next - 1;
        const missing = flow.flight.values().next().value;
        missing.forced = true;
        send(model, flow, missing.sequence, time);
        model.stats.recoveries++;
    }

    fillWindow(model, flow, time);

    if (!flow.flight.size) flow.deadline = Infinity;
}

function arrive(model, packet) {
    const direction = model.directions[packet.reverse ? 1 : 0];

    while (direction.waiting.length && direction.waiting[0] <= packet.arrival + 1e-9) {
        direction.waiting.shift();
    }

    packet.queueBefore = direction.waiting.length;

    if (packet.queueBefore >= model.settings.queuePackets) {
        packet.dropped = true;
        model.stats.dropped[packet.reverse ? 1 : 0]++;

        return;
    }

    packet.service = Math.max(packet.arrival, direction.free);
    packet.sent = packet.service + serializationMs(packet.bytes, model.settings.linkMbps);
    direction.free = packet.sent;

    if (packet.service > packet.arrival) direction.waiting.push(packet.service);

    packet.outlet = Math.max(packet.sent, direction.receiverFree[packet.flow]);
    direction.receiverFree[packet.flow] = packet.outlet + packet.lastTx;
    packet.end = packet.outlet + packet.lastTx + packet.lastDelay;
    schedule(model, { type: "deliver", time: packet.end, packet });
}

function timeout(model, flow, time) {
    flow.timer = false;

    if (!flow.flight.size) return;

    if (time < flow.deadline) {
        flow.timer = true;
        schedule(model, { type: "timeout", flow: flow.index, time: flow.deadline });

        return;
    }

    const oldest = flow.flight.keys().next().value;

    if (flow.timedOutSequence !== oldest) {
        flow.ssthresh = Math.max(Math.floor(flow.flight.size / 2), 2);
    }

    flow.timedOutSequence = oldest;
    flow.cwnd = 1;
    flow.recover = 0;
    flow.lossRecover = flow.next - 1;
    flow.lossAt = time;
    flow.duplicateAcks = 0;
    flow.rto = Math.min(flow.rto * 2, 60000);
    model.stats.timeouts++;

    for (const segment of flow.flight.values()) {
        segment.sacked = false;
        segment.resent = false;
        segment.forced = false;
    }

    send(model, flow, oldest, time);
    armTimer(model, flow, time);
}

export function createTraffic(options = {}) {
    return {
        settings: { ...network, ...options },
        time: 0,
        nextId: 0,
        pruneAt: 32,
        packets: [],
        events: [0, 1, 2, 3].map((flow) => ({
            type: "open",
            flow,
            time: 0,
        })),
        ports: Array.from({ length: 2 }, () => Array(5).fill(-Infinity)),
        directions: Array.from({ length: 2 }, () => ({
            free: 0,
            waiting: [],
            receiverFree: [0, 0, 0, 0],
        })),
        flows: [0, 1, 2, 3].map((index) => ({
            index,
            cwnd: 10,
            ssthresh: Infinity,
            next: 1,
            acked: 0,
            expected: 1,
            duplicateAcks: 0,
            recover: 0,
            lossRecover: 0,
            lossAt: -Infinity,
            timedOutSequence: null,
            flight: new Map(),
            received: new Set(),
            senderFree: 0,
            ackFree: 0,
            rto: 1000,
            srtt: null,
            rttvar: null,
            deadline: Infinity,
            timer: false,
        })),
        stats: {
            created: [0, 0],
            delivered: [0, 0],
            dropped: [0, 0],
            offered: [0, 0, 0, 0],
            retransmissions: 0,
            recoveries: 0,
            timeouts: 0,
        },
    };
}

export function trafficAt(model, time) {
    if (time < model.time) throw new RangeError("Traffic time must move forward");

    while (model.events.length && model.events[0].time <= time) {
        const event = model.events.shift();

        if (event.type === "open") {
            fillWindow(model, model.flows[event.flow], event.time);
        } else if (event.type === "arrive") {
            arrive(model, event.packet);
        } else if (event.type === "timeout") {
            timeout(model, model.flows[event.flow], event.time);
        } else {
            model.stats.delivered[event.packet.reverse ? 1 : 0]++;

            if (event.packet.reverse) receiveAck(model, event.packet, event.time);
            else acknowledge(model, event.packet, event.time);
        }

        if (event.time >= model.pruneAt) {
            model.packets = model.packets.filter(
                (packet) =>
                    (packet.dropped ? packet.arrival : (packet.end ?? Infinity)) +
                        dropDuration / model.settings.slowdown >
                    event.time,
            );
            model.pruneAt = event.time + 32;
        }
    }

    model.time = time;
    const active = [];
    const queues = [0, 0];

    for (const packet of model.packets) {
        if (time < packet.start) continue;

        const sourceSwitch = packet.reverse ? 1 : 0;
        const destinationSwitch = 1 - sourceSwitch;
        const intervals = [
            [sourceSwitch, packet.flow, packet.start + packet.firstDelay, packet.arrival],
            [0, 4, packet.service, packet.sent],
            [1, 4, packet.service, packet.sent],
            [destinationSwitch, packet.flow, packet.outlet, packet.outlet + packet.lastTx],
        ];

        for (const [direction, port, start, end] of intervals) {
            if (time >= start) {
                model.ports[direction][port] = Math.max(
                    model.ports[direction][port],
                    Math.min(time, end),
                );
            }
        }

        let stage;
        let progress = 0;

        if (time < packet.arrival) {
            stage = "in";
            progress = packet.firstDelay
                ? Math.max(0, (time - packet.start - packet.firstTx) / packet.firstDelay)
                : 0;
        } else if (packet.dropped) {
            progress = ((time - packet.arrival) * model.settings.slowdown) / dropDuration;

            if (progress >= 1) continue;

            stage = "drop";
        } else if (time < packet.service) {
            queues[sourceSwitch]++;
            continue;
        } else if (time < packet.sent) {
            stage = "link";
            progress = (time - packet.service) / (packet.sent - packet.service);
        } else if (time < packet.end) {
            stage = "out";
            progress = packet.lastDelay
                ? Math.max(0, (time - packet.outlet - packet.lastTx) / packet.lastDelay)
                : 0;
        } else {
            continue;
        }

        active.push({ packet, stage, progress });
    }

    return {
        time,
        active,
        queues,
        dropped: model.stats.dropped[0] + model.stats.dropped[1],
        ports: model.ports,
        flows: model.flows.map((flow) => ({
            cwnd: flow.cwnd,
            ssthresh: flow.ssthresh,
            acked: flow.acked,
            inflight: flow.flight.size,
            recovering: Boolean(flow.recover || flow.lossRecover),
        })),
    };
}
