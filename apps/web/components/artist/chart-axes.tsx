import { NumberUtils } from "@repo/common";
import type { ChartGeometry } from "@/utils/chart-geometry";
import { ChartTicks } from "@/utils/chart-ticks";

type ChartAxesProps = {
    color: string;
    geometry: ChartGeometry;
};

const ChartAxes: React.FC<ChartAxesProps> = (props) => {
    const { color, geometry } = props;
    const { height, isSmall, left, max, right, scale, width } = geometry;

    return (
        <>
            {ChartTicks.getFollowers({ count: isSmall ? 3 : 4, max }).map(
                (followers) => {
                    const tickY = geometry.toY(followers);

                    return (
                        <g key={followers}>
                            <line
                                stroke={color}
                                strokeOpacity={0.18}
                                x1={left}
                                x2={right}
                                y1={tickY}
                                y2={tickY}
                            />
                            <text
                                dy="4"
                                textAnchor="end"
                                x={left - 8}
                                y={tickY}>
                                {NumberUtils.formatCompact(followers)}
                            </text>
                        </g>
                    );
                }
            )}
            {ChartTicks.getTimes({
                maxX: width - 62,
                minDistance: isSmall ? 58 : 70,
                scale,
                shortYear: isSmall,
            }).map((tick) => (
                <text key={tick.x} x={tick.x} y={height - 8}>
                    {tick.label}
                </text>
            ))}
        </>
    );
};

export { ChartAxes };
