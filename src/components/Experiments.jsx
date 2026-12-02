import { lazy, Suspense, useState } from "react";
import { motion } from "motion/react";
import { ArrowRightLeft, Network } from "lucide-react";
import results from "@/lib/results.json";
import { palette } from "@/lib/chapters";
import { Choices, Capture, Heading, Legend, Metric, NumberValue } from "./shared";
import { ParkingDiagram, QueueDiagram, WindowDiagram } from "./Diagrams";
import "./experiments.css";

const Plot = lazy(() => import("./Plots"));
const MathView = lazy(() =>
    import("./MathView").then((module) => ({
        default: function Explanation({ type, ...props }) {
            const Component = module[type];

            return <Component {...props} />;
        },
    })),
);

function Chart({ children }) {
    return (
        <Suspense fallback={<output className="exp-chart-loading">Loading chart…</output>}>
            {children}
        </Suspense>
    );
}

function ResultNote({ children }) {
    return <p className="exp-result-note">{children}</p>;
}

function MathPanel(props) {
    return (
        <Suspense fallback={<output className="exp-chart-loading">Loading explanation…</output>}>
            <MathView {...props} />
        </Suspense>
    );
}

export function Buffers({ running, math = false }) {
    const [packets, setPackets] = useState(34);
    const row = results.queue.find((item) => item.packets === packets);

    return (
        <article className="chapter result-chapter">
            <Heading title={math ? "Buffer math" : "Buffer size"} />
            {math ? (
                <MathPanel
                    type="BufferMath"
                    packets={packets}
                    setPackets={setPackets}
                    running={running}
                />
            ) : (
                <>
                    <div className="exp-split exp-buffer-layout">
                        <div className="exp-inspector">
                            <Choices
                                label="Queue size · packets"
                                options={[10, 34, 100, 400]}
                                value={packets}
                                onChange={setPackets}
                            />
                            <div className="exp-metric-pair">
                                <Metric value={row.throughput} unit="Mbps" label="Payload rate" />
                                <Metric
                                    value={row.rtt}
                                    unit="ms"
                                    label="Loaded RTT"
                                    decimals={0}
                                    color="lavender"
                                />
                            </div>
                            <QueueDiagram packets={packets} running={running} />
                            <div className="exp-finding" aria-live="polite">
                                <strong>
                                    {packets === 10
                                        ? "The small queue left capacity unused."
                                        : packets === 400
                                          ? "Almost the same rate. A much longer wait."
                                          : "The link is already close to full."}
                                </strong>
                                <p>
                                    {packets === 400
                                        ? `RTT averaged ${row.rtt.toFixed(0)} ms across the 30-second runs.`
                                        : packets === 10
                                          ? `10 packets delivered ${row.throughput.toFixed(2)} Mbps. A 34-packet queue delivered ${results.queue.find((item) => item.packets === 34).throughput.toFixed(2)} Mbps.`
                                          : "Beyond 34 packets, extra buffering barely changed throughput."}
                                </p>
                            </div>
                        </div>
                        <div className="exp-chart-panel">
                            <Chart>
                                <Plot
                                    data={results.queue}
                                    xKey="packets"
                                    max={11}
                                    rightMax={360}
                                    xLabel="Queue size · packets"
                                    yLabel="Payload rate · Mbps"
                                    rightLabel="Loaded RTT · ms"
                                    selected={packets}
                                    running={running}
                                    series={[
                                        {
                                            key: "throughput",
                                            label: "Payload rate",
                                            color: palette.lime,
                                            error: "sd",
                                        },
                                        {
                                            key: "rtt",
                                            label: "Loaded RTT",
                                            color: palette.lavender,
                                            axis: "right",
                                            error: "rttSd",
                                        },
                                    ]}
                                />
                            </Chart>
                            <ResultNote>
                                Recorded means from 3 runs. Error bars show standard deviation.
                            </ResultNote>
                        </div>
                    </div>
                </>
            )}
        </article>
    );
}

