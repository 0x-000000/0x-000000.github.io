import { useState } from "react";
import { motion } from "motion/react";
import { Choices, Metric, NumberValue } from "./shared";
import { ParkingDiagram, QueueDiagram } from "./Diagrams";
import results from "@/lib/results.json";
import "./math.css";

function Value({ value, unit, decimals = 2, color = "lime" }) {
    return (
        <span className="math-value" data-accent={color}>
            <NumberValue value={value} decimals={decimals} />
            {unit && <small>{unit}</small>}
        </span>
    );
}

function Fraction({ top, bottom }) {
    return (
        <span className="math-fraction">
            <span>{top}</span>
            <span>{bottom}</span>
        </span>
    );
}

function Step({ label, children }) {
    return (
        <div className="math-step">
            <h2>{label}</h2>
            <div className="math-equation">{children}</div>
        </div>
    );
}

function Layout({ controls, children, note }) {
    return (
        <div className="math-view">
            <div className="math-controls">{controls}</div>
            <div className="math-columns">{children}</div>
            <p className="math-note">{note}</p>
        </div>
    );
}

function RateBar({ label, value, max = 10, color = "lime", running = true, unit = "Mbps" }) {
    return (
        <div className="math-rate">
            <div>
                <span>{label}</span>
                <strong>
                    <NumberValue value={value} decimals={2} /> {unit}
                </strong>
            </div>
            <div className="math-rate-track">
                <motion.span
                    data-accent={color}
                    initial={false}
                    animate={{ scaleX: Math.min(1, Math.max(0, value / max)) }}
                    transition={
                        running ? { type: "spring", stiffness: 110, damping: 25 } : { duration: 0 }
                    }
                />
            </div>
        </div>
    );
}

export function BufferMath({ packets, setPackets, running }) {
    const bytes = packets * 1514;
    const delay = (bytes * 8) / 10000;

    return (
        <Layout
            controls={
                <Choices
                    label="Queue size · packets"
                    options={[10, 34, 100, 400]}
                    value={packets}
                    onChange={setPackets}
                />
            }
            note="At 10 Mbps, one 1,514 B frame takes 1.21 ms to send. The switch frees queue space when transmitting; only the sender waits for ACKs."
        >
            <div className="math-working">
                <Step label="01 · Bytes in a full queue">
                    <Value value={packets} decimals={0} />
                    <span>×</span>
                    <span>
                        1,514 <small>B</small>
                    </span>
                    <span>=</span>
                    <Value value={bytes} decimals={0} unit="B" color="cyan" />
                </Step>
                <Step label="02 · Queue drain time = bits ÷ output rate">
                    <Fraction
                        top={
                            <>
                                <Value value={bytes} decimals={0} color="cyan" /> × 8
                            </>
                        }
                        bottom={
                            <>
                                10,000,000 <small>bits/s</small>
                            </>
                        }
                    />
                    <span>=</span>
                    <Value value={delay} unit="ms" color="lavender" />
                </Step>
                <div className="math-drain">
                    <span>Time to drain a full queue if new arrivals stop</span>
                    <div>
                        <motion.i
                            initial={false}
                            animate={{ scaleX: packets / 400 }}
                            transition={
                                running
                                    ? { type: "spring", stiffness: 95, damping: 22 }
                                    : { duration: 0 }
                            }
                        />
                    </div>
                    <span>0 to 484.48 ms</span>
                </div>
            </div>
            <div className="math-explanation">
                <QueueDiagram packets={packets} running={running} />
                <div className="math-small-calculation">
                    <h2>TCP window needed at 40 ms RTT</h2>
                    <div>
                        <Fraction top="10,000,000 × 0.040" bottom="8 × 1,514" /> ≈{" "}
                        <Value
                            value={(10000000 * 0.04) / (8 * 1514)}
                            decimals={2}
                            unit="frames"
                            color="cyan"
                        />
                    </div>
                    <p>
                        Round up to 34 full frames awaiting ACKs. The 40 ms is the configured round
                        trip.
                    </p>
                </div>
            </div>
        </Layout>
    );
}

