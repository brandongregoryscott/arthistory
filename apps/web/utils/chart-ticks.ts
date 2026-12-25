import { DAY_MS } from "@repo/common";
import type { HistoryScale } from "./history-scale";

type FollowerTickOptions = {
    count: number;
    max: number;
};

type TimeTickOptions = {
    maxX: number;
    minDistance: number;
    scale: HistoryScale;
    shortYear: boolean;
};

type TimeTick = {
    label: string;
    x: number;
};

/** Which values to label along the edges of a chart. */
class ChartTicks {
    /** Round values from zero up to `max`, never closer than one follower apart. */
    static getFollowers(options: FollowerTickOptions): number[] {
        const { count, max } = options;
        const rough = max / count;
        const magnitude = 10 ** Math.floor(Math.log10(rough));
        const step = Math.max(
            1,
            [1, 2, 2.5, 5, 10]
                .map((multiple) => multiple * magnitude)
                .find((candidate) => candidate >= rough) ?? rough
        );

        return Array.from(
            { length: Math.floor(max / step) + 1 },
            (_item, index) => index * step
        );
    }

    /** Labels where recording starts or resumes, then each January that fits between them. */
    static getTimes(options: TimeTickOptions): TimeTick[] {
        const { maxX, minDistance, scale, shortYear } = options;
        const { spans, toX } = scale;
        const start = spans[0]?.start;
        const end = spans.at(-1)?.end;

        if (start === undefined || end === undefined) {
            return [];
        }

        const isShort = end - start < 120 * DAY_MS;
        const firstYear = new Date(start).getUTCFullYear();
        const lastYear = new Date(end).getUTCFullYear();
        const januaries = Array.from(
            { length: lastYear - firstYear },
            (_item, index) => Date.UTC(firstYear + index + 1, 0, 1)
        ).filter((time) =>
            spans.some((span) => time > span.start && time < span.end)
        );
        const times = [
            ...spans.map((span) => span.start),
            ...(isShort ? [start + (end - start) / 2] : januaries),
        ];
        const ticks: TimeTick[] = [];

        for (const time of times) {
            const tickX = toX(time);

            if (
                tickX <= maxX &&
                ticks.every((tick) => Math.abs(tick.x - tickX) >= minDistance)
            ) {
                ticks.push({
                    label: new Date(time).toLocaleDateString("en-US", {
                        month: "short",
                        timeZone: "UTC",
                        ...(isShort
                            ? { day: "numeric" }
                            : { year: shortYear ? "2-digit" : "numeric" }),
                    }),
                    x: tickX,
                });
            }
        }

        return ticks;
    }
}

export { ChartTicks };
