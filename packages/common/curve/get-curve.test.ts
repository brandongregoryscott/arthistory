import { describe, expect, it } from "vitest";
import type { HistoryPoint } from "../artist-history/index.js";
import { WEEK_MS } from "../readings/index.js";
import { getCurve } from "./get-curve.js";

const point = (time: number, followers: number): HistoryPoint => ({
    followers,
    monthlyListeners: null,
    popularity: null,
    time,
});

describe("getCurve", () => {
    const start = Date.UTC(2024, 3, 8);

    it("starts with weekly collection and scales to the highest count", () => {
        expect(
            getCurve([
                point(Date.UTC(2020, 0, 20), 1),
                point(start, 50),
                point(start + WEEK_MS, 200),
                point(start + 4 * WEEK_MS, 100),
            ])
        ).toStrictEqual([
            { x: 0, y: 0.25 },
            { x: 0.25, y: 1 },
            { x: 1, y: 0.5 },
        ]);
    });

    it("has no shape without two readings", () => {
        expect(getCurve([])).toStrictEqual([]);
        expect(getCurve([point(start, 5)])).toStrictEqual([]);
        expect(
            getCurve([point(Date.UTC(2020, 0, 20), 1), point(start, 5)])
        ).toStrictEqual([]);
    });

    it("thins long histories but keeps both ends", () => {
        const curve = getCurve(
            Array.from({ length: 300 }, (_item, week) =>
                point(start + week * WEEK_MS, week + 1)
            )
        );

        expect(curve.length).toBeLessThanOrEqual(41);
        expect(curve[0]).toStrictEqual({ x: 0, y: 0.003 });
        expect(curve.at(-1)).toStrictEqual({ x: 1, y: 1 });
    });
});
