import { createContext, useContext, useEffect, useMemo, useRef } from "react";
import { motion, useMotionValueEvent, useReducedMotion, useSpring } from "motion/react";
import { ScanSearch } from "lucide-react";
import results from "@/lib/results.json";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";

export const MotionRunning = createContext(true);

export function Heading({ title, aside }) {
    return (
        <div className="chapter-heading">
            <h1>{title}</h1>
            {aside}
        </div>
    );
}

export function NumberValue({ value, decimals = 0 }) {
    const node = useRef();
    const running = useContext(MotionRunning);
    const reduced = useReducedMotion();
    const spring = useSpring(value, { stiffness: 130, damping: 27 });
    const format = useMemo(
        () =>
            new Intl.NumberFormat("en-US", {
                minimumFractionDigits: decimals,
                maximumFractionDigits: decimals,
            }),
        [decimals],
    );

    useEffect(() => {
        if (reduced || !running) {
            spring.jump(value);
        } else {
            spring.set(value);
        }
    }, [reduced, running, spring, value]);

    useMotionValueEvent(spring, "change", (current) => {
        if (node.current) node.current.textContent = format.format(current);
    });

    return <span ref={node}>{format.format(spring.get())}</span>;
}

export function Metric({ value, unit, label, color = "lime", decimals = 2, compact = false }) {
    return (
        <div className={`metric ${compact ? "compact" : ""}`} data-accent={color}>
            <div className="metric-value">
                <NumberValue value={value} decimals={decimals} />
                <span className="metric-unit">{unit}</span>
            </div>
            <div className="metric-label">{label}</div>
        </div>
    );
}

export function Choices({ label, options, value, onChange }) {
    return (
        <fieldset className="control-group">
            <legend className="control-label">{label}</legend>
            <div className="choices">
                {options.map((option) => {
                    const item =
                        typeof option === "object"
                            ? option
                            : { value: option, label: String(option) };

                    return (
                        <Button
                            key={item.value}
                            variant="ghost"
                            className="choice-button"
                            aria-pressed={value === item.value}
                            onClick={() => onChange(item.value)}
                        >
                            {item.label}
                        </Button>
                    );
                })}
            </div>
        </fieldset>
    );
}

export function Legend({ items }) {
    return (
        <div className="legend">
            {items.map(({ color, label, dashed }) => (
                <span key={label}>
                    <i
                        style={{ backgroundColor: color }}
                        className={dashed ? "legend-dashed" : ""}
                    />
                    {label}
                </span>
            ))}
        </div>
    );
}

export function Capture({ type = "loss", children }) {
    const loss = type === "loss";
    const anatomy = type === "anatomy";
    const capture = results.captures[type];
    const retry = results.packets.at(-1);

    return (
        <Dialog>
            <DialogTrigger asChild>
                <Button variant="outline" className="capture-button">
                    <ScanSearch size={16} aria-hidden="true" />
                    {children || "View capture"}
                </Button>
            </DialogTrigger>
            <DialogContent className="capture-dialog">
                <DialogHeader>
                    <DialogTitle>
                        {loss
                            ? "Duplicate ACKs and fast retransmission"
                            : anatomy
                              ? "Inside a 1,514-byte frame"
                              : "The advertised receive window"}
                    </DialogTitle>
                    <DialogDescription>
                        {loss
                            ? `1% random loss, run ${capture.rep}. Frame ${retry.frame} resends sequence ${retry.sequence} after repeated ACKs for the same byte.`
                            : anatomy
                              ? `Frame ${capture.frame}: ${capture.tcpPayloadBytes.toLocaleString("en-US")} bytes of TCP payload and ${capture.allHeadersBytes} bytes of headers. The capture stores the first ${capture.capturedBytes} bytes of the ${capture.wireBytes.toLocaleString("en-US")}-byte frame.`
                              : `16 KiB socket buffer request, ${results.math.baseRttMs} ms configured RTT, run ${capture.rep}. Frame ${capture.frame} advertises a receive window of ${capture.advertisedBytes.toLocaleString("en-US")} bytes.`}
                    </DialogDescription>
                </DialogHeader>
                <img
                    src={
                        loss
                            ? "fast-retransmission.png"
                            : anatomy
                              ? "packet-anatomy.png"
                              : "receive-window.png"
                    }
                    width={capture.width}
                    height={capture.height}
                    alt={
                        loss
                            ? `Wireshark packet list with ${results.packets.length - 1} duplicate ACKs and frame ${retry.frame} marked TCP Fast Retransmission`
                            : anatomy
                              ? `Wireshark protocol details for frame ${capture.frame}, showing Ethernet, IPv4 and TCP headers`
                              : `Wireshark TCP details with calculated window size ${capture.advertisedBytes} highlighted`
                    }
                />
            </DialogContent>
        </Dialog>
    );
}

export function FlowDot({
    from,
    to,
    color,
    delay = 0,
    duration = 2,
    repeatDelay = 0,
    running = true,
}) {
    return (
        <motion.circle
            r="4"
            fill={color}
            initial={{ cx: from[0], cy: from[1], opacity: 0 }}
            animate={
                running
                    ? {
                          cx: [
                              from[0],
                              from[0] + (to[0] - from[0]) * 0.1,
                              from[0] + (to[0] - from[0]) * 0.9,
                              to[0],
                          ],
                          cy: [
                              from[1],
                              from[1] + (to[1] - from[1]) * 0.1,
                              from[1] + (to[1] - from[1]) * 0.9,
                              to[1],
                          ],
                          opacity: [0, 1, 1, 0],
                      }
                    : {
                          cx: (from[0] + to[0]) / 2,
                          cy: (from[1] + to[1]) / 2,
                          opacity: 0.5,
                      }
            }
            transition={
                running
                    ? {
                          duration,
                          delay,
                          repeatDelay,
                          repeat: Infinity,
                          ease: "linear",
                          times: [0, 0.1, 0.9, 1],
                      }
                    : { duration: 0 }
            }
        />
    );
}
