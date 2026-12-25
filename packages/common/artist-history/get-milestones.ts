import type { HistoryPoint } from "./history-point.js";
import { MAX_STEP_MS } from "../readings/index.js";

/** `isExact` is false when the number was passed during a stretch nobody recorded. */
type Milestone = {
    after: number;
    before: number;
    followers: number;
    isExact: boolean;
};

const MILLION = 1_000_000;

/** 100, 250, 500, 1K ... 500K, then every million to 10M, then every 5M. */
const MILESTONES = [
    ...[100, 1000, 10_000, 100_000].flatMap((base) => [
        base,
        base * 2.5,
        base * 5,
    ]),
    ...Array.from({ length: 10 }, (_item, index) => (index + 1) * MILLION),
    ...Array.from({ length: 38 }, (_item, index) => (index + 3) * 5 * MILLION),
];

/** Milestones passed while tracked, oldest first. Ones passed before the first reading are unknown. */
const getMilestones = (points: HistoryPoint[]): Milestone[] =>
    MILESTONES.flatMap((followers) => {
        const index = points.findIndex((point) => point.followers >= followers);
        const before = points[index - 1];
        const after = points[index];

        if (before === undefined || after === undefined) {
            return [];
        }

        return [
            {
                after: after.time,
                before: before.time,
                followers,
                isExact: after.time - before.time <= MAX_STEP_MS,
            },
        ];
    });

export { getMilestones };
export type { Milestone };
