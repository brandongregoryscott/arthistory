import type { HistoryPoint } from "../artist-history/index.js";
import { WEEKLY_START } from "../readings/index.js";

/** Both run from 0 to 1. `x` is time and `y` is followers, relative to the curve's scale. */
type CurvePoint = {
    x: number;
    y: number;
};

/** What the edges of the drawing stand for. Curves on the same scale can be compared. */
type CurveScale = {
    end: number;
    highest: number;
    start: number;
};

const MAX_POINTS = 40;

/** The outline of an artist's growth, small enough to send with every cover. */
const getCurve = (points: HistoryPoint[], scale?: CurveScale): CurvePoint[] => {
    const recorded = getWeeklyPoints(points);
    const { end, highest, start } = scale ?? getCurveScale([points]);

    if (recorded.length < 2 || start === end) {
        return [];
    }

    const step = Math.max(1, (recorded.length - 1) / (MAX_POINTS - 1));

    return recorded
        .filter(
            (_, index) =>
                index === recorded.length - 1 ||
                Math.floor(index / step) !== Math.floor((index - 1) / step)
        )
        .map((point) => ({
            x: round((point.time - start) / (end - start)),
            y: round(point.followers / highest),
        }));
};

/** The smallest scale that fits every history. */
const getCurveScale = (histories: HistoryPoint[][]): CurveScale => {
    const recorded = histories.flatMap(getWeeklyPoints);
    const times = recorded.map((point) => point.time);

    return {
        end: Math.max(...times),
        highest: Math.max(1, ...recorded.map((point) => point.followers)),
        start: Math.min(...times),
    };
};

const getWeeklyPoints = (points: HistoryPoint[]): HistoryPoint[] =>
    points.filter((point) => point.time >= WEEKLY_START);

const round = (value: number) => Math.round(value * 1000) / 1000;

export { getCurve, getCurveScale, getWeeklyPoints };
export type { CurvePoint, CurveScale };
