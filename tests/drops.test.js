import assert from "node:assert/strict";
import test from "node:test";
import { dropAt, dropDuration } from "../src/lib/drops.js";
import { createTraffic, network, trafficAt } from "../src/lib/traffic.js";

test("falling packets follow gravity between collisions", () => {
    const height = [0, 0.1, 0.2].map(
        (seconds) => dropAt((seconds * 1000) / dropDuration, 1, 7).height,
    );
    const acceleration = (height[2] - 2 * height[1] + height[0]) / 0.01;

    assert.ok(Math.abs(acceleration + 9.81) < 1e-9);
});

test("floor collisions lose energy and never penetrate the floor", () => {
    for (const height of [0.2, 1.1]) {
        const peaks = new Map();
        let travel = 0;

        for (let step = 0; step <= 3600; step++) {
            const fall = dropAt(step / 3600, height, 8);
            assert.ok(fall.height >= 0);
            assert.ok(fall.travel >= travel);
            peaks.set(fall.bounces, Math.max(peaks.get(fall.bounces) ?? 0, fall.height));
            travel = fall.travel;
        }

        assert.ok(peaks.size >= 7);

        for (let bounce = 2; bounce < peaks.size; bounce++) {
            assert.ok(peaks.get(bounce) <= peaks.get(bounce - 1) * 0.54);
        }

        assert.equal(dropAt(1, height, 8).height, 0);
    }
});

test("packets remain opaque through the first bounces and then fade", () => {
    let opacity = 1;

    for (let step = 0; step <= 100; step++) {
        const progress = step / 100;
        const fall = dropAt(progress, 1.1, 8);

        if (progress <= 0.65) assert.equal(fall.opacity, 1);

        assert.ok(fall.opacity >= 0 && fall.opacity <= opacity);
        opacity = fall.opacity;
    }

    assert.equal(opacity, 0);
});

test("different packets scatter to both sides with varied bounce heights", () => {
    const drops = Array.from({ length: 64 }, (_, id) => dropAt(0.6, 0.29, id));
    const heights = Array.from({ length: 64 }, (_, id) => dropAt(0.15, 0.29, id).height.toFixed(3));

    assert.ok(drops.filter((drop) => drop.z < -0.05).length > 16);
    assert.ok(drops.filter((drop) => drop.z > 0.05).length > 16);
    assert.ok(drops.some((drop) => Math.abs(drop.z) > drop.x * 2));
    assert.ok(drops.every((drop) => drop.x > 0));
    assert.ok(new Set(heights).size > 10);
});

test("scatter is stable across frame rates and repeated paused frames", () => {
    const expected = dropAt(0.8, 1.1, 37);

    for (const fps of [30, 60, 144]) {
        for (let frame = 0; frame < fps * 2; frame++) {
            dropAt(frame / (fps * 3.2), 1.1, 37);
        }

        assert.deepEqual(dropAt(0.8, 1.1, 37), expected);
        assert.deepEqual(dropAt(0.8, 1.1, 37), expected);
    }
});

test("landed packets keep rolling and slow steadily to a full stop", () => {
    for (const id of [0, 8, 37, 63]) {
        let landed;

        for (let milliseconds = 50; milliseconds < dropDuration; milliseconds += 50) {
            if (dropAt(milliseconds / dropDuration, 0.29, id).roll > 0) {
                landed = milliseconds;

                break;
            }
        }

        assert.ok(landed < dropDuration * 0.65);

        const samples = [0, 100, 200].map((offset) =>
            dropAt((landed + offset) / dropDuration, 0.29, id),
        );
        const [first, second, third] = samples;

        assert.ok(samples.every((sample) => sample.height === 0));
        assert.ok(samples.every((sample) => sample.angle === first.angle));
        assert.ok(samples.every((sample) => sample.bounces === first.bounces));
        assert.ok(first.speed > second.speed && second.speed > third.speed);
        assert.ok(third.speed > 0);
        assert.ok(second.roll > first.roll && third.roll > second.roll);
        assert.ok(Math.abs(first.speed - 2 * second.speed + third.speed) < 1e-9);
        assert.ok(
            Math.abs(
                Math.hypot(second.x - first.x, second.z - first.z) -
                    ((first.speed + second.speed) * 0.1) / 2,
            ) < 1e-9,
        );
        assert.ok(dropAt(0.9, 0.29, id).roll > 0.055);

        const stopped = dropAt(2, 0.29, id);
        const later = dropAt(3, 0.29, id);

        assert.equal(stopped.speed, 0);
        assert.equal(later.speed, 0);
        assert.equal(later.x, stopped.x);
        assert.equal(later.z, stopped.z);
        assert.equal(later.roll, stopped.roll);
    }
});

test("impacts and floor friction never add horizontal energy", () => {
    for (let id = 0; id < 32; id++) {
        let previous = dropAt(0, 0.29, id);

        for (let step = 1; step <= 320; step++) {
            const current = dropAt(step / 320, 0.29, id);
            const distance = Math.hypot(current.x - previous.x, current.z - previous.z);

            assert.ok(current.speed <= previous.speed);
            assert.ok(distance <= previous.speed * 0.01 + 1e-9);
            assert.ok(current.travel >= previous.travel);
            previous = current;
        }
    }
});

test("a drop stays visible for its physics animation without generating ACKs", () => {
    const model = createTraffic({ queuePackets: 0 });
    trafficAt(model, 0);

    const arrival = Math.min(...model.packets.map((packet) => packet.arrival));
    const dropped = trafficAt(model, arrival).active.find((item) => item.stage === "drop");
    const before = trafficAt(model, arrival + (dropDuration - 1) / network.slowdown);

    assert.ok(before.active.some((item) => item.packet.id === dropped.packet.id));
    assert.equal(model.stats.created[1], 0);

    const after = trafficAt(model, arrival + dropDuration / network.slowdown + 0.001);

    assert.ok(!after.active.some((item) => item.packet.id === dropped.packet.id));
    assert.equal(model.stats.created[1], 0);
});
