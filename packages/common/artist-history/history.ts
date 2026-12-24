import type { ArtistSnapshot } from "../api/types/index.js";

/** One usable follower reading. `time` is when it was captured, in epoch milliseconds. */
type HistoryPoint = {
    followers: number;
    monthlyListeners: null | number;
    popularity: null | number;
    time: number;
};

type WeeklyGain = {
    gain: number;
    time: number;
};

const DAY_MS = 24 * 60 * 60 * 1000;

const WEEK_MS = 7 * DAY_MS;

/** Captures further apart than this can't support a claim about "a week" or an exact month. */
const MAX_STEP_MS = 21 * DAY_MS;

/** Captures closer together than this are too noisy to scale up to a week. */
const MIN_STEP_MS = 4 * DAY_MS;

/** Expects weekly snapshots: monthly ones are too far apart for weekly gains. */
const toHistoryPoints = (snapshots: ArtistSnapshot[]): HistoryPoint[] =>
    snapshots
        .flatMap((snapshot) => {
            const {
                capturedAt,
                followers,
                monthlyListeners = null,
                popularity,
                timestamp,
            } = snapshot;

            return followers === null
                ? []
                : [
                      {
                          followers,
                          monthlyListeners,
                          popularity,
                          time: Date.parse(capturedAt ?? timestamp),
                      },
                  ];
        })
        .sort((a, b) => a.time - b.time);

/** Followers gained per week, skipping gaps and captures taken too close together. */
const getWeeklyGains = (points: HistoryPoint[]): WeeklyGain[] => {
    const gains: WeeklyGain[] = [];
    let [previous] = points;

    for (const point of points.slice(1)) {
        if (previous === undefined) {
            break;
        }

        const step = point.time - previous.time;

        if (step < MIN_STEP_MS) {
            continue;
        }

        if (step <= MAX_STEP_MS) {
            gains.push({
                gain: ((point.followers - previous.followers) / step) * WEEK_MS,
                time: point.time,
            });
        }

        previous = point;
    }

    return gains;
};

/**
 * The gain ending at the newest capture. Undefined right after a gap, so a resumed artist
 * doesn't have months of growth reported as one week.
 */
const getLatestWeeklyGain = (points: HistoryPoint[]): number | undefined => {
    const latest = getWeeklyGains(points).at(-1);
    const end = points.at(-1);

    return latest !== undefined &&
        end !== undefined &&
        end.time - latest.time < MIN_STEP_MS
        ? latest.gain
        : undefined;
};

export {
    DAY_MS,
    getLatestWeeklyGain,
    getWeeklyGains,
    MAX_STEP_MS,
    toHistoryPoints,
    WEEK_MS,
};
export type { HistoryPoint, WeeklyGain };
