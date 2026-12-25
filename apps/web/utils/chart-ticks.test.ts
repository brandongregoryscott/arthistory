import { describe, expect, it } from "vitest";
import { getWeeklyTimes } from "../test/get-weekly-times";
import { ChartTicks } from "./chart-ticks";
import { createHistoryScale } from "./history-scale";

const START = Date.UTC(2020, 0, 6);

const labels = (times: number[]) =>
    ChartTicks.getTimes({
        maxX: 940,
        minDistance: 70,
        scale: createHistoryScale({ left: 0, right: 1000, times }),
        shortYear: false,
    }).map((tick) => tick.label);

describe("ChartTicks", () => {
    describe("getTimes", () => {
        it("handles no captures and a single capture", () => {
            expect(labels([])).toStrictEqual([]);
            expect(labels([START])).toStrictEqual(["Jan 6"]);
        });

        it("labels resumptions and Januaries from the data's own years", () => {
            const start = Date.UTC(2029, 5, 4);

            expect(
                labels(getWeeklyTimes(start, Date.UTC(2031, 5, 2)))
            ).toStrictEqual(["Jun 2029", "Jan 2030", "Jan 2031"]);
        });
    });

    describe("getFollowers", () => {
        it("keeps follower ticks whole for tiny artists", () => {
            expect(ChartTicks.getFollowers({ count: 4, max: 1 })).toStrictEqual(
                [0, 1]
            );
            expect(
                ChartTicks.getFollowers({ count: 4, max: 10.6 })
            ).toStrictEqual([0, 5, 10]);
            expect(
                ChartTicks.getFollowers({ count: 4, max: 4_900_000 })
            ).toStrictEqual([0, 2_000_000, 4_000_000]);
        });
    });
});
