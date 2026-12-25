import { WEEK_MS } from "@repo/common";

/** Every seventh day from `start`, up to `end`. */
const getWeeklyTimes = (start: number, end: number): number[] =>
    Array.from(
        { length: Math.floor((end - start) / WEEK_MS) + 1 },
        (_item, index) => start + index * WEEK_MS
    );

export { getWeeklyTimes };