export function WindowMath({ windowSize, setWindowSize, rtt, setRtt, running }) {
    const sample = results.math.window
        .find((row) => row.window === windowSize && row.rtt === rtt)
        .runs.reduce((lowest, run) => (run.measuredMbps < lowest.measuredMbps ? run : lowest));
    const bound = (sample.advertisedBytes * 8) / (sample.idleRttMs * 1000);
    const capacity = (10 * 1448) / 1514;
    const rate = Math.min(bound, capacity);

    return (
        <Layout
            controls={
                <>
                    <Choices
                        label="Socket buffer request · KiB"
                        options={[16, 32, 64]}
                        value={windowSize}
                        onChange={setWindowSize}
                    />
                    <Choices
                        label="Configured round trip · ms"
                        options={[...new Set(results.math.window.map((row) => row.rtt))].sort(
                            (a, b) => a - b,
                        )}
                        value={rtt}
                        onChange={setRtt}
                    />
                </>
            }
            note="W is H5's rwnd; H1 also obeys its congestion window, cwnd. Idle ping RTT estimates ACK timing; TCP can differ. Lowest-throughput run of three; next slide shows means."
        >
            <div className="math-working">
                <Step label="01 · H5's advertised receive window, rwnd">
                    <Value value={sample.advertisedBytes} decimals={0} unit="B" color="cyan" />
                    <span className="math-equation-caption">
                        {sample.socketRequestedBytes / 1024} KiB requested ·{" "}
                        {sample.socketReceiveBytes / 1024} KiB Linux buffer
                    </span>
                </Step>
                <Step label="02 · Window × 8 bits/byte ÷ idle ping RTT">
                    <Fraction
                        top={
                            <>
                                <Value value={sample.advertisedBytes} decimals={0} color="cyan" /> ×
                                8
                            </>
                        }
                        bottom={
                            <>
                                <Value
                                    value={sample.idleRttMs / 1000}
                                    decimals={4}
                                    color="lavender"
                                />{" "}
                                <small>seconds RTT</small>
                            </>
                        }
                    />
                    <span>=</span>
                    <Value value={bound} unit="Mbps" />
                </Step>
                <Step label="03 · Estimate = min(window estimate, payload capacity)">
                    <span>min(</span>
                    <Value value={bound} />
                    <span>,</span>
                    <Value value={capacity} color="lavender" />
                    <span>) =</span>
                    <Value value={rate} unit="Mbps" />
                </Step>
            </div>
            <div className="math-explanation math-window-explanation">
                <h2>Window or link capacity?</h2>
                <RateBar
                    label="Receive-window estimate"
                    value={bound}
                    max={Math.max(12, bound)}
                    color="cyan"
                    running={running}
                />
                <RateBar
                    label="TCP payload capacity"
                    value={capacity}
                    max={Math.max(12, bound)}
                    color="lavender"
                    running={running}
                />
                <div className="math-answer">
                    <Metric value={rate} unit="Mbps" label="Estimated payload rate" />
                    <p>
                        {bound < capacity
                            ? "ACKs return too slowly for this window to fill the link."
                            : "The receive window allows a full link; cwnd can still limit it."}
                    </p>
                </div>
                <div className="math-measured">
                    <span>Measured in this run</span>
                    <strong>{sample.measuredMbps.toFixed(2)} Mbps</strong>
                </div>
            </div>
        </Layout>
    );
}

