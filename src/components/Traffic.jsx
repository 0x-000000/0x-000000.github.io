import { useEffect, useMemo, useRef } from "react";
import { palette } from "@/lib/chapters";
import { network, createTraffic, trafficAt } from "@/lib/traffic";

export function TrafficStatus({ status }) {
  return (
    <div className="traffic-status" ref={status}>
      <span>
        s1 queue <output aria-live="off">0</output> / {network.queuePackets}
      </span>
      <span>
        s2 queue <output aria-live="off">0</output> / {network.queuePackets}
      </span>
      <span className="traffic-drops">
        Dropped <output aria-live="off">0</output>
      </span>
    </div>
  );
}

export function updateTrafficStatus(status, state) {
  if (!status?.current) return;

  const values = [...state.queues, state.dropped];

  status.current.querySelectorAll("output").forEach((node, i) => {
    const value = String(values[i]);

    if (node.textContent !== value) node.textContent = value;
  });
}

export function portLedOn(state, direction, port, speed) {
  if (speed) return port < 4;

  const recent = state.time - state.ports[direction][port];

  return (
    recent * network.slowdown >= 150 ||
    (state.time * network.slowdown + port * 31) % 240 >= 100
  );
}

export function TopologyTraffic({ running, narrow, status }) {
  const layer = useRef();
  const time = useRef(0);
  const traffic = useMemo(() => createTraffic(), []);

  useEffect(() => {
    const dots = layer.current.querySelectorAll("circle");
    const slots = layer.current.querySelectorAll("rect");
    const wires = layer.current.querySelectorAll("path");
    const leds =
      layer.current.ownerSVGElement.querySelectorAll("[data-port-led]");
    let previous = performance.now();
    let visible = 0;
    let frame;

    function draw() {
      const state = trafficAt(traffic, time.current);
      let count = 0;

      wires.forEach((wire, i) => {
        const busy = state.active.some(
          ({ packet, stage }) =>
            stage === "link" && Number(packet.reverse) === i,
        );
        wire.setAttribute("visibility", busy ? "visible" : "hidden");
      });

      leds.forEach((led) => {
        const [direction, port, speed] = led.dataset.portLed
          .split(" ")
          .map(Number);
        const fill = portLedOn(state, direction, port, speed)
          ? speed
            ? "#f5b971"
            : palette.lime
          : "#203027";

        if (led.getAttribute("fill") !== fill) led.setAttribute("fill", fill);
      });

      state.active.forEach(({ packet, stage, progress }) => {
        if (stage === "link") return;

        const i = count++;
        const host = narrow
          ? [40, 145, 250, 355][packet.flow]
          : [90, 165, 240, 315][packet.flow];
        const points = narrow
          ? [
              packet.flow === 3 ? [312, 169] : [host, 135],
              [200, 266],
              [200, 314],
              [200, 491],
              [200, 539],
              [host, 678],
            ]
          : [
              packet.flow === 3 ? [175, 284] : [120, host],
              [325, 200],
              [405, 200],
              [595, 200],
              [675, 200],
              [885, host],
            ];
        let from;
        let to;

        if (stage === "drop") {
          from = points[packet.reverse ? 4 : 1];
          to = [from[0] + (packet.reverse ? 22 : -22), from[1] + 34];
        } else {
          const section = stage === "in" ? 0 : 4;
          from = points[packet.reverse ? 5 - section : section];
          to = points[packet.reverse ? 4 - section : section + 1];
        }

        const x = from[0] + (to[0] - from[0]) * progress;
        const y = from[1] + (to[1] - from[1]) * progress;
        const dot = dots[i];
        dot.setAttribute("transform", `translate(${x} ${y})`);
        dot.setAttribute(
          "fill",
          stage === "drop"
            ? palette.rose
            : packet.reverse
              ? palette.cyan
              : palette.lime,
        );
        dot.setAttribute("r", packet.reverse ? 2.4 : 3.8);
        dot.setAttribute("opacity", stage === "drop" ? 1 - progress : 1);
        dot.setAttribute("visibility", "visible");
      });

      for (let i = count; i < visible; i++) {
        dots[i].setAttribute("visibility", "hidden");
      }

      visible = count;

      slots.forEach((slot, i) => {
        const filled =
          i % network.queuePackets <
          state.queues[Math.floor(i / network.queuePackets)];
        const fill = filled ? palette.lavender : "#27272a";

        if (slot.getAttribute("fill") !== fill) slot.setAttribute("fill", fill);
      });

      updateTrafficStatus(status, state);
    }

    function tick(now) {
      time.current += (now - previous) / network.slowdown;
      previous = now;
      draw();
      frame = requestAnimationFrame(tick);
    }

    draw();

    if (running) frame = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(frame);
  }, [running, narrow, status, traffic]);

  return (
    <g ref={layer} aria-hidden="true">
      {[palette.lime, palette.cyan].map((color, i) => (
        <path
          key={color}
          d={narrow ? `M${198 + i * 4} 314V491` : `M405 ${198 + i * 4}H595`}
          fill="none"
          stroke={color}
          strokeWidth="2.5"
          visibility="hidden"
        />
      ))}
      {[0, 1].map((queue) => (
        <g key={queue}>
          {Array.from({ length: network.queuePackets }, (_, i) => (
            <rect
              key={i}
              x={(narrow ? 265 : 335 + queue * 270) + (i % 10) * 6}
              y={(narrow ? 263 + queue * 225 : 274) + Math.floor(i / 10) * 6}
              width="4"
              height="4"
              rx="0.7"
              fill="#27272a"
            />
          ))}
        </g>
      ))}
      {Array.from({ length: network.maxVisible }, (_, i) => (
        <circle key={i} visibility="hidden" />
      ))}
    </g>
  );
}
