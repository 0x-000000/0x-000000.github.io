export const dropDuration = 3200;

export function dropAt(progress, height, id) {
  let time = (Math.max(0, progress) * dropDuration) / 1000;
  let speed = 0.7 + (id % 3) * 0.1;
  let horizontal = 0.6 + (id % 5) * 0.07;
  let travel = 0;
  let bounces = 0;

  while (time > 0) {
    const impact = (speed + Math.sqrt(speed * speed + 19.62 * height)) / 9.81;

    if (time < impact) {
      height += speed * time - 4.905 * time * time;
      travel += horizontal * time;

      break;
    }

    travel += horizontal * impact;
    time -= impact;
    height = 0;
    speed = (9.81 * impact - speed) * 0.72;
    horizontal *= 0.75;
    bounces++;

    if (speed < 0.08) {
      travel += (horizontal * (1 - Math.exp(-8 * time))) / 8;

      break;
    }
  }

  const fade = Math.min(1, Math.max(0, (progress - 0.65) / 0.35));

  return {
    height: Math.max(0, height),
    travel,
    opacity: 1 - fade * fade * (3 - 2 * fade),
    bounces,
  };
}