export function SharingMath({ connections, setConnections, running }) {
    const row = results.parallel.find((item) => `${item.a}:${item.b}` === connections);
    const total = row.a + row.b;
    const share = (row.a / total) * 100;
    const capacity = (10 * 1448) / 1514;

    return (
        <Layout
            controls={
                <Choices
                    label="Connections · A : B"
                    options={["1:1", "1:4", "4:1"]}
                    value={connections}
                    onChange={setConnections}
                />
            }
            note="Each TCP connection competes separately. Similar RTTs suggest similar average rates per connection; more connections give a user more shares."
        >
            <div className="math-working">
                <Step label="01 · Count TCP connections from A and B">
                    <Value value={row.a} decimals={0} unit="A" />
                    <span>+</span>
                    <Value value={row.b} decimals={0} unit="B" color="lavender" />
                    <span>=</span>
                    <Value value={total} decimals={0} unit="flows" color="cyan" />
                </Step>
                <div className="math-connections">
                    {Array.from({ length: total }, (_, i) => (
                        <motion.div
                            key={`${connections}-${i}`}
                            data-accent={i < row.a ? "lime" : "lavender"}
                            initial={running ? { opacity: 0, y: 8 } : false}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: i * 0.04 }}
                        >
                            <span>{i < row.a ? `A${i + 1}` : `B${i - row.a + 1}`}</span>
                            <small>{(capacity / total).toFixed(2)} Mbps</small>
                        </motion.div>
                    ))}
                </div>
                <p className="math-between">
                    {capacity.toFixed(2)} Mbps of payload ÷ {total} connections ={" "}
                    {(capacity / total).toFixed(2)} Mbps each.
                </p>
                <Step label="02 · A's share = A's connections ÷ total connections">
                    <Fraction
                        top={<Value value={row.a} decimals={0} />}
                        bottom={<Value value={total} decimals={0} color="cyan" />}
                    />
                    <span>× 100 =</span>
                    <Value value={share} decimals={0} unit="%" />
                </Step>
            </div>
            <div className="math-explanation">
                <h2>User A's share</h2>
                <RateBar
                    label="Equal-per-flow prediction"
                    value={share}
                    max={100}
                    unit="%"
                    running={running}
                />
                <RateBar
                    label="Measured mean"
                    value={row.share}
                    max={100}
                    unit="%"
                    color="cyan"
                    running={running}
                />
                <div className="math-answer">
                    <Metric
                        value={row.share}
                        unit="%"
                        label="Measured share across 3 runs"
                        color="cyan"
                    />
                    <p>
                        {row.a > row.b
                            ? "Four connections let A compete for four shares of the same link."
                            : row.a < row.b
                              ? "A has one connection while B competes with four."
                              : "One connection each predicts a 50 / 50 split."}
                    </p>
                </div>
            </div>
        </Layout>
    );
}

export function ParkingMath({ first, setFirst, running }) {
    const left = (first * 1448) / 1514;
    const right = (10 * 1448) / 1514;
    const fair = Math.min(left / 2, right / 3);
    const remaining = first === 5 ? (right - fair) / 2 : left - fair;
    const rows = results.parking[`2hop-${first}-10`];

    return (
        <Layout
            controls={
                <Choices
                    label="Link capacities · Mbps"
                    options={[
                        { value: 5, label: "5 then 10" },
                        { value: 10, label: "10 then 10" },
                    ]}
                    value={first}
                    onChange={setFirst}
                />
            }
            note="Ideal max-min sharing: raise all rates equally, freeze flows on a full link, then share the spare capacity. A uses both links, D only link 1, B and C only link 2."
        >
            <div className="math-working">
                <p className="math-between">
                    Link 1: {left.toFixed(2)} Mbps payload. Link 2: {right.toFixed(2)} Mbps payload.
                </p>
                <Step
                    label={
                        first === 5
                            ? "01 · A and D fill the first link"
                            : "01 · A, B and C fill the second link"
                    }
                >
                    <span>min(</span>
                    <Fraction top={<Value value={left} color="cyan" />} bottom="2 flows" />
                    <span>,</span>
                    <Fraction top={<Value value={right} color="lavender" />} bottom="3 flows" />
                    <span>) =</span>
                    <Value value={fair} unit="Mbps" />
                </Step>
                <Step
                    label={
                        first === 5
                            ? "02 · B and C share what A leaves on link 2"
                            : "02 · D gets what A leaves on link 1"
                    }
                >
                    {first === 5 ? (
                        <Fraction
                            top={
                                <>
                                    <Value value={right} color="lavender" /> −{" "}
                                    <Value value={fair} />
                                </>
                            }
                            bottom="2 flows"
                        />
                    ) : (
                        <>
                            <Value value={left} color="cyan" />
                            <span>−</span>
                            <Value value={fair} />
                        </>
                    )}
                    <span>=</span>
                    <Value value={remaining} unit="Mbps" color="cyan" />
                </Step>
                <div className="math-parking-rates">
                    {rows.map((row) => (
                        <div key={row.flow}>
                            <span>Flow {row.flow}</span>
                            <strong>
                                <NumberValue value={row.prediction} decimals={2} />
                            </strong>
                            <small>Mbps predicted</small>
                        </div>
                    ))}
                </div>
            </div>
            <div className="math-explanation math-parking-explanation">
                <ParkingDiagram first={first} running={running} />
                <div className="math-measured">
                    <span>Flow A, measured mean</span>
                    <strong>
                        {rows.find((row) => row.flow === "A").throughput.toFixed(2)} Mbps
                    </strong>
                </div>
                <p className="math-subnote">
                    All flows have 40 ms configured RTT. Reno's measured rates differ from this
                    ideal split; A competes at both bottlenecks.
                </p>
            </div>
        </Layout>
    );
}

