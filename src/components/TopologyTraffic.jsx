import { useEffect, useMemo, useRef } from "react";
import { palette } from "@/lib/chapters";
import { network, createTraffic, trafficAt } from "@/lib/traffic";
import { dropAt } from "@/lib/drops";
import { portLedOn } from "./Traffic";

export function TopologyTraffic({ running, narrow }) {
    const layer = useRef();
    const time = useRef(0);
    const traffic = useMemo(() => createTraffic(), []);

    useEffect(() => {
        const dots = layer.current.querySelectorAll("circle");
        const slots = layer.current.querySelectorAll("rect");
        const wires = layer.current.querySelectorAll("path");
        const leds = layer.current.ownerSVGElement.querySelectorAll("[data-port-led]");
        let previous = null;
        let visible = 0;
        let frame;

        function draw() {
            const state = trafficAt(traffic, time.current);
            let count = 0;

            wires.forEach((wire, i) => {
                const busy = state.active.some(
                    ({ packet, stage }) => stage === "link" && Number(packet.reverse) === i,
                );
                wire.setAttribute("visibility", busy ? "visible" : "hidden");
            });

            leds.forEach((led) => {
                const [direction, port, speed] = led.dataset.portLed.split(" ").map(Number);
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
                let x;
                let y;
                let opacity = 1;
                const radius = packet.reverse ? 2.4 : 3.8;

                if (stage === "drop") {
                    const from = points[packet.reverse ? 4 : 1];
                    const floor = narrow ? from[1] + 170 : 390;
                    const fall = dropAt(progress, (floor - radius - from[1]) / 170, packet.id);
                    x = from[0] + fall.z * 60;
                    y = floor - radius - fall.height * 170;
                    opacity = fall.opacity;
                } else {
                    const section = stage === "in" ? 0 : 4;
                    const from = points[packet.reverse ? 5 - section : section];
                    const to = points[packet.reverse ? 4 - section : section + 1];
                    x = from[0] + (to[0] - from[0]) * progress;
                    y = from[1] + (to[1] - from[1]) * progress;
                }

                const dot = dots[i];
                dot.setAttribute("transform", `translate(${x} ${y})`);
                dot.setAttribute(
                    "fill",
                    stage === "drop" ? palette.rose : packet.reverse ? palette.cyan : palette.lime,
                );
                dot.setAttribute("r", radius);
                dot.setAttribute("opacity", opacity);
                dot.setAttribute("visibility", "visible");
            });

            for (let i = count; i < visible; i++) {
                dots[i].setAttribute("visibility", "hidden");
            }

            visible = count;

            slots.forEach((slot, i) => {
                const filled =
                    i % network.queuePackets < state.queues[Math.floor(i / network.queuePackets)];
                const fill = filled ? palette.lavender : "#27272a";

                if (slot.getAttribute("fill") !== fill) slot.setAttribute("fill", fill);
            });
        }

        function tick(now) {
            if (previous !== null) {
                time.current += (now - previous) / network.slowdown;
            }

            previous = now;
            draw();
            frame = requestAnimationFrame(tick);
        }

        draw();

        if (running) frame = requestAnimationFrame(tick);

        return () => cancelAnimationFrame(frame);
    }, [running, narrow, traffic]);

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
