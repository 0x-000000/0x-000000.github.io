import { lazy, Suspense, useState } from "react";
import { motion, useIsPresent } from "motion/react";
import { ArrowRight, Network, Radio, RotateCcw, ScanSearch } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Heading, Legend, FlowDot } from "./shared";
import { palette } from "@/lib/chapters";
import results from "@/lib/results.json";

const NetworkScene = lazy(() => import("./NetworkScene"));
const Topology = lazy(() => import("./Topology"));

export function Cover({ running, next }) {
    const [view, setView] = useState(0);
    const present = useIsPresent();

    return (
        <article className="cover">
            <div className="cover-copy">
                <h1>
                    {["TCP", "congestion", "control."].map((line, i) => (
                        <span className="title-line" key={line}>
                            <motion.span
                                initial={running ? { y: "105%" } : false}
                                animate={{ y: 0 }}
                                transition={{
                                    delay: i * 0.08,
                                    duration: 0.65,
                                    ease: [0.22, 1, 0.36, 1],
                                }}
                            >
                                {line}
                            </motion.span>
                        </span>
                    ))}
                </h1>
                <Button className="start-button" onClick={next}>
                    Start presentation
                    <ArrowRight size={18} aria-hidden="true" />
                </Button>
                <div className="presenter-credit">
                    <span>Miles Nguyen</span>
                    <span>Connor Starnes</span>
                </div>
            </div>
            <div className="cover-visual">
                <figure
                    className="scene-wrap"
                    aria-label="Animated 3D dumbbell network with four sender and receiver pairs connected through a shared bottleneck"
                >
                    <Suspense fallback={null}>
                        <NetworkScene running={running && present} reset={view} />
                    </Suspense>
                    <Button
                        variant="ghost"
                        size="icon"
                        className="scene-reset"
                        aria-label="Reset view and animation"
                        title="Reset view and animation"
                        onClick={() => setView((value) => value + 1)}
                    >
                        <RotateCcw size={16} aria-hidden="true" />
                    </Button>
                </figure>
                <Legend
                    items={[
                        { color: palette.lime, label: "Data" },
                        { color: palette.cyan, label: "Acknowledgments" },
                        { color: palette.lavender, label: "Bottleneck" },
                    ]}
                />
            </div>
        </article>
    );
}

export function Setup({ running }) {
    return (
        <article className="chapter setup-chapter">
            <Heading title="Setup" />
            <div className="setup-overview">
                <dl className="setup-specs">
                    <div>
                        <dt>Network</dt>
                        <dd>Mininet + Open vSwitch</dd>
                    </div>
                    <div>
                        <dt>Congestion control</dt>
                        <dd>TCP Reno</dd>
                    </div>
                    <div>
                        <dt>Default queue</dt>
                        <dd>100 packets, drop-tail</dd>
                    </div>
                    <div>
                        <dt>Configured round-trip delay</dt>
                        <dd>40 ms</dd>
                    </div>
                    <div>
                        <dt>Traffic</dt>
                        <dd>iperf3-generated TCP + UDP</dd>
                    </div>
                </dl>
                <div className="setup-pairs">
                    <h2>Four sender / receiver pairs</h2>
                    <div className="setup-pair-labels">
                        <span>Senders</span>
                        <span>Receivers</span>
                    </div>
                    {[0, 1, 2, 3].map((i) => (
                        <div className="setup-pair" key={i}>
                            <span>h{i + 1}</span>
                            <svg viewBox="0 0 240 32" aria-hidden="true">
                                <path
                                    d="M0 16H238M230 10L238 16L230 22"
                                    fill="none"
                                    stroke="#3f3f46"
                                    strokeWidth="1.5"
                                />
                                <FlowDot
                                    from={[0, 16]}
                                    to={[230, 16]}
                                    color={palette.lime}
                                    running={running}
                                    delay={i * 0.25}
                                    duration={2}
                                />
                            </svg>
                            <span>h{i + 5}</span>
                        </div>
                    ))}
                </div>
            </div>
        </article>
    );
}

export function NetworkTopology({ running }) {
    const present = useIsPresent();

    return (
        <article className="chapter topology-chapter">
            <Heading title="Topology" />
            <div className="setup-network">
                <Suspense fallback={null}>
                    <Topology running={running && present} />
                </Suspense>
            </div>
            <Legend
                items={[
                    { color: palette.lime, label: "Data" },
                    { color: palette.cyan, label: "Acknowledgments" },
                    { color: palette.lavender, label: "Bottleneck" },
                ]}
            />
            <div className="topology-details">
                <div>
                    <span>Link limit</span>
                    <strong>min(100, 10, 100) = 10 Mbps</strong>
                </div>
                <div>
                    <span>Configured round-trip delay</span>
                    <strong>2 × (2 + 0 + 18) = 40 ms</strong>
                </div>
            </div>
        </article>
    );
}