export function Windows({ running, math = false }) {
    const [windowSize, setWindowSize] = useState(16);
    const [rtt, setRtt] = useState(results.math.baseRttMs);
    const row = results.window.find((item) => item.window === windowSize && item.rtt === rtt);
    const rtts = [...new Set(results.window.map((item) => item.rtt))].sort((a, b) => a - b);
    const data = [16, 32, 64].map((size) => {
        const item = { window: size };

        for (const delay of rtts) {
            const measured = results.window.find(
                (sample) => sample.window === size && sample.rtt === delay,
            );
            item[`r${delay}`] = measured.throughput;
            item[`sd${delay}`] = measured.sd;
        }

        return item;
    });

    return (
        <article className="chapter result-chapter">
            <Heading title={math ? "Window / RTT" : "Receive window"} />
            {math ? (
                <MathPanel
                    type="WindowMath"
                    windowSize={windowSize}
                    setWindowSize={setWindowSize}
                    rtt={rtt}
                    setRtt={setRtt}
                    running={running}
                />
            ) : (
                <>
                    <div className="exp-split exp-window-layout">
                        <div className="exp-inspector">
                            <div className="exp-control-pair">
                                <Choices
                                    label="Socket buffer request · KiB"
                                    options={[16, 32, 64]}
                                    value={windowSize}
                                    onChange={setWindowSize}
                                />
                                <Choices
                                    label="Base RTT · ms"
                                    options={rtts}
                                    value={rtt}
                                    onChange={setRtt}
                                />
                            </div>
                            <Metric
                                value={row.throughput}
                                unit="Mbps"
                                label="Measured payload rate"
                            />
                            <WindowDiagram window={windowSize} rtt={rtt} running={running} />
                            <div className="exp-finding">
                                <strong>The receive window and RTT give a rate estimate.</strong>
                                <p>
                                    At 16 KiB, the measured rate was{" "}
                                    {results.window
                                        .find((item) => item.window === 16 && item.rtt === rtts[0])
                                        .throughput.toFixed(2)}{" "}
                                    Mbps at {rtts[0]} ms and{" "}
                                    {results.window
                                        .find((item) => item.window === 16 && item.rtt === rtts[2])
                                        .throughput.toFixed(2)}{" "}
                                    Mbps at {rtts[2]} ms.
                                </p>
                            </div>
                        </div>
                        <div className="exp-chart-panel">
                            <Chart>
                                <Plot
                                    className="exp-window-plot"
                                    data={data}
                                    xKey="window"
                                    max={11}
                                    xLabel="Socket buffer request · KiB"
                                    yLabel="Payload rate · Mbps"
                                    selected={windowSize}
                                    running={running}
                                    series={rtts.map((delay, index) => ({
                                        key: `r${delay}`,
                                        label: `${delay} ms RTT`,
                                        color: [palette.lime, palette.cyan, palette.lavender][
                                            index
                                        ],
                                        error: `sd${delay}`,
                                    }))}
                                />
                            </Chart>
                            <div className="exp-window-capture">
                                <div>
                                    <span>
                                        Receiver ACK, 16 KiB / {results.math.baseRttMs} ms run
                                    </span>
                                    <strong>
                                        {results.captures.window.advertisedBytes.toLocaleString(
                                            "en-US",
                                        )}
                                        -byte advertised window
                                    </strong>
                                </div>
                                <Capture type="window">Inspect window</Capture>
                            </div>
                            <ResultNote>
                                The socket setting and the advertised window are different values.
                            </ResultNote>
                        </div>
                    </div>
                </>
            )}
        </article>
    );
}

