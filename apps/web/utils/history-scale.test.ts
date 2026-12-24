import type { HistoryPoint, Milestone } from "@repo/common";
import { DAY_MS, WEEK_MS } from "@repo/common";
import { describe, expect, it } from "vitest";
import {
    createHistoryScale,
    formatSeam,
    getBridges,
    getFollowerTicks,
    getMilestonePins,
    getNearestPoint,
    getTimeTicks,
    splitAtGaps,
} from "./history-scale";

const START = Date.UTC(2020, 0, 6);

const RESUMED = Date.UTC(2024, 3, 1);

const END = Date.UTC(2026, 0, 12);

const weekly = (start: number, end: number) =>
    Array.from(
        { length: Math.floor((end - start) / WEEK_MS) + 1 },
        (_, index) => start + index * WEEK_MS
    );

const point = (time: number, followers = 100): HistoryPoint => ({
    followers,
    monthlyListeners: null,
    popularity: null,
    time,
});

const labels = (times: number[]) =>
    getTimeTicks({
        maxX: 940,
        minDistance: 70,
        scale: createHistoryScale({ left: 0, right: 1000, times }),
        shortYear: false,
    }).map((tick) => tick.label);

describe("history scale", () => {
    describe("createHistoryScale", () => {
        it("folds unrecorded years into a seam and fills the width", () => {
            const times = [
                ...weekly(START, START + 21 * DAY_MS),
                ...weekly(RESUMED, END),
            ];
            const { seams, spans, toX } = createHistoryScale({
                left: 0,
                right: 1000,
                times,
            });

            expect(seams).toHaveLength(1);
            expect((seams[0]?.to ?? 0) - (seams[0]?.from ?? 0)).toBeCloseTo(84);
            expect(spans.at(-1)?.to).toBeCloseTo(1000);
            expect(toX(START)).toBe(0);
            expect(toX(RESUMED)).toBeCloseTo(seams[0]?.to ?? 0);
        });

        it("always moves right as time passes", () => {
            const times = [START, ...weekly(RESUMED, END), END + 300 * DAY_MS];
            const { toX } = createHistoryScale({ left: 0, right: 1000, times });
            const positions = times.map(toX);

            expect(positions).toStrictEqual(
                [...positions].sort((a, b) => a - b)
            );
        });

        it("handles no captures and a single capture", () => {
            expect(
                createHistoryScale({ left: 5, right: 100, times: [] }).toX(
                    START
                )
            ).toBe(5);
            expect(
                createHistoryScale({ left: 5, right: 100, times: [START] }).toX(
                    START
                )
            ).toBe(5);
        });
    });

    describe("getBridges", () => {
        it("joins the points around each gap, in the order of the seams", () => {
            const points = [
                ...weekly(START, START + 21 * DAY_MS),
                ...weekly(RESUMED, END),
                END + 300 * DAY_MS,
            ].map((time) => point(time));
            const bridges = getBridges(splitAtGaps(points));
            const { seams } = createHistoryScale({
                left: 0,
                right: 1000,
                times: points.map((point) => point.time),
            });

            expect(
                bridges.map((bridge) => bridge.map((end) => end.time))
            ).toStrictEqual([
                [START + 21 * DAY_MS, RESUMED],
                [END, END + 300 * DAY_MS],
            ]);
            expect(seams).toHaveLength(bridges.length);
        });

        it("has none without a gap", () => {
            expect(getBridges([])).toStrictEqual([]);
            expect(getBridges([[point(START)]])).toStrictEqual([]);
        });
    });

    describe("getMilestonePins", () => {
        const milestone = (after: number): Milestone => ({
            after,
            before: after - WEEK_MS,
            followers: 100,
            isExact: true,
        });

        it("pins each milestone to its capture and skips ones without a capture", () => {
            const points = [point(START, 90), point(START + WEEK_MS, 110)];
            const passed = milestone(START + WEEK_MS);

            expect(
                getMilestonePins({
                    milestones: [passed, milestone(END)],
                    points,
                })
            ).toStrictEqual([{ milestone: passed, point: points[1] }]);
        });
    });

    describe("getNearestPoint", () => {
        const points = weekly(START, START + 2 * WEEK_MS).map((time) =>
            point(time)
        );
        const scale = createHistoryScale({
            left: 0,
            right: 1000,
            times: points.map((point) => point.time),
        });

        it("finds the closest point, including past either end", () => {
            expect(getNearestPoint({ points, scale, x: -50 })).toBe(points[0]);
            expect(getNearestPoint({ points, scale, x: 520 })).toBe(points[1]);
            expect(getNearestPoint({ points, scale, x: 2000 })).toBe(points[2]);
        });

        it("is undefined without points", () => {
            expect(
                getNearestPoint({ points: [], scale, x: 0 })
            ).toBeUndefined();
        });
    });

    describe("getTimeTicks", () => {
        it("handles no captures and a single capture", () => {
            expect(labels([])).toStrictEqual([]);
            expect(labels([START])).toStrictEqual(["Jan 6"]);
        });

        it("labels resumptions and Januaries from the data's own years", () => {
            const start = Date.UTC(2029, 5, 4);

            expect(labels(weekly(start, Date.UTC(2031, 5, 2)))).toStrictEqual([
                "Jun 2029",
                "Jan 2030",
                "Jan 2031",
            ]);
        });
    });

    describe("getFollowerTicks", () => {
        it("keeps follower ticks whole for tiny artists", () => {
            expect(getFollowerTicks({ count: 4, max: 1 })).toStrictEqual([
                0, 1,
            ]);
            expect(getFollowerTicks({ count: 4, max: 10.6 })).toStrictEqual([
                0, 5, 10,
            ]);
            expect(
                getFollowerTicks({ count: 4, max: 4_900_000 })
            ).toStrictEqual([0, 2_000_000, 4_000_000]);
        });
    });

    describe("formatSeam", () => {
        it("describes long gaps in years", () => {
            const days = (RESUMED - (START + 21 * DAY_MS)) / DAY_MS;

            expect(formatSeam(days)).toBe("4 years not recorded");
        });
    });
});
