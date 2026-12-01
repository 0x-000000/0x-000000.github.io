import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { palette } from "@/lib/chapters";
import { FlowDot } from "./shared";
import { TopologyTraffic } from "./Traffic";

function HostNode({
  x,
  y,
  label,
  color,
  right = false,
  labelPosition = "side",
  server = false,
}) {
  return (
    <g>
      {server ? (
        <g>
          <rect
            x={x - 25}
            y={y - 26}
            width="50"
            height="53"
            rx="4"
            fill="#18181b"
            stroke={color}
            strokeWidth="1.5"
          />
          {[-15, 0, 15].map((offset) => (
            <g key={offset}>
              <rect
                x={x - 19}
                y={y + offset - 5}
                width="38"
                height="10"
                rx="2"
                fill="#27272a"
                stroke="#52525b"
              />
              <path
                d={`M${x - 13} ${y + offset}H${x + 6}`}
                stroke="#71717a"
                strokeWidth="1.5"
              />
              <circle cx={x + 13} cy={y + offset} r="1.4" fill={color} />
            </g>
          ))}
        </g>
      ) : (
        <g>
          <rect
            x={x - 30}
            y={y - 22}
            width="60"
            height="40"
            rx="5"
            fill="#18181b"
            stroke={color}
            strokeWidth="1.5"
          />
          <path
            d={`M${x - 23} ${y + 10}H${x + 23}M${x} ${y + 18}V${y + 27}M${x - 13} ${y + 27}H${x + 13}`}
            fill="none"
            stroke={color}
            strokeWidth="1.5"
          />
        </g>
      )}
      <text
        x={labelPosition === "side" ? (right ? x + 52 : x - 52) : x}
        y={
          labelPosition === "above"
            ? y - 36
            : labelPosition === "below"
              ? y + 52
              : y + 5
        }
        textAnchor="middle"
        fill={color}
        className="topology-host-name"
      >
        {label}
      </text>
    </g>
  );
}

function SwitchNode({ x, y, label, labelPosition = "below", direction }) {
  return (
    <g>
      <rect
        x={x - 40}
        y={y - 24}
        width="80"
        height="48"
        rx="6"
        fill="#27272a"
        stroke="#a1a1aa"
        strokeWidth="1.5"
      />
      <path
        d={`M${x - 22} ${y - 12}H${x + 22}L${x + 16} ${y - 18}M${x + 22} ${y - 12}L${x + 16} ${y - 6}M${x + 22} ${y + 1}H${x - 22}L${x - 16} ${y - 5}M${x - 22} ${y + 1}L${x - 16} ${y + 7}`}
        fill="none"
        stroke="#d4d4d8"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {[-28, -14, 0, 14, 28].map((offset, port) => (
        <g key={offset}>
          <rect
            x={x + offset - 4}
            y={y + 13}
            width="8"
            height="6"
            rx="1"
            fill="#09090b"
          />
          {[0, 1].map((speed) => (
            <circle
              key={speed}
              cx={x + offset - 3 + speed * 6}
              cy={y + 11}
              r="1.2"
              fill={speed ? (port === 4 ? "#203027" : "#f5b971") : palette.lime}
              data-port-led={
                direction === undefined
                  ? undefined
                  : `${direction} ${port} ${speed}`
              }
            />
          ))}
        </g>
      ))}
      <text
        x={labelPosition === "side" ? x - 52 : x}
        y={
          labelPosition === "side"
            ? y + 5
            : labelPosition === "above"
              ? y - 35
              : y + 51
        }
        textAnchor={labelPosition === "side" ? "end" : "middle"}
        fill="#f4f4f5"
        className="topology-switch-name"
      >
        {label}
      </text>
    </g>
  );
}

function NarrowTopology({ running, status }) {
  return (
    <svg
      className="topology-svg"
      viewBox="0 0 400 850"
      role="img"
      aria-label="Hosts and switches"
    >
      <text
        x="200"
        y="24"
        textAnchor="middle"
        fill={palette.lime}
        className="topology-access-speed"
      >
        100 Mbps each
      </text>
      <text x="200" y="50" textAnchor="middle" className="topology-delay">
        1 ms
      </text>
      {[40, 145, 250, 355].map((x, i) => (
        <g key={x}>
          <path
            d={`M${x} 135L200 266M200 539L${x} 678`}
            stroke="#62626c"
            strokeWidth="1.5"
            fill="none"
          />
          <HostNode
            x={x}
            y={108}
            label={`h${i + 1}`}
            color={palette.lime}
            labelPosition="above"
          />
          <HostNode
            x={x}
            y={700}
            label={`h${i + 5}`}
            color={palette.cyan}
            labelPosition="below"
            server
          />
        </g>
      ))}
      <path
        d="M200 314V491"
        fill="none"
        stroke={palette.lavender}
        strokeWidth="7"
      />
      <TopologyTraffic running={running} narrow status={status} />
      <SwitchNode
        x={200}
        y={290}
        label="s1"
        labelPosition="side"
        direction={0}
      />
      <SwitchNode
        x={200}
        y={515}
        label="s2"
        labelPosition="side"
        direction={1}
      />
      <text
        x="236"
        y="397"
        fill={palette.lavender}
        className="topology-access-speed"
      >
        10 Mbps
      </text>
      <text x="236" y="425" className="topology-delay">
        100 packets
      </text>
      <text
        x="200"
        y="803"
        textAnchor="middle"
        fill={palette.cyan}
        className="topology-access-speed"
      >
        100 Mbps each
      </text>
      <text x="200" y="830" textAnchor="middle" className="topology-delay">
        21 ms
      </text>
    </svg>
  );
}

