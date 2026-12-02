export const dropDuration = 3200;

function variation(id, step) {
    let value = Math.imul(id + 1, 374761393) ^ Math.imul(step + 1, 668265263);
    value = Math.imul(value ^ (value >>> 13), 1274126177);

    return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
}

export function dropAt(progress, height, id) {
    let time = (Math.max(0, progress) * dropDuration) / 1000;
    let speed = 0.45 + variation(id, 0) * 0.6;
    let horizontal = 0.35 + variation(id, 1) * 0.65;
    let angle = (variation(id, 2) - 0.5) * 2.9;
    let x = 0;
    let z = 0;
    let travel = 0;
    let roll = 0;
    let bounces = 0;

    while (time > 0) {
        const impact = (speed + Math.sqrt(speed * speed + 19.62 * height)) / 9.81;
        const distance = horizontal * Math.min(time, impact);
        x += Math.cos(angle) * distance;
        z += Math.sin(angle) * distance;
        travel += distance;

        if (time < impact) {
            height += speed * time - 4.905 * time * time;

            break;
        }

        time -= impact;
        height = 0;
        bounces++;
        speed = (9.81 * impact - speed) * (0.68 + variation(id, bounces * 3) * 0.05);
        horizontal *= 0.94 + variation(id, bounces * 3 + 1) * 0.04;
        angle = Math.max(
            -1.48,
            Math.min(1.48, angle + (variation(id, bounces * 3 + 2) - 0.5) * 0.7),
        );

        if (speed < 0.08) {
            const resistance = 9.81 * (0.018 + variation(id, 40) * 0.016);
            const elapsed = Math.min(time, horizontal / resistance);
            roll = horizontal * elapsed - (resistance * elapsed * elapsed) / 2;
            x += Math.cos(angle) * roll;
            z += Math.sin(angle) * roll;
            travel += roll;
            horizontal = Math.max(0, horizontal - resistance * time);

            break;
        }
    }

    const fade = Math.min(1, Math.max(0, (progress - 0.65) / 0.35));

    return {
        height: Math.max(0, height),
        x,
        z,
        travel,
        roll,
        angle,
        speed: horizontal,
        opacity: 1 - fade * fade * (3 - 2 * fade),
        bounces,
    };
}