export function UdpMath({ mode, offered, setOffered, queue, setQueue, running }) {
    if (mode === "delay") {
        const sample = results.math.udpDelay.find((row) => row.packets === queue);
        const waiting = sample.loadedRttMs - sample.idleRttMs;
        const delay = sample.idleRttMs / 2 + waiting;

        return (
            <Layout
                controls={
                    <>
                        <Choices
                            label="Queue size · packets"
                            options={[10, 34, 100]}
                            value={queue}
                            onChange={setQueue}
                        />
                    </>
                }
                note="Uses idle H1→H5 and loaded H4→H8 pings with equal configured path delays. Added waiting is assigned to the forward path; this is not direct UDP timing."
            >
                <div className="math-working">
                    <Step label="01 · Find the added RTT">
                        <Value value={sample.loadedRttMs} color="lavender" />
                        <span>−</span>
                        <Value value={sample.idleRttMs} color="cyan" />
                        <span>=</span>
                        <Value value={waiting} unit="ms" />
                    </Step>
                    <p className="math-between">
                        Loaded RTT minus idle RTT estimates the added queueing delay.
                    </p>
                    <Step label="02 · Half the idle RTT + added RTT">
                        <Fraction
                            top={<Value value={sample.idleRttMs} color="cyan" />}
                            bottom="2"
                        />
                        <span>+</span>
                        <Value value={waiting} />
                        <span>=</span>
                        <Value value={delay} unit="ms" color="lavender" />
                    </Step>
                </div>
                <div className="math-explanation">
                    <h2>Where the time went</h2>
                    <RateBar
                        label="Half the idle RTT"
                        value={sample.idleRttMs / 2}
                        max={120}
                        unit="ms"
                        color="cyan"
                        running={running}
                    />
                    <RateBar
                        label="Added RTT under load"
                        value={waiting}
                        max={120}
                        unit="ms"
                        running={running}
                    />
                    <div className="math-answer">
                        <Metric
                            value={delay}
                            unit="ms"
                            label="Estimated one-way delay"
                            color="lavender"
                        />
                        <p>Small UDP packets share the same queue.</p>
                    </div>
                </div>
            </Layout>
        );
    }

    const sample = results.math.udp.find((row) => row.offered === offered);
    const remaining = Math.max(0, 10 - sample.wireMbps);
    const payload = (remaining * 1448) / 1514;
    const measured = results.udp.find((row) => row.offered === offered);

    return (
        <Layout
            controls={
                <>
                    <Choices
                        label="UDP offered rate · Mbps"
                        options={[2, 5, 8, 12]}
                        value={offered}
                        onChange={setOffered}
                    />
                </>
            }
            note="This is the drop-tail leftover-capacity estimate. UDP keeps its offered rate while TCP backs off. The model includes 42 bytes of UDP/IP/Ethernet overhead."
        >
            <div className="math-working">
                <Step label="01 · UDP payload plus packet overhead">
                    <Value value={offered} decimals={0} />
                    <span>×</span>
                    <Fraction top={`${sample.payloadBytes} + 42`} bottom={sample.payloadBytes} />
                    <span>=</span>
                    <Value value={sample.wireMbps} unit="Mbps" color="cyan" />
                </Step>
                <Step label="02 · Capacity left on the 10 Mbps link">
                    <span>max(0, 10 −</span>
                    <Value value={sample.wireMbps} color="cyan" />
                    <span>) =</span>
                    <Value value={remaining} unit="Mbps" />
                </Step>
                <Step label="03 · Convert the remainder to TCP payload">
                    <Value value={remaining} />
                    <span>×</span>
                    <Fraction top="1,448" bottom="1,514" />
                    <span>=</span>
                    <Value value={payload} unit="Mbps" color="lavender" />
                </Step>
            </div>
            <div className="math-explanation">
                <h2>UDP demand and TCP's remainder</h2>
                <RateBar
                    label="UDP demand, with headers"
                    value={sample.wireMbps}
                    max={13}
                    color="cyan"
                    running={running}
                />
                <RateBar
                    label="TCP payload estimate"
                    value={payload}
                    max={13}
                    color="lavender"
                    running={running}
                />
                <div className="math-answer">
                    <Metric value={measured.tcp} unit="Mbps" label="TCP received, mean of 3 runs" />
                    <p>
                        {offered > 10
                            ? "UDP asks for more than the entire link. TCP's measured share is close to zero."
                            : "As UDP takes more capacity, TCP's available rate shrinks."}
                    </p>
                </div>
            </div>
        </Layout>
    );
}

