import type { HistoryPoint } from "../artist-history/index.js";

/** Both run from 0 to 1. `x` is time and `y` is followers, relative to the artist's highest count. */
type CurvePoint = {
    x: number;
    y: number;
};

/** Weekly collection began here. Earlier readings are too sparse to draw a shape from. */
const CURVE_START = Date.UTC(2024, 3, 1);

const MAX_POINTS = 40;

/** The outline of an artist's growth, small enough to send with every cover. */
const getCurve = (points: HistoryPoint[]): CurvePoint[] => {
    const recorded = points.filter((point) => point.time >= CURVE_START);
    const [first] = recorded;
    const latest = recorded.at(-1);

    if (
        first === undefined ||
        latest === undefined ||
        first.time === latest.time
    ) {
        return [];
    }

    const highest = Math.max(1, ...recorded.map((point) => point.followers));
    const step = Math.max(1, (recorded.length - 1) / (MAX_POINTS - 1));

    return recorded
        .filter(
            (_, index) =>
                index === recorded.length - 1 ||
                Math.floor(index / step) !== Math.floor((index - 1) / step)
        )
        .map((point) => ({
            x: round((point.time - first.time) / (latest.time - first.time)),
            y: round(point.followers / highest),
        }));
};

const round = (value: number) => Math.round(value * 1000) / 1000;

export { getCurve };
export type { CurvePoint };