export function Sharing({ running, math = false }) {
    const [connections, setConnections] = useState("4:1");
    const row = results.parallel.find((item) => `${item.a}:${item.b}` === connections);
    const leading = results.rtt.reduce((best, item) =>
        item.throughput > best.throughput ? item : best,
    );

    return (
        <article className="chapter result-chapter">
            <Heading title={math ? "Sharing by connection" : "Sharing the link"} />
            {math ? (
                <MathPanel
                    type="SharingMath"
                    connections={connections}
                    setConnections={setConnections}
                    running={running}
                />
            ) : (
                <>
                    <div className="exp-sharing-layout">
                        <section
                            className="exp-share-side"
                            aria-label="Sharing by connection count"
                        >
                            <Choices
                                label="Connections · A : B"
                                options={[
                                    { value: "1:1", label: "1 : 1" },
                                    { value: "1:4", label: "1 : 4" },
                                    { value: "4:1", label: "4 : 1" },
                                ]}
                                value={connections}
                                onChange={setConnections}
                            />
                            <div className="exp-share-values">
                                <Metric value={row.share} unit="%" label="User A" decimals={0} />
                                <Metric
                                    value={100 - row.share}
                                    unit="%"
                                    label="User B"
                                    decimals={0}
                                    color="lavender"
                                />
                            </div>
                            <div className="exp-share-track" aria-hidden="true">
                                <motion.div
                                    className="exp-share-a"
                                    initial={false}
                                    animate={{ scaleX: row.share / 100 }}
                                    transition={
                                        running
                                            ? { type: "spring", stiffness: 100, damping: 24 }
                                            : { duration: 0 }
                                    }
                                />
                                <motion.div
                                    className="exp-share-b"
                                    initial={false}
                                    animate={{ scaleX: 1 - row.share / 100 }}
                                    transition={
                                        running
                                            ? { type: "spring", stiffness: 100, damping: 24 }
                                            : { duration: 0 }
                                    }
                                />
                            </div>
                            <div className="exp-connection-groups">
                                {[
                                    ["A", row.a],
                                    ["B", row.b],
                                ].map(([name, count]) => (
                                    <div key={name} data-user={name}>
                                        <div className="exp-connection-icons" aria-hidden="true">
                                            {Array.from({ length: count }, (_, index) => (
                                                <motion.span
                                                    key={index}
                                                    initial={
                                                        running ? { opacity: 0, scale: 0.8 } : false
                                                    }
                                                    animate={{ opacity: 1, scale: 1 }}
                                                >
                                                    <Network size={20} strokeWidth={1.4} />
                                                </motion.span>
                                            ))}
                                        </div>
                                        <span>
                                            {count} {count === 1 ? "connection" : "connections"}
                                        </span>
                                    </div>
                                ))}
                            </div>
                            <div className="exp-finding">
                                <strong>More connections gave one user a larger share.</strong>
                                <p>
                                    A averaged{" "}
                                    {results.parallel
                                        .find((item) => item.a === 1 && item.b === 4)
                                        .share.toFixed(0)}
                                    % with a 1 : 4 split and{" "}
                                    {results.parallel
                                        .find((item) => item.a === 4 && item.b === 1)
                                        .share.toFixed(0)}
                                    % with a 4 : 1 split.
                                </p>
                            </div>
                        </section>
                        <section
                            className="exp-rtt-side"
                            aria-label="Separate RTT fairness experiment"
                        >
                            <div className="exp-section-title">
                                <h2>RTT also affected sharing.</h2>
                                <p>
                                    Four flows, different round trips. The {leading.rtt} ms flow had
                                    the highest mean at {leading.throughput.toFixed(2)} Mbps.
                                </p>
                            </div>
                            <div className="exp-rtt-bars">
                                {results.rtt.map((item, index) => (
                                    <div className="exp-rtt-row" key={item.rtt}>
                                        <span className="exp-rtt-label">
                                            {item.rtt}
                                            <small>ms RTT</small>
                                        </span>
                                        <div className="exp-rtt-track">
                                            <motion.div
                                                initial={false}
                                                animate={{ scaleX: item.throughput / 4 }}
                                                transition={
                                                    running
                                                        ? { duration: 0.6, delay: index * 0.05 }
                                                        : { duration: 0 }
                                                }
                                            />
                                        </div>
                                        <span className="exp-rtt-value">
                                            {item.throughput.toFixed(2)}
                                            <small>± {item.sd.toFixed(2)} Mbps</small>
                                        </span>
                                    </div>
                                ))}
                            </div>
                            <ResultNote>
                                3-run mean ± standard deviation, showing variation across runs.
                            </ResultNote>
                        </section>
                    </div>
                </>
            )}
        </article>
    );
}

