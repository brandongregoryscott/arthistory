import type { HistoryPoint } from "@repo/common";
import { sumBy } from "lodash-es";
import type { Seam } from "@/utils/history-scale";
import { formatSeam, LONG_SEAM_DAYS } from "@/utils/history-scale";

type ChartSeamsProps = {
    bottom: number;
    /** One per seam, in the same order. */
    bridges: HistoryPoint[][];
    isSmall: boolean;
    seams: Seam[];
    top: number;
    toY: (followers: number) => number;
};

const ChartSeams: React.FC<ChartSeamsProps> = (props) => {
    const { bottom, bridges, isSmall, seams, top, toY } = props;

    return seams.map((seam, index) => {
        const ends = bridges[index] ?? [];
        const middle = sumBy(ends, (point) => toY(point.followers)) / 2;
        // Keep the label in whichever half the dotted line isn't crossing.
        const position = middle > (top + bottom) / 2 ? 0.3 : 0.72;
        const labelX = (seam.from + seam.to) / 2 + 4;
        const labelY = top + (bottom - top) * position;

        return (
            <g key={seam.from}>
                <rect
                    fill="#000000"
                    fillOpacity={0.12}
                    height={bottom - top}
                    width={seam.to - seam.from}
                    x={seam.from}
                    y={top}
                />
                {seam.days > LONG_SEAM_DAYS && !isSmall && (
                    <text
                        textAnchor="middle"
                        transform={`translate(${labelX},${labelY}) rotate(-90)`}>
                        {formatSeam(seam.days)}
                    </text>
                )}
            </g>
        );
    });
};

export { ChartSeams };
