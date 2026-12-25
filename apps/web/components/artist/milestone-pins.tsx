import type { ArtistPalette } from "@repo/common";
import { DateUtils, NumberUtils } from "@repo/common";
import type { ChartGeometry } from "@/utils/chart-geometry";
import type { MilestonePin } from "@/utils/history-scale";

type MilestonePinsProps = {
    geometry: ChartGeometry;
    palette: ArtistPalette;
    pins: MilestonePin[];
};

const MilestonePins: React.FC<MilestonePinsProps> = (props) => {
    const { geometry, palette, pins } = props;
    const { background, foreground } = palette;

    return pins.map((pin) => {
        const { milestone, point } = pin;
        const pinX = geometry.toX(point);
        const pinY = geometry.toY(point.followers);

        return (
            <g key={milestone.followers}>
                <line
                    stroke={foreground}
                    x1={pinX}
                    x2={pinX}
                    y1={pinY - 8}
                    y2={pinY - 26}
                />
                <circle
                    cx={pinX}
                    cy={pinY}
                    fill={background}
                    r={4.5}
                    stroke={foreground}
                    strokeWidth={2.5}
                />
                <text
                    fontWeight={600}
                    textAnchor={getPinAnchor(pinX, geometry.width)}
                    x={pinX}
                    y={pinY - 32}>
                    {NumberUtils.formatCompact(milestone.followers)},{" "}
                    {DateUtils.formatShortMonth(milestone.after)}
                </text>
            </g>
        );
    });
};

/** Labels near an edge grow inwards instead of running off the chart. */
const getPinAnchor = (pinX: number, width: number) => {
    if (pinX > width - 90) {
        return "end";
    }

    return pinX < 50 ? "start" : "middle";
};

export { MilestonePins };
