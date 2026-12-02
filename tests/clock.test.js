import assert from "node:assert/strict";
import test from "node:test";
import { Clock, Vector3 } from "../src/lib/three.js";
import { Vector3 as NativeVector3 } from "three/src/Three.js";

test("the compatibility entry keeps the native Three objects", () => {
    assert.equal(Vector3, NativeVector3);
});

test("the renderer clock starts without counting time before its first frame", (t) => {
    let now = 100;
    t.mock.method(performance, "now", () => now);
    const warning = t.mock.method(console, "warn", () => {});
    const clock = new Clock();
    now = 800;

    assert.equal(clock.getDelta(), 0);
    assert.equal(clock.elapsedTime, 0);

    now = 1050;

    assert.equal(clock.getDelta(), 0.25);
    assert.equal(clock.elapsedTime, 0.25);
    assert.equal(warning.mock.callCount(), 0);
});

test("stopping and restarting excludes paused time and resets elapsed time", (t) => {
    let now = 0;
    t.mock.method(performance, "now", () => now);
    const clock = new Clock(false);
    now = 500;

    assert.equal(clock.getDelta(), 0);

    clock.start();
    now = 750;

    assert.equal(clock.getElapsedTime(), 0.25);

    clock.stop();
    now = 10000;

    assert.equal(clock.getDelta(), 0);
    assert.equal(clock.getElapsedTime(), 0.25);
    assert.equal(clock.running, false);

    clock.start();

    assert.equal(clock.elapsedTime, 0);

    now = 10500;

    assert.equal(clock.getDelta(), 0.5);
    assert.equal(clock.elapsedTime, 0.5);
});

test("the renderer can reset or manually advance elapsed time", (t) => {
    let now = 0;
    t.mock.method(performance, "now", () => now);
    const clock = new Clock(false);
    clock.start();
    now = 1000;
    clock.getDelta();
    clock.elapsedTime = 0;
    now = 1250;

    assert.equal(clock.getElapsedTime(), 0.25);

    clock.stop();
    clock.oldTime = clock.elapsedTime;
    clock.elapsedTime = 4;
    now = 5000;

    assert.equal(clock.getElapsedTime(), 4);
    assert.equal(clock.oldTime, 0.25);
});
