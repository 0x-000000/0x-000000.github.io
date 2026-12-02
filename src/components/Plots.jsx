import {
    CartesianGrid,
    ErrorBar,
    Line,
    LineChart,
    ReferenceLine,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import { Legend } from "./shared";

function PlotTooltip({ active, payload, label, xLabel }) {
    if (!active || !payload?.length) return null;

    return (
        <div className="plot-tooltip">
            <strong>
                {xLabel}: {label}
            </strong>
            {payload
                .filter((item) => item.value != null)
                .map((item) => (
                    <div key={item.dataKey}>
                        <i style={{ backgroundColor: item.color }} />
                        <span>{item.name}</span>
                        <b>{Number(item.value).toFixed(2)}</b>
                    </div>
                ))}
        </div>
    );
}

export default function Plot({
    data,
    xKey,
    series,
    max = 10,
    rightMax,
    xLabel,
    yLabel = "Mbps",
    rightLabel,
    selected,
    running = true,
    className = "",
}) {
    return (
        <div className={`plot ${className}`}>
            <div className="plot-axis-labels">
                <span>{yLabel}</span>
                {rightLabel && <span>{rightLabel}</span>}
            </div>
            <div className="plot-canvas">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <LineChart
                        data={data}
                        margin={{ top: 14, right: rightMax ? 0 : 20, bottom: 0, left: -20 }}
                        accessibilityLayer
                    >
                        <CartesianGrid stroke="#27272a" vertical={false} />
                        <XAxis
                            type="number"
                            domain={["dataMin", "dataMax"]}
                            ticks={data.map((row) => row[xKey])}
                            minTickGap={12}
                            dataKey={xKey}
                            tickLine={false}
                            axisLine={false}
                            tick={{ fill: "#a1a1aa", fontSize: 12 }}
                            tickMargin={14}
                        />
                        <YAxis
                            yAxisId="left"
                            domain={[0, max]}
                            allowDataOverflow
                            tickFormatter={(value) => Number(value.toFixed(2))}
                            tickLine={false}
                            axisLine={false}
                            tick={{ fill: "#a1a1aa", fontSize: 12 }}
                            tickMargin={8}
                            tickCount={5}
                        />
                        {rightMax && (
                            <YAxis
                                yAxisId="right"
                                orientation="right"
                                domain={[0, rightMax]}
                                allowDataOverflow
                                tickFormatter={(value) => Number(value.toFixed(2))}
                                tickLine={false}
                                axisLine={false}
                                tick={{ fill: "#a1a1aa", fontSize: 12 }}
                                tickMargin={8}
                                tickCount={5}
                            />
                        )}
                        {selected != null && (
                            <ReferenceLine
                                yAxisId="left"
                                x={selected}
                                stroke="#52525b"
                                strokeDasharray="3 5"
                            />
                        )}
                        <Tooltip content={<PlotTooltip xLabel={xLabel} />} cursor={false} />
                        {series.map((s) => (
                            <Line
                                key={s.key}
                                yAxisId={s.axis || "left"}
                                type="linear"
                                dataKey={s.key}
                                name={s.label}
                                stroke={s.color}
                                strokeWidth={2.5}
                                strokeDasharray={s.dashed ? "6 6" : undefined}
                                dot={{ r: 4, strokeWidth: 2, fill: "#09090b" }}
                                activeDot={{ r: 6, strokeWidth: 4, stroke: "#18181b" }}
                                isAnimationActive={running}
                                animationDuration={700}
                            >
                                {s.error && (
                                    <ErrorBar
                                        dataKey={s.error}
                                        width={4}
                                        stroke={s.color}
                                        strokeWidth={1}
                                    />
                                )}
                            </Line>
                        ))}
                    </LineChart>
                </ResponsiveContainer>
            </div>
            <div className="plot-x-label">{xLabel}</div>
            <Legend
                items={series.map((s) => ({
                    color: s.color,
                    label: s.label,
                    dashed: s.dashed,
                }))}
            />
        </div>
    );
}