export function Methodology({ running }) {
    const steps = [
        {
            title: "Build",
            tools: "Mininet + tc",
            text: "Set bandwidth, delay, queue size and loss.",
            Icon: Network,
            color: "lime",
        },
        {
            title: "Generate",
            tools: "iperf3 + ping",
            text: "Send TCP and UDP traffic. Measure rate and RTT.",
            Icon: Radio,
            color: "cyan",
        },
        {
            title: "Inspect",
            tools: "Wireshark + ss + nstat",
            text: "Check packets, congestion windows and recovery counters.",
            Icon: ScanSearch,
            color: "lavender",
        },
    ];

    return (
        <article className="chapter method-chapter">
            <Heading title="Methodology" />
            <div className="method-flow">
                {steps.map(({ title, tools, text, Icon, color }, i) => (
                    <motion.div
                        className="method-step"
                        key={title}
                        data-accent={color}
                        initial={running ? { opacity: 0, y: 18 } : false}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.45, delay: running ? i * 0.12 : 0 }}
                    >
                        <div className="method-icon">
                            <Icon size={26} strokeWidth={1.4} aria-hidden="true" />
                            {i < steps.length - 1 && (
                                <span className="method-connector" aria-hidden="true">
                                    <motion.span
                                        className="method-signal"
                                        animate={
                                            running
                                                ? { scaleX: [0, 1, 1], opacity: [0.8, 0.8, 0] }
                                                : { scaleX: 0, opacity: 0 }
                                        }
                                        transition={
                                            running
                                                ? {
                                                      duration: 1.2,
                                                      delay: 0.5 + i * 1.2,
                                                      repeat: Infinity,
                                                      repeatDelay: 2.4,
                                                      ease: "easeInOut",
                                                      times: [0, 0.8, 1],
                                                  }
                                                : { duration: 0 }
                                        }
                                    />
                                </span>
                            )}
                        </div>
                        <h2>{title}</h2>
                        <strong>{tools}</strong>
                        <p>{text}</p>
                    </motion.div>
                ))}
            </div>
        </article>
    );
}

function MiniLine({ values, color }) {
    const max = Math.max(...values);
    const min = Math.min(...values);
    const points = values
        .map(
            (value, i) =>
                `${8 + (i / (values.length - 1)) * 144},${48 - ((value - min) / (max - min || 1)) * 35}`,
        )
        .join(" ");

    return (
        <svg viewBox="0 0 160 60" className="mini-line" aria-hidden="true">
            <polyline points={points} stroke={color} strokeWidth="2" fill="none" />
            {points.split(" ").map((point, i) => (
                <circle
                    key={i}
                    cx={point.split(",")[0]}
                    cy={point.split(",")[1]}
                    r="3"
                    fill={color}
                />
            ))}
        </svg>
    );
}

export function Conclusion({ restart }) {
    return (
        <article className="chapter conclusion-chapter">
            <Heading title="What the lab showed" />
            <div className="takeaways">
                <div className="takeaway">
                    <span className="takeaway-number" data-accent="lavender">
                        {results.queue.find((row) => row.packets === 34).rtt.toFixed(0)}{" "}
                        <small>→</small>{" "}
                        {results.queue.find((row) => row.packets === 400).rtt.toFixed(0)}{" "}
                        <small>ms</small>
                    </span>
                    <div>
                        <h2>More buffer mostly added delay.</h2>
                        <p>
                            Increasing the queue from 34 to 400 packets barely changed throughput.
                        </p>
                    </div>
                    <MiniLine values={results.queue.map((x) => x.rtt)} color={palette.lavender} />
                </div>
                <div className="takeaway">
                    <span className="takeaway-number" data-accent="cyan">
                        {results.parallel
                            .find((row) => row.a === 1 && row.b === 4)
                            .share.toFixed(0)}{" "}
                        <small>→</small>{" "}
                        {results.parallel
                            .find((row) => row.a === 4 && row.b === 1)
                            .share.toFixed(0)}{" "}
                        <small>%</small>
                    </span>
                    <div>
                        <h2>More connections meant a larger share.</h2>
                        <p>User A's share changed when connections went from 1:4 to 4:1.</p>
                    </div>
                    <MiniLine
                        values={[
                            results.parallel[1].share,
                            results.parallel[0].share,
                            results.parallel[2].share,
                        ]}
                        color={palette.cyan}
                    />
                </div>
                <div className="takeaway">
                    <span className="takeaway-number" data-accent="lime">
                        {results.loss[0].throughput.toFixed(2)} <small>→</small>{" "}
                        {results.loss.at(-1).throughput.toFixed(2)}
                    </span>
                    <div>
                        <h2>Loss reduced useful throughput.</h2>
                        <p>Mbps received as random loss increased from 0.1% to 2%.</p>
                    </div>
                    <MiniLine values={results.loss.map((x) => x.throughput)} color={palette.lime} />
                </div>
            </div>
            <div className="closing-actions">
                <p>{results.runs} trials. The same network, under different conditions.</p>
                <Button variant="outline" onClick={restart}>
                    Back to setup
                    <ArrowRight size={16} aria-hidden="true" />
                </Button>
            </div>
        </article>
    );
}
