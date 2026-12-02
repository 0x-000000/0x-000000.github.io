import { palette } from "@/lib/chapters";

export default function SwitchNode({ x, y, label, labelPosition = "below", direction }) {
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
                y={labelPosition === "side" ? y + 5 : labelPosition === "above" ? y - 35 : y + 51}
                textAnchor={labelPosition === "side" ? "end" : "middle"}
                fill="#f4f4f5"
                className="topology-switch-name"
            >
                {label}
            </text>
        </g>
    );
}
