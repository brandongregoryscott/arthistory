import { DAY_MS } from "@repo/common";
import { describe, expect, it } from "vitest";
import {
    createHistoryScale,
    formatSeam,
    getFollowerTicks,
    getTimeTicks,
} from "./history-scale";

const START = Date.UTC(2020, 0, 6);

const RESUMED = Date.UTC(2024, 3, 1);

const END = Date.UTC(2026, 0, 12);

const weekly = (start: number, end: number) =>
    Array.from(
        { length: Math.floor((end - start) / (7 * DAY_MS)) + 1 },
        (_, index) => start + index * 7 * DAY_MS
    );

const labels = (times: number[]) =>
    getTimeTicks({
        maxX: 940,
        minDistance: 70,
        scale: createHistoryScale({ left: 0, right: 1000, times }),
        shortYear: false,
    }).map((tick) => tick.label);

describe("history scale", () => {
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
        expect(formatSeam(seams[0]?.days ?? 0)).toBe("4 years not recorded");
        expect(spans.at(-1)?.to).toBeCloseTo(1000);
        expect(toX(START)).toBe(0);
        expect(toX(RESUMED)).toBeCloseTo(seams[0]?.to ?? 0);
    });

    it("always moves right as time passes", () => {
        const times = [START, ...weekly(RESUMED, END), END + 300 * DAY_MS];
        const { toX } = createHistoryScale({ left: 0, right: 1000, times });
        const positions = times.map(toX);

        expect(positions).toStrictEqual([...positions].sort((a, b) => a - b));
    });

    it("handles no captures and a single capture", () => {
        expect(
            createHistoryScale({ left: 5, right: 100, times: [] }).toX(START)
        ).toBe(5);
        expect(
            createHistoryScale({ left: 5, right: 100, times: [START] }).toX(
                START
            )
        ).toBe(5);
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

    it("keeps follower ticks whole for tiny artists", () => {
        expect(getFollowerTicks(1, 4)).toStrictEqual([0, 1]);
        expect(getFollowerTicks(10.6, 4)).toStrictEqual([0, 5, 10]);
        expect(getFollowerTicks(4_900_000, 4)).toStrictEqual([
            0, 2_000_000, 4_000_000,
        ]);
    });
});
