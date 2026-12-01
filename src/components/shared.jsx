import { createContext, useContext, useEffect, useMemo, useRef } from "react";
import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useSpring,
} from "motion/react";
import { ScanSearch } from "lucide-react";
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

export function Heading({ title, children, aside }) {
  return (
    <div className="chapter-heading">
      <div>
        <h1>{title}</h1>
        {children && <p>{children}</p>}
      </div>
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

export function Metric({
  value,
  unit,
  label,
  color = "lime",
  decimals = 2,
  compact = false,
}) {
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

export function Evidence({ type = "loss", children }) {
  const loss = type === "loss";

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" className="evidence-button">
          <ScanSearch size={16} aria-hidden="true" />
          {children || "Open in Wireshark view"}
        </Button>
      </DialogTrigger>
      <DialogContent className="evidence-dialog">
        <DialogHeader>
          <DialogTitle>
            {loss
              ? "Duplicate ACKs and fast retransmission"
              : "The advertised receive window"}
          </DialogTitle>
          <DialogDescription>
            {loss
              ? "1% random loss, run 1. Frame 143 resends sequence 47822 after repeated ACKs for the same byte."
              : "16 KiB socket setting, 44 ms base RTT, run 1. Frame 3400 advertises a receive window of 18,824 bytes."}
          </DialogDescription>
        </DialogHeader>
        <img
          src={
            loss
              ? "evidence/fast-retransmission.png"
              : "evidence/receive-window.png"
          }
          width={loss ? 1918 : 936}
          height={loss ? 366 : 378}
          alt={
            loss
              ? "Wireshark packet list with frames 128 to 142 marked duplicate ACK and frame 143 marked TCP Fast Retransmission"
              : "Wireshark TCP details with calculated window size 18824 highlighted"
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