export function LossMath({ loss, setLoss, running }) {
    const [run, setRun] = useState(1);
    const sample = results.math.loss.find((row) => row.loss === loss).runs[run - 1];
    const probability = loss / 100;
    const rate = (1448 * 8 * Math.sqrt(1.5)) / (sample.srttMs * 1000 * Math.sqrt(probability));
    const capped = Math.min((10 * 1448) / 1514, rate);
    const points = Array.from({ length: 80 }, (_, i) => {
        const p = 0.001 + (i / 79) * 0.019;
        const y = Math.min(
            (10 * 1448) / 1514,
            (1448 * 8 * Math.sqrt(1.5)) / (sample.srttMs * 1000 * Math.sqrt(p)),
        );

        return `${35 + (i / 79) * 330},${160 - (y / 10) * 135}`;
    }).join(" ");

    return (
        <Layout
            controls={
                <>
                    <Choices
                        label="Configured loss · %"
                        options={[0.1, 0.5, 1, 2]}
                        value={loss}
                        onChange={setLoss}
                    />
                    <Choices label="Run" options={[1, 2, 3]} value={run} onChange={setRun} />
                </>
            }
            note="Reno approximation using 1,448-byte payload segments and the selected run's measured mean SRTT. The lab prediction averages this calculation over three runs."
        >
            <div className="math-working">
                <Step label="01 · Convert percent to probability">
                    <Fraction top={<Value value={loss} decimals={1} />} bottom="100" />
                    <span>=</span>
                    <Value value={probability} decimals={3} color="cyan" />
                </Step>
                <Step label="02 · Reno rate falls with 1 / √p">
                    <Fraction
                        top={<>√1.5 × 1,448 × 8</>}
                        bottom={
                            <>
                                <Value value={sample.srttMs / 1000} decimals={4} color="lavender" />{" "}
                                × √<Value value={probability} decimals={3} color="cyan" />
                            </>
                        }
                    />
                    <span>=</span>
                    <Value value={rate} unit="Mbps" />
                </Step>
                <p className="math-between">
                    The denominator uses {sample.srttMs.toFixed(2)} ms of measured SRTT, converted
                    to seconds. The result is converted from bits/s to Mbps.
                </p>
            </div>
            <div className="math-explanation">
                <h2>More loss, a smaller average window.</h2>
                <svg
                    className="math-loss-curve"
                    viewBox="0 0 400 205"
                    role="img"
                    aria-label="Model throughput decreases as configured loss increases"
                >
                    <path d="M35 20V160H370" fill="none" stroke="#3f3f46" />
                    <polyline points={points} fill="none" stroke="#c4f19b" strokeWidth="2.5" />
                    <motion.circle
                        initial={false}
                        animate={{
                            cx: 35 + ((probability - 0.001) / 0.019) * 330,
                            cy: 160 - (capped / 10) * 135,
                        }}
                        transition={
                            running
                                ? { type: "spring", stiffness: 90, damping: 22 }
                                : { duration: 0 }
                        }
                        r="5"
                        fill="#9be7ec"
                    />
                    <text x="35" y="183">
                        0.1%
                    </text>
                    <text x="365" y="183" textAnchor="end">
                        2% loss
                    </text>
                    <text x="35" y="12">
                        Model rate · Mbps
                    </text>
                </svg>
                <div className="math-answer">
                    <Metric
                        value={capped}
                        unit="Mbps"
                        label={`Run ${run} model, capped at 9.56 Mbps`}
                    />
                    <p>With RTT fixed, four times the loss gives half the uncapped rate.</p>
                </div>
            </div>
        </Layout>
    );
}
