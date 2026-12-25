import type { HistoryPoint } from "@repo/common";
import { maxBy } from "lodash-es";
import type { HistoryScale } from "./history-scale";
import { createHistoryScale } from "./history-scale";

type ChartGeometryOptions = {
    /** Leaves room above the line for milestone labels. */
    hasPins: boolean;
    points: HistoryPoint[];
    width: number;
};

const SMALL_WIDTH = 600;

/** In pixels. */
const CHART_HEIGHT = { base: 290, md: 420 };

/** For holding the chart's place before it can be drawn. */
const CHART_HEIGHT_PX = {
    base: `${CHART_HEIGHT.base}px`,
    md: `${CHART_HEIGHT.md}px`,
};

/** Where everything on the history chart goes, in pixels. */
class ChartGeometry {
    readonly bottom: number;

    readonly height: number;

    readonly isSmall: boolean;

    readonly left: number;

    /** The follower count at the top of the chart. */
    readonly max: number;

    readonly right: number;

    readonly scale: HistoryScale;

    readonly top: number;

    readonly width: number;

    constructor(options: ChartGeometryOptions) {
        const { hasPins, points, width } = options;
        const highest = maxBy(points, "followers")?.followers ?? 0;

        this.isSmall = width < SMALL_WIDTH;
        this.height = this.isSmall ? CHART_HEIGHT.base : CHART_HEIGHT.md;
        this.width = width;
        this.left = this.isSmall ? 46 : 54;
        this.right = width - 14;
        this.top = hasPins ? 46 : 16;
        this.bottom = this.height - 30;
        this.max = Math.max(1, highest) * 1.06;
        this.scale = createHistoryScale({
            left: this.left,
            right: this.right,
            times: points.map((point) => point.time),
        });
    }

    /** The coordinates of an SVG path, without the command that starts it. */
    toLine(points: HistoryPoint[]): string {
        return points
            .map(
                (point) =>
                    `${this.toX(point).toFixed(1)},${this.toY(point.followers).toFixed(1)}`
            )
            .join("L");
    }

    toX(point: HistoryPoint): number {
        return this.scale.toX(point.time);
    }

    toY(followers: number): number {
        return this.bottom - (followers / this.max) * (this.bottom - this.top);
    }
}

export { CHART_HEIGHT_PX, ChartGeometry };
