import type { ArtistSnapshot } from "../api/types/index.js";
import type { Reading } from "../readings/index.js";
import { getLatestWeeklyChange, getWeeklyChanges } from "../readings/index.js";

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

/** Followers gained per week. */
const getWeeklyGains = (points: HistoryPoint[]): WeeklyGain[] =>
    getWeeklyChanges(toFollowerReadings(points)).map((change) => ({
        gain: change.value,
        time: change.time,
    }));

/** Followers gained in the week ending at the newest capture. */
const getLatestWeeklyGain = (points: HistoryPoint[]): number | undefined =>
    getLatestWeeklyChange(toFollowerReadings(points));

const toFollowerReadings = (points: HistoryPoint[]): Reading[] =>
    points.map((point) => ({ time: point.time, value: point.followers }));

export { getLatestWeeklyGain, getWeeklyGains, toHistoryPoints };
export type { HistoryPoint, WeeklyGain };
