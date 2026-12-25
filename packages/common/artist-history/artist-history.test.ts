import { describe, expect, it } from "vitest";
import type { ArtistSnapshot } from "../api/types/index.js";
import type { HistoryPoint } from "./history-point.js";
import { DAY_MS, WEEK_MS } from "../readings/index.js";
import { getMilestones } from "./get-milestones.js";
import { getStories } from "./get-stories.js";
import {
    getLatestWeeklyGain,
    getWeeklyGains,
    toHistoryPoints,
} from "./history-point.js";

const START = Date.UTC(2025, 0, 6);

const point = (time: number, followers: number): HistoryPoint => ({
    followers,
    monthlyListeners: null,
    popularity: null,
    time,
});

/** Weekly points beginning at `start`, one per follower count. */
const weekly = (followers: number[], start = START) =>
    followers.map((value, index) => point(start + index * WEEK_MS, value));

/** `count` weeks of steady growth. */
const steady = (count: number, from: number, gain: number) =>
    Array.from({ length: count }, (_item, index) => from + index * gain);

const kinds = (points: HistoryPoint[]) =>
    getStories(points).map((story) => story.kind);

describe("artist history", () => {
    describe("toHistoryPoints", () => {
        const snapshot = (
            timestamp: string,
            followers: null | number,
            capturedAt?: string
        ): ArtistSnapshot => ({
            capturedAt,
            followers,
            id: "a",
            popularity: null,
            timestamp,
        });

        it("drops missing followers, keeps zero, prefers the capture time and sorts", () => {
            const points = toHistoryPoints([
                snapshot("2026-12-14T00:00:00.000Z", 5),
                snapshot("2026-12-07T00:00:00.000Z", null),
                snapshot(
                    "2026-11-30T00:00:00.000Z",
                    0,
                    "2026-12-01T06:00:00.000Z"
                ),
            ]);

            expect(
                points.map((point) => [point.time, point.followers])
            ).toStrictEqual([
                [Date.UTC(2026, 11, 1, 6), 0],
                [Date.UTC(2026, 11, 14), 5],
            ]);
        });
    });

    describe("weekly gains", () => {
        it("scales uneven steps to a week and folds in captures taken too close together", () => {
            const gains = getWeeklyGains([
                point(START, 100),
                point(START + DAY_MS, 150),
                point(START + 14 * DAY_MS, 300),
            ]);

            expect(gains).toStrictEqual([
                { time: START + 14 * DAY_MS, value: 100 },
            ]);
        });

        it("reports nothing for the latest week right after syncing resumes", () => {
            const archived = weekly(steady(10, 1000, 10));
            const resumed = point(START + 300 * DAY_MS, 9000);

            expect(getLatestWeeklyGain(archived)).toBe(10);
            expect(getLatestWeeklyGain([...archived, resumed])).toBeUndefined();
            expect(
                getLatestWeeklyGain([
                    ...archived,
                    resumed,
                    point(resumed.time + WEEK_MS, 9050),
                ])
            ).toBe(50);
        });

        it("has no latest gain without two captures", () => {
            expect(getLatestWeeklyGain([])).toBeUndefined();
            expect(getLatestWeeklyGain([point(START, 5)])).toBeUndefined();
        });
    });

    describe("getMilestones", () => {
        it("dates milestones passed between weekly captures and marks the rest inexact", () => {
            const points = [
                ...weekly([90_000, 101_000]),
                point(START + 200 * DAY_MS, 260_000),
            ];

            expect(getMilestones(points)).toStrictEqual([
                {
                    after: START + WEEK_MS,
                    before: START,
                    followers: 100_000,
                    isExact: true,
                },
                {
                    after: START + 200 * DAY_MS,
                    before: START + WEEK_MS,
                    followers: 250_000,
                    isExact: false,
                },
            ]);
        });

        it("ignores milestones already passed at the first capture", () => {
            expect(getMilestones(weekly([291, 291]))).toStrictEqual([]);
        });

        it("covers the largest artists", () => {
            const [milestone] = getMilestones(weekly([99e6, 101e6]));

            expect(milestone?.followers).toBe(100e6);
        });
    });

    describe("getStories", () => {
        it("has nothing to say without history and falls back with a single capture", () => {
            expect(getStories([])).toStrictEqual([]);
            expect(getStories([point(START, 0)])).toStrictEqual([
                {
                    detail: "0 followers in January 2025.",
                    headline: "Counted once, in January 2025",
                    kind: "steady",
                    score: 0,
                    size: 0,
                },
            ]);
        });

        it("leads with a week far above the usual pace", () => {
            const usual = steady(20, 100_000, 500);
            const [story] = getStories(weekly([...usual, 130_000]));

            expect(story).toMatchObject({
                detail: "That week in May 2025 was 41 times the usual pace.",
                headline: "+21,000 in one week",
                kind: "surge",
            });
        });

        it("doesn't mistake growth across a gap for a surge or a dated milestone", () => {
            const points = [
                ...weekly(steady(20, 100_000, 100)),
                point(START + 500 * DAY_MS, 400_000),
            ];

            expect(kinds(points)).not.toContain("surge");
            expect(kinds(points)).not.toContain("milestone");
        });

        it("reports recent milestones but not old ones", () => {
            const recent = weekly([99_500, 100_200, 100_900]);
            const old = weekly([99_500, ...steady(12, 100_200, 100)]);

            expect(getStories(recent)[0]?.headline).toBe(
                "Passed 100,000 in January 2025"
            );
            expect(kinds(old)).not.toContain("milestone");
        });

        it("needs a real starting audience before calling it a climb", () => {
            const later = START + 800 * DAY_MS;

            expect(
                getStories([point(START, 2000), point(later, 94_000)])[0]
                    ?.headline
            ).toBe("47× since January 2025");
            expect(kinds([point(START, 50), point(later, 5000)])).not.toContain(
                "climb"
            );
        });

        it("compares a year in either direction", () => {
            const year = START + 365 * DAY_MS;

            const headline = (followers: number) =>
                getStories([point(START, 10_000), point(year, followers)])[0]
                    ?.headline;

            expect(headline(13_500)).toBe("Up 35% in a year");
            expect(headline(9550)).toBe("Down 4.5% in a year");
            expect(headline(10_050)).toBe("Steady over a year");
        });
    });
});
