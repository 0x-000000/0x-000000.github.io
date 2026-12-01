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
      peaks.set(
        fall.bounces,
        Math.max(peaks.get(fall.bounces) ?? 0, fall.height),
      );
      travel = fall.travel;
    }

    assert.ok(peaks.size >= 4);

    for (let bounce = 2; bounce < peaks.size; bounce++) {
      assert.ok(peaks.get(bounce) <= peaks.get(bounce - 1) * 0.24);
    }

    assert.equal(dropAt(1, height, 8).height, 0);
  }
});

test("packets remain opaque through the first bounces and fade after settling", () => {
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

test("a drop stays visible for its physics animation without generating ACKs", () => {
  const model = createTraffic({ queuePackets: 0 });
  trafficAt(model, 0);

  const arrival = Math.min(...model.packets.map((packet) => packet.arrival));
  const dropped = trafficAt(model, arrival).active.find(
    (item) => item.stage === "drop",
  );
  const before = trafficAt(
    model,
    arrival + (dropDuration - 1) / network.slowdown,
  );

  assert.ok(before.active.some((item) => item.packet.id === dropped.packet.id));
  assert.equal(model.stats.created[1], 0);

  const after = trafficAt(
    model,
    arrival + dropDuration / network.slowdown + 0.001,
  );

  assert.ok(!after.active.some((item) => item.packet.id === dropped.packet.id));
  assert.equal(model.stats.created[1], 0);
});
