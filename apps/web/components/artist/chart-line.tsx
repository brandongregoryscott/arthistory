import type { HistoryPoint } from "@repo/common";
import type { ChartGeometry } from "@/utils/chart-geometry";

type ChartLineProps = {
    /** The straight lines across each unrecorded stretch. */
    bridges: HistoryPoint[][];
    color: string;
    geometry: ChartGeometry;
    /** Each recorded stretch, in the same order as the scale's spans. */
    parts: HistoryPoint[][];
};

const LINE_WIDTH = 3.5;

/** The follower line and the shading under it. */
const ChartLine: React.FC<ChartLineProps> = (props) => {
    const { bridges, color, geometry, parts } = props;
    const { bottom, scale } = geometry;

    return (
        <>
            {scale.spans.map((span, index) => (
                <path
                    d={`M${span.from},${bottom}L${geometry.toLine(parts[index] ?? [])}L${scale.toX(span.end)},${bottom}Z`}
                    fillOpacity={0.24}
                    key={span.start}
                />
            ))}
            <g
                fill="none"
                stroke={color}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={LINE_WIDTH}>
                {bridges.map((bridge) => (
                    <path
                        d={`M${geometry.toLine(bridge)}`}
                        key={bridge[0]?.time}
                        strokeDasharray="2 6"
                        strokeOpacity={0.55}
                    />
                ))}
                {parts.map((part) => (
                    <path
                        // A lone capture still needs a visible dot.
                        d={`M${geometry.toLine(part.length === 1 ? [...part, ...part] : part)}`}
                        key={part[0]?.time}
                    />
                ))}
            </g>
        </>
    );
};

export { ChartLine };