export function Topology({ running = true, status }) {
  const [narrow, setNarrow] = useState(
    () => window.matchMedia("(max-width: 600px)").matches,
  );

  useEffect(() => {
    const media = window.matchMedia("(max-width: 600px)");
    const change = () => setNarrow(media.matches);
    media.addEventListener("change", change);

    return () => media.removeEventListener("change", change);
  }, []);

  if (narrow) return <NarrowTopology running={running} status={status} />;

  return (
    <svg
      className="topology-svg"
      viewBox="0 0 1000 410"
      role="img"
      aria-label="Hosts and switches"
    >
      <text
        x="220"
        y="30"
        textAnchor="middle"
        fill={palette.lime}
        className="topology-access-speed"
      >
        100 Mbps each
      </text>
      <text x="220" y="55" textAnchor="middle" className="topology-delay">
        1 ms
      </text>
      <text
        x="780"
        y="30"
        textAnchor="middle"
        fill={palette.cyan}
        className="topology-access-speed"
      >
        100 Mbps each
      </text>
      <text x="780" y="55" textAnchor="middle" className="topology-delay">
        21 ms
      </text>
      {[90, 165, 240, 315].map((y, i) => (
        <g key={y}>
          <path
            d={`M120 ${y}L325 200M675 200L885 ${y}`}
            fill="none"
            stroke="#62626c"
            strokeWidth="1.5"
          />
          <HostNode x={90} y={y} label={`h${i + 1}`} color={palette.lime} />
          <HostNode
            x={910}
            y={y}
            label={`h${i + 5}`}
            color={palette.cyan}
            right
            server
          />
        </g>
      ))}
      <path
        d="M405 200H595"
        fill="none"
        stroke={palette.lavender}
        strokeWidth="7"
      />
      <TopologyTraffic running={running} narrow={false} status={status} />
      <SwitchNode x={365} y={200} label="s1" direction={0} />
      <SwitchNode x={635} y={200} label="s2" direction={1} />
      <text
        x="500"
        y="151"
        textAnchor="middle"
        fill={palette.lavender}
        className="topology-bottleneck-speed"
      >
        10 Mbps
      </text>
      <text x="500" y="284" textAnchor="middle" className="topology-delay">
        100-packet queue
      </text>
      <text x="90" y="387" textAnchor="middle" className="topology-delay">
        Senders
      </text>
      <text x="910" y="387" textAnchor="middle" className="topology-delay">
        Receivers
      </text>
    </svg>
  );
}

export function QueueDiagram({ packets, running }) {
  const filled = Math.min(25, Math.round(packets / 16) + 3);

  return (
    <div className="queue-diagram">
      <div className="queue-entry">
        <span>Sender</span>
        <div className="packet-approach">
          <i className={running ? "moving" : ""} />
          <i className={running ? "moving" : ""} />
          <i className={running ? "moving" : ""} />
        </div>
      </div>
      <figure
        className="queue-blocks"
        aria-label={`${packets}-packet queue capacity`}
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
        <path
          d="M25 40 H575 M575 95 H25"
          stroke="#3f3f46"
          strokeWidth="1.5"
          fill="none"
        />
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
      <path
        d="M100 150 V70 H600 V150"
        stroke={palette.lime}
        fill="none"
        strokeWidth="2"
      />
      <path
        d="M100 193 V255 H350 V193"
        stroke="#a1a1aa"
        fill="none"
        strokeWidth="2"
      />
      <path
        d="M350 150 V110 H600 V150"
        stroke={palette.cyan}
        fill="none"
        strokeWidth="2"
      />
      <path
        d="M350 193 V255 H600 V193"
        stroke={palette.lavender}
        fill="none"
        strokeWidth="2"
      />
      {[100, 350, 600].map((x, i) => (
        <SwitchNode
          key={x}
          x={x}
          y={170}
          label={`s${i + 1}`}
          labelPosition="above"
        />
      ))}
      <text
        x="350"
        y="45"
        textAnchor="middle"
        fill={palette.lime}
        className="host-label"
      >
        A: both links
      </text>
      <text
        x="225"
        y="305"
        textAnchor="middle"
        fill="#a1a1aa"
        className="diagram-label"
      >
        D: first link
      </text>
      <text
        x="475"
        y="99"
        textAnchor="middle"
        fill={palette.cyan}
        className="diagram-label"
      >
        B
      </text>
      <text
        x="475"
        y="291"
        textAnchor="middle"
        fill={palette.lavender}
        className="diagram-label"
      >
        C
      </text>
      <text x="225" y="206" textAnchor="middle" className="diagram-label">
        {first} Mbps
      </text>
      <text x="475" y="206" textAnchor="middle" className="diagram-label">
        10 Mbps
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
