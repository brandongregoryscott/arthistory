import { minBy, orderBy } from "lodash-es";
import type { HistoryPoint } from "../artist-history/index.js";
import type { ComparedArtist } from "./compared-artist.js";
import { getWeeklyPoints } from "../artist-history/index.js";
import { DAY_MS } from "../readings/index.js";

/** One artist's change over the dates every compared artist shares. */
type SharedGrowth = {
    artist: ComparedArtist;
    gained: number;
    percent: number;
};

type GrowthPeriod = {
    end: number;
    /** Fastest first. */
    growth: [SharedGrowth, SharedGrowth, ...SharedGrowth[]];
    start: number;
};

/** Growth over less than this says more about timing than about the artists. */
const MIN_SHARED_MS = 90 * DAY_MS;

/** Artists with a short history sit out, rather than shrinking the period for everyone. */
const getSharedGrowth = (
    artists: ComparedArtist[]
): GrowthPeriod | undefined => {
    const histories = artists.flatMap((artist) => {
        const points = getWeeklyPoints(artist.points);
        const [first] = points;
        const latest = points.at(-1);

        return first === undefined ||
            latest === undefined ||
            latest.time - first.time < MIN_SHARED_MS
            ? []
            : [{ artist, end: latest.time, points, start: first.time }];
    });
    const start = Math.max(...histories.map((history) => history.start));
    const end = Math.min(...histories.map((history) => history.end));

    if (histories.length < 2 || end - start < MIN_SHARED_MS) {
        return undefined;
    }

    const growth = histories.flatMap((history) => {
        const { artist, points } = history;
        const from = getNearest(points, start);
        const to = getNearest(points, end);

        // Growth from nothing has no percentage.
        if (from === undefined || to === undefined || from.followers === 0) {
            return [];
        }

        const gained = to.followers - from.followers;

        return [{ artist, gained, percent: (gained / from.followers) * 100 }];
    });
    const [fastest, next, ...others] = orderBy(growth, "percent", "desc");

    if (fastest === undefined || next === undefined) {
        return undefined;
    }

    return { end, growth: [fastest, next, ...others], start };
};

const getNearest = (
    points: HistoryPoint[],
    time: number
): HistoryPoint | undefined => {
    return minBy(points, (point) => Math.abs(point.time - time));
};

export { getSharedGrowth };
export type { GrowthPeriod, SharedGrowth };
