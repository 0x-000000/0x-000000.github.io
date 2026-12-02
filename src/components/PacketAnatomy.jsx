import { motion } from "motion/react";
import { Capture, Heading } from "./shared";
import "./packet-anatomy.css";

function Layer({ name, bytes, color, running, delay = 0, children }) {
    return (
        <motion.div
            className="anatomy-layer"
            data-accent={color}
            initial={running ? { opacity: 0, x: -10 } : false}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: running ? 0.4 : 0, delay: running ? delay : 0 }}
        >
            <span className="anatomy-layer-name">{name}</span>
            <strong>
                {bytes.toLocaleString("en-US")}
                <small>B</small>
            </strong>
            <p>{children}</p>
        </motion.div>
    );
}

export default function PacketAnatomy({ running }) {
    return (
        <article className="chapter anatomy-chapter">
            <Heading
                title="Packet anatomy"
                aside={<Capture type="anatomy">Inspect frame</Capture>}
            />

            <div className="anatomy-content">
                <figure className="anatomy-packet">
                    <figcaption className="anatomy-frame-caption">
                        <span>Ethernet frame</span>
                        <strong>
                            1,500 + 14 = <span>1,514 B</span>
                        </strong>
                    </figcaption>
                    <div className="anatomy-frame-body">
                        <Layer name="Ethernet" bytes={14} running={running}>
                            6 B destination MAC
                            <br />6 B source MAC
                            <br />2 B EtherType
                        </Layer>

                        <div className="anatomy-ip">
                            <div className="anatomy-group-caption">
                                <span>IPv4 packet</span>
                                <strong>1,500 B MTU</strong>
                            </div>
                            <div className="anatomy-ip-body">
                                <Layer
                                    name="IPv4 header"
                                    bytes={20}
                                    color="lavender"
                                    running={running}
                                    delay={0.08}
                                >
                                    Source and destination IP, plus control fields
                                </Layer>

                                <div className="anatomy-tcp">
                                    <div className="anatomy-group-caption">
                                        <span>TCP segment</span>
                                    </div>
                                    <div className="anatomy-tcp-body">
                                        <Layer
                                            name="TCP header"
                                            bytes={32}
                                            color="cyan"
                                            running={running}
                                            delay={0.16}
                                        >
                                            20 B base + 12 B options
                                            <small>10 B timestamp + 2 B padding</small>
                                        </Layer>
                                        <Layer
                                            name="TCP payload"
                                            bytes={1448}
                                            color="lime"
                                            running={running}
                                            delay={0.24}
                                        >
                                            Generated data
                                        </Layer>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </figure>

                <div className="anatomy-calculations">
                    <div>
                        <h2>Payload left inside the MTU</h2>
                        <div className="anatomy-equation">
                            <span>1,500</span>
                            <span>−</span>
                            <span data-accent="lavender">20</span>
                            <span>−</span>
                            <span data-accent="cyan">32</span>
                            <span>=</span>
                            <strong data-accent="lime">
                                1,448 <small>B</small>
                            </strong>
                        </div>
                    </div>
                    <div>
                        <h2>Payload rate on the 10 Mbps link</h2>
                        <div className="anatomy-equation">
                            <span>
                                10 <small>Mbps</small>
                            </span>
                            <span>×</span>
                            <span className="anatomy-fraction">
                                <span data-accent="lime">1,448</span>
                                <span>1,514</span>
                            </span>
                            <span>≈</span>
                            <strong data-accent="lime">
                                {((10 * 1448) / 1514).toFixed(2)} <small>Mbps</small>
                            </strong>
                        </div>
                    </div>
                </div>

                <div className="anatomy-notes">
                    <p>
                        14 + 20 + 32 = <strong>66 B of headers</strong>. The 1,500 B MTU includes IP
                        and TCP headers; Ethernet's 14 B sits outside it.
                    </p>
                    <p>
                        Header widths enlarged. The frame model excludes FCS, preamble and
                        inter-frame gap.
                    </p>
                </div>
            </div>
        </article>
    );
}
