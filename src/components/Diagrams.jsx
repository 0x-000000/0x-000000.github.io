import { motion } from "motion/react";
import { palette } from "@/lib/chapters";
import { FlowDot } from "./shared";
import SwitchNode from "./SwitchNode";

export function QueueDiagram({ packets, running }) {
    const filled = Math.ceil((packets / 400) * 28);

    return (
        <div className="queue-diagram">
            <div className="queue-entry">
                <span>Switch queue capacity</span>
                <span>{packets} packets</span>
            </div>
            <figure
                className="queue-blocks"
                aria-label={`${packets}-packet queue capacity on a 400-packet scale`}
            >
                {Array.from({ length: 28 }, (_, i) => (
                    <motion.i
                        key={i}
                        initial={false}
                        animate={{
                            opacity: i < filled ? 1 : 0.12,
                            scaleY: i < filled ? 1 : 0.35,
                        }}
                        transition={
                            running
                                ? {
                                      type: "spring",
                                      stiffness: 160,
                                      damping: 24,
                                      delay: i * 0.009,
                                  }
                                : { duration: 0 }
                        }
                    />
                ))}
            </figure>
            <p className="queue-scale">Capacity scale: 0 to 400 packets</p>
            <div className="queue-exit">
                <span>10 Mbps</span>
                <span className="narrow-link" />
                <span>Receiver</span>
            </div>
        </div>
    );
}

export function WindowDiagram({ window, rtt, running }) {
    return (
        <div className="window-diagram">
            <div className="window-endpoints">
                <span>Sender</span>
                <span>Receiver</span>
            </div>
            <svg viewBox="0 0 600 130" aria-hidden="true">
                <path d="M25 40 H575 M575 95 H25" stroke="#3f3f46" strokeWidth="1.5" fill="none" />
                {Array.from({ length: window / 4 }, (_, i) => (
                    <FlowDot
                        key={i}
                        from={[25, 40]}
                        to={[575, 40]}
                        color={palette.lime}
                        delay={i * 0.12}
                        duration={1.2 + rtt / 45}
                        running={running}
                    />
                ))}
                {[0, 1, 2].map((i) => (
                    <FlowDot
                        key={i}
                        from={[575, 95]}
                        to={[25, 95]}
                        color={palette.cyan}
                        delay={i * 0.7 + 0.6}
                        duration={1.2 + rtt / 45}
                        running={running}
                    />
                ))}
                <text x="300" y="22" textAnchor="middle" className="diagram-label">
                    Data
                </text>
                <text x="300" y="126" textAnchor="middle" className="diagram-label">
                    Acknowledgments
                </text>
            </svg>
        </div>
    );
}

export function ParkingDiagram({ first = 5, running }) {
    return (
        <svg
            viewBox="0 0 700 365"
            className="parking-svg"
            role="img"
            aria-label={`Flow A crosses ${first} and 10 Mbps links, D crosses the first, B and C cross the second`}
        >
            <path d="M100 170 H600" stroke="#45454d" strokeWidth="3" />
            <path d="M100 150 V70 H600 V150" stroke={palette.lime} fill="none" strokeWidth="2" />
            <path d="M100 193 V255 H350 V193" stroke="#a1a1aa" fill="none" strokeWidth="2" />
            <path d="M350 150 V110 H600 V150" stroke={palette.cyan} fill="none" strokeWidth="2" />
            <path
                d="M350 193 V255 H600 V193"
                stroke={palette.lavender}
                fill="none"
                strokeWidth="2"
            />
            {[100, 350, 600].map((x, i) => (
                <SwitchNode key={x} x={x} y={170} label={`s${i + 1}`} labelPosition="above" />
            ))}
            <text x="350" y="45" textAnchor="middle" fill={palette.lime} className="host-label">
                A: both links
            </text>
            <text x="225" y="305" textAnchor="middle" fill="#a1a1aa" className="diagram-label">
                D: link 1
            </text>
            <text x="475" y="99" textAnchor="middle" fill={palette.cyan} className="diagram-label">
                B: link 2
            </text>
            <text
                x="475"
                y="291"
                textAnchor="middle"
                fill={palette.lavender}
                className="diagram-label"
            >
                C: link 2
            </text>
            <text x="225" y="206" textAnchor="middle" className="diagram-label">
                Link 1 · {first} Mbps
            </text>
            <text x="475" y="206" textAnchor="middle" className="diagram-label">
                Link 2 · 10 Mbps
            </text>
            <FlowDot
                from={[100, 70]}
                to={[600, 70]}
                color={palette.lime}
                duration={4}
                running={running}
            />
            <FlowDot
                from={[100, 255]}
                to={[350, 255]}
                color="#a1a1aa"
                duration={2}
                running={running}
            />
            <FlowDot
                from={[350, 110]}
                to={[600, 110]}
                color={palette.cyan}
                duration={2}
                running={running}
            />
            <FlowDot
                from={[350, 255]}
                to={[600, 255]}
                color={palette.lavender}
                delay={0.5}
                duration={2}
                running={running}
            />
        </svg>
    );
}
