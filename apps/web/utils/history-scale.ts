import type { HistoryPoint, Milestone } from "@repo/common";
import { DAY_MS } from "@repo/common";
import { sumBy } from "lodash-es";

type HistoryScaleOptions = {
    left: number;
    right: number;
    times: number[];
};

type FollowerTickOptions = {
    count: number;
    max: number;
};

type MilestonePinOptions = {
    milestones: Milestone[];
    points: HistoryPoint[];
};

type NearestPointOptions = {
    points: HistoryPoint[];
    scale: HistoryScale;
    x: number;
};

type TimeTickOptions = {
    maxX: number;
    minDistance: number;
    scale: HistoryScale;
    shortYear: boolean;
};

/** A stretch of regular captures. `from` and `to` are its horizontal pixels. */
type RecordedSpan = {
    end: number;
    from: number;
    start: number;
    to: number;
};

/** An unrecorded stretch, folded down to a fixed width. */
type Seam = {
    days: number;
    from: number;
    to: number;
};

type HistoryScale = {
    seams: Seam[];
    spans: RecordedSpan[];
    toX: (time: number) => number;
};

/** A milestone and the capture that first showed it. */
type MilestonePin = {
    milestone: Milestone;
    point: HistoryPoint;
};

type TimeTick = {
    label: string;
    x: number;
};

/** Anything longer than this between captures is treated as "not recorded". */
const GAP_MS = 45 * DAY_MS;

const LONG_SEAM_DAYS = 200;

const WIDE_CHART = 600;

/** Splits points wherever recording stopped, so gaps are never drawn as measured data. */
const splitAtGaps = <TPoint extends { time: number }>(
    points: TPoint[]
): TPoint[][] => {
    const parts: TPoint[][] = [];
    let previous: TPoint | undefined;

    for (const point of points) {
        const current = parts.at(-1);

        if (
            current === undefined ||
            previous === undefined ||
            point.time - previous.time > GAP_MS
        ) {
            parts.push([point]);
        } else {
            current.push(point);
        }

        previous = point;
    }

    return parts;
};

/** The points on either side of each unrecorded stretch, in the same order as a scale's seams. */
const getBridges = (parts: HistoryPoint[][]): HistoryPoint[][] =>
    parts.slice(1).map((part, index) => {
        const before = parts[index]?.at(-1);
        const [after] = part;

        return before === undefined || after === undefined
            ? []
            : [before, after];
    });

const getMilestonePins = (options: MilestonePinOptions): MilestonePin[] => {
    const { milestones, points } = options;

    return milestones.flatMap((milestone) => {
        const point = points.find((point) => point.time === milestone.after);

        return point === undefined ? [] : [{ milestone, point }];
    });
};

/** The point drawn closest to `x`. The earlier one wins a tie. */
const getNearestPoint = (
    options: NearestPointOptions
): HistoryPoint | undefined => {
    const { points, scale, x: targetX } = options;

    const distance = (point: HistoryPoint) =>
        Math.abs(scale.toX(point.time) - targetX);

    return points.reduce<HistoryPoint | undefined>(
        (nearest, point) =>
            nearest === undefined || distance(point) < distance(nearest)
                ? point
                : nearest,
        undefined
    );
};

/**
 * Linear time, except that unrecorded stretches fold down to a narrow seam. Otherwise the
 * four unrecorded years would take up most of the chart. `times` must be sorted.
 */
const createHistoryScale = (options: HistoryScaleOptions): HistoryScale => {
    const { left, right, times } = options;
    const isWide = right - left > WIDE_CHART;
    const ranges = splitAtGaps(times.map((time) => ({ time }))).map((part) => ({
        end: part.at(-1)?.time ?? 0,
        start: part[0]?.time ?? 0,
    }));
    const gaps = ranges.slice(1).map((range, index) => {
        const days = (range.start - (ranges[index]?.end ?? 0)) / DAY_MS;

        return { days, width: getSeamWidth(days, isWide) };
    });
    const minSpan = isWide ? 36 : 14;
    const recorded = sumBy(ranges, (range) => range.end - range.start);
    const free = Math.max(
        0,
        right - left - sumBy(gaps, "width") - minSpan * ranges.length
    );
    const spans: RecordedSpan[] = [];
    const seams: Seam[] = [];
    let position = left;

    ranges.forEach((range, index) => {
        const share = recorded === 0 ? 0 : (range.end - range.start) / recorded;
        const to = position + minSpan + share * free;
        const gap = gaps[index];

        spans.push({ ...range, from: position, to });
        position = to;

        if (gap === undefined) {
            return;
        }

        position = to + gap.width;
        seams.push({ days: gap.days, from: to, to: position });
    });

    const toX = (time: number) => {
        const span = spans.find((span) => time <= span.end) ?? spans.at(-1);

        if (span === undefined || time <= span.start) {
            return span?.from ?? left;
        }

        const progress = (time - span.start) / (span.end - span.start);

        return span.from + Math.min(1, progress) * (span.to - span.from);
    };

    return { seams, spans, toX };
};

/** Labels where recording starts or resumes, then each January that fits between them. */
const getTimeTicks = (options: TimeTickOptions): TimeTick[] => {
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
};

/** Round values from zero up to `max`, never closer than one follower apart. */
const getFollowerTicks = (options: FollowerTickOptions): number[] => {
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
};

const formatSeam = (days: number): string => {
    if (days > 700) {
        return `${Math.round(days / 365)} years not recorded`;
    }

    return `${Math.round(days / 30.4)} months not recorded`;
};

const getSeamWidth = (days: number, isWide: boolean): number => {
    if (days > LONG_SEAM_DAYS) {
        return isWide ? 84 : 34;
    }

    return isWide ? 22 : 10;
};

export {
    createHistoryScale,
    formatSeam,
    getBridges,
    getFollowerTicks,
    getMilestonePins,
    getNearestPoint,
    getTimeTicks,
    LONG_SEAM_DAYS,
    splitAtGaps,
};
export type { HistoryScale, MilestonePin, Seam };
