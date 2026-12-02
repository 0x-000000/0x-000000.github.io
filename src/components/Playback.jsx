import { useEffect, useMemo, useState } from "react";
import { animate, motion, useMotionValue, useMotionValueEvent, useTransform } from "motion/react";
import { Pause, Play, RotateCcw, StepForward } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { palette } from "@/lib/chapters";
import results from "@/lib/results.json";
import { Choices, Capture, Heading, Legend } from "./shared";
import "./playback.css";

export function Packets({ running }) {
    const [index, setIndex] = useState(0);
    const [playing, setPlaying] = useState(true);
    const packet = results.packets[index];
    const retry = results.packets.at(-1);
    const retransmission = packet.kind === "retransmission";

    useEffect(() => {
        if (!running || !playing) return;

        const timer = setTimeout(() => {
            if (index === results.packets.length - 1) {
                setPlaying(false);

                return;
            }

            setIndex(index + 1);
        }, 750);

        return () => clearTimeout(timer);
    }, [index, playing, running]);

    function replay() {
        setIndex(0);
        setPlaying(true);
    }

    function selectPacket(next) {
        setPlaying(false);
        setIndex(next);
    }

    return (
        <article className="chapter packet-chapter">
            <Heading title="Inside the capture" aside={<Capture>Wireshark capture</Capture>} />

            <div className="packet-layout">
                <div className="packet-sequence">
                    <div className="playback-source">
                        <span>1% random loss, run 1</span>
                        <span>Slowed down to show packet order</span>
                    </div>
                    <svg
                        viewBox="0 0 760 390"
                        role="img"
                        aria-label={`Packet sequence: ${results.packets.length - 1} duplicate acknowledgments for byte ${retry.sequence} from h5 to h1, then frame ${retry.frame} retransmits that sequence from h1 to h5`}
                    >
                        <defs>
                            <marker
                                id="capture-ack-arrow"
                                markerWidth="7"
                                markerHeight="7"
                                refX="6"
                                refY="3.5"
                                orient="auto"
                            >
                                <path
                                    d="M0 0 L7 3.5 L0 7"
                                    fill="none"
                                    stroke={palette.cyan}
                                    strokeWidth="1.2"
                                />
                            </marker>
                            <marker
                                id="capture-data-arrow"
                                markerWidth="7"
                                markerHeight="7"
                                refX="6"
                                refY="3.5"
                                orient="auto"
                            >
                                <path
                                    d="M0 0 L7 3.5 L0 7"
                                    fill="none"
                                    stroke={palette.lime}
                                    strokeWidth="1.2"
                                />
                            </marker>
                        </defs>
                        <text x="120" y="25" textAnchor="middle" className="capture-endpoint">
                            Sender h1
                        </text>
                        <text x="650" y="25" textAnchor="middle" className="capture-endpoint">
                            Receiver h5
                        </text>
                        <path
                            d="M120 45 V377 M650 45 V377"
                            fill="none"
                            stroke="#3f3f46"
                            strokeDasharray="3 6"
                        />
                        {results.packets.map((item, i) => {
                            const data = item.kind === "retransmission";
                            const y = 74 + (i * 288) / (results.packets.length - 1);
                            const active = i === index;

                            return (
                                <g key={item.frame} opacity={i <= index ? 1 : 0.16}>
                                    <text
                                        x="42"
                                        y={y + 5}
                                        textAnchor="middle"
                                        className="capture-frame-number"
                                    >
                                        {item.frame}
                                    </text>
                                    <path
                                        d={data ? `M128 ${y} H641` : `M642 ${y} H129`}
                                        fill="none"
                                        stroke={data ? palette.lime : palette.cyan}
                                        strokeWidth={active ? 2.5 : 1.15}
                                        markerEnd={
                                            data
                                                ? "url(#capture-data-arrow)"
                                                : "url(#capture-ack-arrow)"
                                        }
                                    />
                                    <rect
                                        x="145"
                                        y={y - 28}
                                        width="480"
                                        height="26"
                                        fill="var(--background)"
                                    />
                                    <text
                                        x="385"
                                        y={y - 8}
                                        textAnchor="middle"
                                        className="capture-packet-label"
                                        fill={data ? palette.lime : palette.cyan}
                                    >
                                        {data
                                            ? `Seq ${item.sequence}: fast retransmission`
                                            : `ACK ${item.ack}: duplicate ${i + 1}`}
                                    </text>
                                    {active && (
                                        <motion.circle
                                            key={`${index}-${running}`}
                                            r="5"
                                            fill={data ? palette.lime : palette.cyan}
                                            cy={y}
                                            initial={{ cx: data ? 128 : 642, opacity: 0 }}
                                            animate={{
                                                cx: data ? 641 : 129,
                                                opacity: [0, 1, 1, 0],
                                            }}
                                            transition={{
                                                duration: running && playing ? 0.65 : 0,
                                                ease: "linear",
                                            }}
                                        />
                                    )}
                                </g>
                            );
                        })}
                    </svg>
                    <fieldset className="packet-frame-buttons" aria-label="Select a captured frame">
                        {results.packets.map((item, i) => (
                            <button
                                key={item.frame}
                                type="button"
                                aria-label={`Show frame ${item.frame}`}
                                aria-pressed={i === index}
                                onClick={() => selectPacket(i)}
                            >
                                {item.frame}
                            </button>
                        ))}
                    </fieldset>
                </div>

                <aside className="packet-inspector" aria-label="Selected packet details">
                    <div className="packet-kind" data-retransmission={retransmission}>
                        {retransmission ? "Fast retransmission" : `Duplicate ACK ${index + 1}`}
                    </div>
                    <div className="packet-frame">
                        <span>Frame</span>
                        <strong>{packet.frame}</strong>
                    </div>
                    <dl className="packet-fields">
                        <div>
                            <dt>Capture time</dt>
                            <dd>{packet.time.toFixed(6)} s</dd>
                        </div>
                        <div>
                            <dt>{retransmission ? "Sequence" : "ACK"}</dt>
                            <dd>{retransmission ? packet.sequence : packet.ack}</dd>
                        </div>
                        <div>
                            <dt>Direction</dt>
                            <dd>{retransmission ? "h1 → h5" : "h5 → h1"}</dd>
                        </div>
                    </dl>
                    <p className="packet-explanation">
                        {retransmission
                            ? "Reno normally reacts after 3 duplicate ACKs. More ACKs can cross the capture point before the retransmission arrives."
                            : `The receiver is still asking for byte ${packet.ack}.`}
                    </p>
                    <div className="playback-buttons">
                        <Button
                            variant="secondary"
                            onClick={playing ? () => setPlaying(false) : replay}
                            disabled={!running}
                            aria-label={playing ? "Pause packet replay" : "Replay packet sequence"}
                        >
                            {playing ? (
                                <Pause size={16} aria-hidden="true" />
                            ) : (
                                <RotateCcw size={16} aria-hidden="true" />
                            )}
                            {playing ? "Pause" : "Replay"}
                        </Button>
                        <Button
                            variant="outline"
                            onClick={() =>
                                selectPacket(Math.min(index + 1, results.packets.length - 1))
                            }
                            disabled={index === results.packets.length - 1}
                        >
                            <StepForward size={16} aria-hidden="true" />
                            Step
                        </Button>
                    </div>
                    <p className="capture-duration">
                        These {results.packets.length} frames span only{" "}
                        {((results.packets.at(-1).time - results.packets[0].time) * 1000).toFixed(
                            3,
                        )}{" "}
                        ms.
                    </p>
                </aside>
            </div>
        </article>
    );
}