export function Bottlenecks({ running, math = false }) {
    const [first, setFirst] = useState(5);
    const rows = results.parking[`2hop-${first}-10`];

    return (
        <article className="chapter result-chapter">
            <Heading title={math ? "Sharing two links" : "Multiple bottlenecks"} />
            {math ? (
                <MathPanel type="ParkingMath" first={first} setFirst={setFirst} running={running} />
            ) : (
                <>
                    <div className="exp-parking-layout">
                        <div className="exp-parking-network">
                            <Choices
                                label="Link capacities · Mbps"
                                options={[
                                    { value: 5, label: "5 then 10" },
                                    { value: 10, label: "10 then 10" },
                                ]}
                                value={first}
                                onChange={setFirst}
                            />
                            <ParkingDiagram first={first} running={running} />
                            <ResultNote>Each flow had the same 40 ms base RTT.</ResultNote>
                        </div>
                        <div className="exp-parking-results">
                            <div className="exp-section-title">
                                <h2>Measured rate vs. max-min share</h2>
                                <p>Payload rate · Mbps · mean ± SD over 3 runs</p>
                            </div>
                            <Legend
                                items={[
                                    { color: palette.lime, label: "Measured" },
                                    { color: palette.muted, label: "Prediction" },
                                ]}
                            />
                            <div className="exp-comparison-bars">
                                {rows.map((row) => (
                                    <div
                                        className="exp-comparison-row"
                                        key={row.flow}
                                        data-focus={row.flow === "A"}
                                    >
                                        <span className="exp-flow-name">{row.flow}</span>
                                        <div className="exp-comparison-tracks">
                                            <div>
                                                <motion.i
                                                    initial={false}
                                                    animate={{ scaleX: row.throughput / 10 }}
                                                    transition={
                                                        running
                                                            ? {
                                                                  type: "spring",
                                                                  stiffness: 100,
                                                                  damping: 24,
                                                              }
                                                            : { duration: 0 }
                                                    }
                                                />
                                                <span>
                                                    {row.throughput.toFixed(2)}{" "}
                                                    <small>± {row.sd.toFixed(2)}</small>
                                                </span>
                                            </div>
                                            <div>
                                                <motion.i
                                                    initial={false}
                                                    animate={{ scaleX: row.prediction / 10 }}
                                                    transition={
                                                        running
                                                            ? {
                                                                  type: "spring",
                                                                  stiffness: 100,
                                                                  damping: 24,
                                                              }
                                                            : { duration: 0 }
                                                    }
                                                />
                                                <span>{row.prediction.toFixed(2)}</span>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                            <div className="exp-finding">
                                <strong>A fell below its predicted share in both layouts.</strong>
                            </div>
                        </div>
                    </div>
                </>
            )}
        </article>
    );
}

export function Udp({ running, math = false, mode = "background" }) {
    const [offered, setOffered] = useState(5);
    const [queue, setQueue] = useState(100);
    const row = results.udp.find((item) => item.offered === offered);
    const sample = results.udpDelay.find((item) => item.packets === queue);

    return (
        <article className="chapter result-chapter">
            <Heading
                title={
                    mode === "delay"
                        ? math
                            ? "Estimating one-way delay"
                            : "Low-rate UDP"
                        : math
                          ? "TCP's remaining capacity"
                          : "TCP and UDP"
                }
            />
            {math ? (
                <MathPanel
                    type="UdpMath"
                    mode={mode}
                    offered={offered}
                    setOffered={setOffered}
                    queue={queue}
                    setQueue={setQueue}
                    running={running}
                />
            ) : (
                <>
                    {mode === "background" ? (
                        <div className="exp-split">
                            <div className="exp-inspector">
                                <Choices
                                    label="UDP offered rate · Mbps"
                                    options={[2, 5, 8, 12]}
                                    value={offered}
                                    onChange={setOffered}
                                />
                                <div className="exp-metric-pair">
                                    <Metric value={row.tcp} unit="Mbps" label="TCP received" />
                                    <Metric
                                        value={row.udp}
                                        unit="Mbps"
                                        label="UDP received"
                                        color="cyan"
                                    />
                                </div>
                                <div className="exp-load-meter">
                                    <span>Received payload on the 10 Mbps link</span>
                                    <div className="exp-load-track">
                                        <motion.div
                                            className="exp-load-tcp"
                                            initial={false}
                                            animate={{ scaleX: row.tcp / 10 }}
                                            transition={
                                                running ? { duration: 0.55 } : { duration: 0 }
                                            }
                                        />
                                        <motion.div
                                            className="exp-load-udp"
                                            initial={false}
                                            animate={{ scaleX: row.udp / 10 }}
                                            transition={
                                                running ? { duration: 0.55 } : { duration: 0 }
                                            }
                                        />
                                    </div>
                                    <Legend
                                        items={[
                                            { color: palette.lime, label: "TCP" },
                                            { color: palette.cyan, label: "UDP" },
                                        ]}
                                    />
                                </div>
                                <div className="exp-finding">
                                    <strong>TCP got what UDP left.</strong>
                                    <p>
                                        At 12 Mbps offered UDP, total TCP throughput was{" "}
                                        {results.udp
                                            .find((item) => item.offered === 12)
                                            .tcp.toFixed(2)}{" "}
                                        Mbps.
                                    </p>
                                </div>
                            </div>
                            <div className="exp-chart-panel">
                                <Chart>
                                    <Plot
                                        data={results.udp}
                                        xKey="offered"
                                        max={11}
                                        xLabel="UDP offered rate · Mbps"
                                        yLabel="Received payload · Mbps"
                                        selected={offered}
                                        running={running}
                                        series={[
                                            {
                                                key: "tcp",
                                                label: "TCP total",
                                                color: palette.lime,
                                                error: "sd",
                                            },
                                            { key: "udp", label: "UDP", color: palette.cyan },
                                        ]}
                                    />
                                </Chart>
                                <ResultNote>
                                    3 Reno flows and 1 fixed-rate UDP stream. Means from 3 runs.
                                </ResultNote>
                            </div>
                        </div>
                    ) : (
                        <div className="exp-split">
                            <div className="exp-inspector">
                                <Choices
                                    label="Queue size · packets"
                                    options={[10, 34, 100]}
                                    value={queue}
                                    onChange={setQueue}
                                />
                                <Metric
                                    value={sample.delay}
                                    unit="ms"
                                    label="Estimated one-way delay"
                                    color="cyan"
                                    decimals={0}
                                />
                                <div className="exp-udp-source">
                                    <ArrowRightLeft
                                        size={27}
                                        strokeWidth={1.3}
                                        aria-hidden="true"
                                    />
                                    <div>
                                        <strong>64 kbps UDP</strong>
                                        <span>160-byte payloads generated by iperf3</span>
                                    </div>
                                </div>
                                <div className="exp-delay-gauge">
                                    <span>0 ms</span>
                                    <div>
                                        <motion.i
                                            initial={false}
                                            animate={{ scaleX: sample.delay / 120 }}
                                            transition={
                                                running
                                                    ? {
                                                          type: "spring",
                                                          stiffness: 110,
                                                          damping: 24,
                                                      }
                                                    : { duration: 0 }
                                            }
                                        />
                                    </div>
                                    <span>120 ms</span>
                                </div>
                                <div className="exp-finding">
                                    <strong>The rate stayed close to 64 kbps. Delay grew.</strong>
                                    <p>
                                        Going from 10 to 100 packets increased estimated one-way
                                        delay from {results.udpDelay[0].delay.toFixed(0)} to{" "}
                                        {results.udpDelay.at(-1).delay.toFixed(0)} ms.
                                    </p>
                                </div>
                            </div>
                            <div className="exp-chart-panel">
                                <Chart>
                                    <Plot
                                        data={results.udpDelay}
                                        xKey="packets"
                                        max={120}
                                        xLabel="Queue size · packets"
                                        yLabel="Estimated one-way delay · ms"
                                        selected={queue}
                                        running={running}
                                        series={[
                                            {
                                                key: "delay",
                                                label: "Estimated one-way delay",
                                                color: palette.cyan,
                                                error: "sd",
                                            },
                                        ]}
                                    />
                                </Chart>
                                <ResultNote>
                                    Ping estimate: idle RTT / 2 + (loaded RTT - idle RTT). Assumes
                                    the added RTT comes from the forward queue.
                                </ResultNote>
                            </div>
                        </div>
                    )}
                </>
            )}
        </article>
    );
}

export function Loss({ running, math = false }) {
    const [loss, setLoss] = useState(0.5);
    const row = results.loss.find((item) => item.loss === loss);

    return (
        <article className="chapter result-chapter">
            <Heading title={math ? "Loss and throughput" : "Packet loss"} />
            {math ? (
                <MathPanel type="LossMath" loss={loss} setLoss={setLoss} running={running} />
            ) : (
                <>
                    <div className="exp-split">
                        <div className="exp-inspector">
                            <Choices
                                label="Configured random loss"
                                options={[0.1, 0.5, 1, 2].map((value) => ({
                                    value,
                                    label: `${value}%`,
                                }))}
                                value={loss}
                                onChange={setLoss}
                            />
                            <Metric
                                value={row.throughput}
                                unit="Mbps"
                                label="Measured payload rate"
                            />
                            <div className="exp-loss-example">
                                <div className="exp-loss-packets" aria-hidden="true">
                                    {Array.from({ length: 12 }, (_, i) => (
                                        <i key={i} data-missing={i === 5} />
                                    ))}
                                </div>
                                <span>Illustration: missing bytes have to be resent.</span>
                            </div>
                            <div className="exp-model-value">
                                <span>Lecture prediction</span>
                                <strong>
                                    <NumberValue value={row.prediction} decimals={2} />
                                    <small>Mbps</small>
                                </strong>
                            </div>
                            <div className="exp-finding">
                                <strong>
                                    {results.loss[0].throughput.toFixed(2)} Mbps became{" "}
                                    {results.loss.at(-1).throughput.toFixed(2)} Mbps.
                                </strong>
                                <p>
                                    That was the change from 0.1% to 2% loss. The measured rates
                                    stayed close to the 1 / √loss model.
                                </p>
                            </div>
                        </div>
                        <div className="exp-chart-panel">
                            <Chart>
                                <Plot
                                    data={results.loss}
                                    xKey="loss"
                                    max={10}
                                    xLabel="Configured random loss · %"
                                    yLabel="Payload rate · Mbps"
                                    selected={loss}
                                    running={running}
                                    series={[
                                        {
                                            key: "prediction",
                                            label: "Lecture model",
                                            color: palette.muted,
                                            dashed: true,
                                        },
                                        {
                                            key: "throughput",
                                            label: "Measured",
                                            color: palette.lime,
                                            error: "sd",
                                        },
                                    ]}
                                />
                            </Chart>
                            <div className="exp-loss-capture">
                                <ResultNote>
                                    The model uses the measured RTT. Means and standard deviations
                                    come from 3 runs.
                                </ResultNote>
                                <Capture>Inspect packets</Capture>
                            </div>
                        </div>
                    </div>
                </>
            )}
        </article>
    );
}
