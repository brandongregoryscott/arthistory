import { sortBy } from "lodash-es";
import type { ArtistSnapshot } from "../api/types/index.js";
import type { Reading } from "../readings/index.js";
import {
    getLatestWeeklyChange,
    getWeeklyChanges,
    WEEKLY_START,
} from "../readings/index.js";

/** One usable follower reading. `time` is when it was captured, in epoch milliseconds. */
type HistoryPoint = {
    followers: number;
    monthlyListeners: null | number;
    popularity: null | number;
    time: number;
};

/** Expects weekly snapshots: monthly ones are too far apart for weekly gains. */
const toHistoryPoints = (snapshots: ArtistSnapshot[]): HistoryPoint[] =>
    sortBy(
        snapshots.flatMap((snapshot) => {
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
        }),
        "time"
    );

const getWeeklyPoints = (points: HistoryPoint[]): HistoryPoint[] =>
    points.filter((point) => point.time >= WEEKLY_START);

/** Followers gained per week. */
const getWeeklyGains = (points: HistoryPoint[]): Reading[] =>
    getWeeklyChanges(toFollowerReadings(points));

/** Followers gained in the week ending at the newest capture. */
const getLatestWeeklyGain = (points: HistoryPoint[]): number | undefined =>
    getLatestWeeklyChange(toFollowerReadings(points));

const toFollowerReadings = (points: HistoryPoint[]): Reading[] =>
    points.map((point) => ({ time: point.time, value: point.followers }));

export {
    getLatestWeeklyGain,
    getWeeklyGains,
    getWeeklyPoints,
    toHistoryPoints,
};
export type { HistoryPoint };