function TracePlot({ trace, playhead, current }) {
    const event = trace.events[0];
    const samples = useMemo(
        () =>
            trace.samples.filter(
                (sample) =>
                    sample.time >= event - 3 && sample.time <= event + 8 && sample.cwnd != null,
            ),
        [trace, event],
    );
    const max = Math.ceil(Math.max(...samples.map((sample) => sample.cwnd)) / 25) * 25;
    const path = useMemo(
        () =>
            samples
                .map(
                    (sample, i) =>
                        `${i ? "L" : "M"}${(62 + ((sample.time - event + 3) / 11) * 698).toFixed(2)} ${(278 - (sample.cwnd / max) * 233).toFixed(2)}`,
                )
                .join(" "),
        [samples, event, max],
    );
    const cursorX = useTransform(playhead, (value) => 62 + ((value + 3) / 11) * 698);
    const cursorY = useTransform(playhead, (value) => {
        const next = samples.findIndex((sample) => sample.time - event >= value);

        if (next < 0) return 278 - (samples.at(-1).cwnd / max) * 233;

        if (next === 0) return 278 - (samples[0].cwnd / max) * 233;

        const previous = samples[next - 1];
        const point = samples[next];
        const fraction = (value + event - previous.time) / (point.time - previous.time);

        return 278 - ((previous.cwnd + (point.cwnd - previous.cwnd) * fraction) / max) * 233;
    });

    return (
        <div className="recovery-chart">
            <div className="playback-source">
                <span>Congestion window, packets</span>
                <span>ss, run 1, change at {event.toFixed(4)} s</span>
            </div>
            <svg
                viewBox="0 0 800 330"
                role="img"
                aria-label={`Measured congestion window around the ${trace.group === "burst" ? "loss burst" : "RTT change"}. Current sample ${current.cwnd} packets.`}
            >
                {[0, 0.25, 0.5, 0.75, 1].map((fraction) => (
                    <g key={fraction}>
                        <line
                            x1="62"
                            x2="760"
                            y1={278 - fraction * 233}
                            y2={278 - fraction * 233}
                            stroke="#27272a"
                        />
                        <text
                            x="44"
                            y={283 - fraction * 233}
                            textAnchor="end"
                            className="trace-tick"
                        >
                            {Math.round(fraction * max)}
                        </text>
                    </g>
                ))}
                {trace.events.length > 1 && (
                    <rect
                        x={62 + (3 / 11) * 698}
                        y="45"
                        width={Math.max(3, ((trace.events[1] - event) / 11) * 698)}
                        height="233"
                        fill={palette.lavender}
                        opacity="0.18"
                    />
                )}
                <line
                    x1={62 + (3 / 11) * 698}
                    x2={62 + (3 / 11) * 698}
                    y1="39"
                    y2="278"
                    stroke={palette.lavender}
                    strokeDasharray="4 5"
                    opacity="0.7"
                />
                <text x={74 + (3 / 11) * 698} y="25" className="trace-event-label">
                    {trace.group === "burst" ? "Loss starts" : "RTT changes"}
                </text>
                <path
                    d={path}
                    fill="none"
                    stroke={palette.lime}
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                />
                {[-3, 0, 2, 4, 6, 8].map((value) => (
                    <text
                        key={value}
                        x={62 + ((value + 3) / 11) * 698}
                        y="306"
                        textAnchor="middle"
                        className="trace-tick"
                    >
                        {value}
                    </text>
                ))}
                <motion.line
                    x1={cursorX}
                    x2={cursorX}
                    y1="45"
                    y2="278"
                    stroke="#fafafa"
                    opacity="0.32"
                />
                <motion.circle
                    cx={cursorX}
                    cy={cursorY}
                    r="5.5"
                    fill={palette.lime}
                    stroke="var(--background)"
                    strokeWidth="3"
                />
            </svg>
            <div className="trace-x-label">
                Seconds from {trace.group === "burst" ? "loss burst" : "RTT change"}
            </div>
        </div>
    );
}

function RecoveryPlayer({ trace, running }) {
    const event = trace.events[0];
    const playhead = useMotionValue(-3);
    const [time, setTime] = useState(-3);
    const [playing, setPlaying] = useState(true);
    const focusSamples = useMemo(
        () =>
            trace.samples.filter(
                (sample) =>
                    sample.time >= event - 3 && sample.time <= event + 8 && sample.cwnd != null,
            ),
        [trace, event],
    );
    const current =
        focusSamples.findLast((sample) => sample.time <= event + time) || focusSamples[0];
    const minimum = Math.min(
        ...focusSamples.filter((sample) => sample.time >= event).map((sample) => sample.cwnd),
    );

    useMotionValueEvent(playhead, "change", (value) => {
        const rounded = Math.round(value * 10) / 10;

        setTime((previous) => (previous === rounded ? previous : rounded));
    });

    useEffect(() => {
        if (!playing || !running) return;

        const playback = animate(playhead, 8, {
            duration: Math.max(0.01, (8 - playhead.get()) / 1.5),
            ease: "linear",
            onComplete: () => setPlaying(false),
        });

        return () => playback.stop();
    }, [playhead, playing, running]);

    function replay() {
        playhead.set(-3);
        setPlaying(true);
    }

    function scrub(value) {
        setPlaying(false);
        playhead.set(value[0]);
    }

    return (
        <div className="recovery-layout">
            <div className="recovery-main">
                <TracePlot trace={trace} playhead={playhead} current={current} />
                <div className="trace-controls">
                    <Button
                        variant="outline"
                        size="icon"
                        disabled={!running}
                        aria-label={playing ? "Pause recovery replay" : "Replay recovery trace"}
                        onClick={playing ? () => setPlaying(false) : replay}
                    >
                        {playing ? (
                            <Pause size={16} aria-hidden="true" />
                        ) : (
                            <Play size={16} aria-hidden="true" />
                        )}
                    </Button>
                    <Slider
                        min={-3}
                        max={8}
                        step={0.1}
                        value={[time]}
                        onValueChange={scrub}
                        aria-label="Seconds from the network change"
                    />
                    <output>
                        {time > 0 ? "+" : ""}
                        {time.toFixed(1)} s
                    </output>
                </div>
                <Legend
                    items={[
                        { color: palette.lime, label: "Measured cwnd" },
                        {
                            color: palette.lavender,
                            label: trace.group === "burst" ? "Loss interval" : "RTT step to 400 ms",
                        },
                    ]}
                />
            </div>

            <aside className="recovery-readout">
                <div className="current-cwnd">
                    <span>Last ss sample</span>
                    <strong>
                        {current.cwnd}
                        <small>packets</small>
                    </strong>
                    <span>{(current.time - event).toFixed(2)} s from change</span>
                </div>
                <dl className="recovery-counts">
                    <div>
                        <dt>Lowest shown after change</dt>
                        <dd>
                            {minimum}
                            <small>packets</small>
                        </dd>
                    </div>
                    <div>
                        <dt>TCP timeouts in this run</dt>
                        <dd>{trace.counters.TcpExtTCPTimeouts}</dd>
                    </div>
                    <div>
                        <dt>Tail-loss probes in this run</dt>
                        <dd>{trace.counters.TcpExtTCPLossProbes}</dd>
                    </div>
                </dl>
                <p>
                    {trace.group === "burst"
                        ? `After the ${trace.name.includes("300") ? 300 : 50} ms burst, the lowest shown cwnd was ${minimum} packet${minimum === 1 ? "" : "s"}.`
                        : `The RTT-step run recorded ${trace.counters.TcpExtTCPTimeouts} TCP timeout${trace.counters.TcpExtTCPTimeouts === 1 ? "" : "s"} with tail-loss probes ${trace.name.includes("notlp") ? "off" : "enabled"}.`}
                </p>
                <span className="counter-source">
                    Timeout and probe counts come from nstat over the whole run.
                </span>
            </aside>
        </div>
    );
}

export function Recovery({ running }) {
    const [scenario, setScenario] = useState("burst300");
    const [probes, setProbes] = useState("on");
    const key = `${scenario === "step400" ? "rtostep" : "burst"}/${scenario}${probes === "off" && scenario !== "burst50" ? "-notlp" : ""}`;
    const trace = results.traces.find((item) => item.key === key);

    return (
        <article className="chapter recovery-chapter">
            <Heading
                title="Recovery"
                aside={
                    <div className="recovery-selectors">
                        <Choices
                            label="Network change"
                            value={scenario}
                            onChange={setScenario}
                            options={[
                                { value: "burst300", label: "300 ms loss" },
                                { value: "burst50", label: "50 ms loss" },
                                {
                                    value: "step400",
                                    label: `RTT ${results.math.baseRttMs} → 400 ms`,
                                },
                            ]}
                        />
                        {scenario !== "burst50" && (
                            <Choices
                                label="Tail-loss probes"
                                value={probes}
                                onChange={setProbes}
                                options={[
                                    { value: "on", label: "Default" },
                                    { value: "off", label: "Off" },
                                ]}
                            />
                        )}
                    </div>
                }
            />
            <RecoveryPlayer key={key} trace={trace} running={running} />
        </article>
    );
}
