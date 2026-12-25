import { clamp, maxBy, minBy, orderBy, sortBy } from "lodash-es";
import type { HistoryPoint } from "./history-point.js";
import { DateUtils, NumberUtils } from "../formatting/index.js";
import { DAY_MS, WEEK_MS } from "../readings/index.js";
import { getMilestones } from "./get-milestones.js";
import { getLatestWeeklyGain, getWeeklyGains } from "./history-point.js";

type StoryKind = "climb" | "milestone" | "steady" | "surge" | "year";

/**
 * `score` ranks an artist's stories against each other. `size` (followers, times or percent)
 * ranks artists telling the same one.
 */
type Story = {
    detail: string;
    headline: string;
    kind: StoryKind;
    score: number;
    size: number;
};

const YEAR_MS = 365 * DAY_MS;

/** How far back from the artist's own newest capture still counts as recent. */
const RECENT_MS = 6 * WEEK_MS;

const MILLION = 1_000_000;

/** Everything worth saying about an artist's history, best first. Empty only without history. */
const getStories = (points: HistoryPoint[]): Story[] =>
    orderBy(
        [getSurge, getRecentMilestone, getClimb, getYear, getSteady].flatMap(
            (getStory) => getStory(points) ?? []
        ),
        "score",
        "desc"
    );

/** One week far above the artist's usual pace. */
const getSurge = (points: HistoryPoint[]): Story | undefined => {
    const latest = points.at(-1);

    if (latest === undefined) {
        return undefined;
    }

    const gains = getWeeklyGains(points);
    const recent = gains.filter((week) => latest.time - week.time <= RECENT_MS);
    const earlier = gains
        .filter((week) => latest.time - week.time > RECENT_MS)
        .slice(-26);
    const best = maxBy(recent, "value");

    if (best === undefined || earlier.length < 8) {
        return undefined;
    }

    const usual = getMedian(earlier.map((week) => week.value));

    // Must be unusual for them, and big enough to notice at their size.
    if (
        usual <= 0 ||
        best.value < 500 ||
        best.value < latest.followers * 0.005 ||
        best.value < usual * 3
    ) {
        return undefined;
    }

    const ratio = best.value / usual;
    const unusual = Math.min(0.5, Math.log10(ratio) / 3);
    const relative = Math.min(0.4, (best.value / latest.followers) * 4);
    // 1K followers scores nothing, 1M scores in full.
    const absolute = clamp((Math.log10(best.value) - 3) / 3, 0, 1) * 0.8;

    return {
        detail: `That week in ${DateUtils.formatLongMonth(best.time)} was ${NumberUtils.formatRatio(ratio)} times the usual pace.`,
        headline: `+${NumberUtils.formatApproximate(best.value)} in one week`,
        kind: "surge",
        score: 0.8 + unusual + relative + absolute,
        size: best.value,
    };
};

/** A round number passed recently, at a date we can name. */
const getRecentMilestone = (points: HistoryPoint[]): Story | undefined => {
    const latest = points.at(-1);

    if (latest === undefined) {
        return undefined;
    }

    const milestone = getMilestones(points)
        .filter(
            (passed) =>
                passed.isExact && latest.time - passed.after <= RECENT_MS
        )
        .at(-1);

    if (milestone === undefined) {
        return undefined;
    }

    const { after, followers } = milestone;
    const isMajor =
        followers >= MILLION || Number.isInteger(Math.log10(followers));

    return {
        detail: `${NumberUtils.formatNumber(latest.followers)} followers at the last count.`,
        headline: `Passed ${formatRound(followers)} in ${DateUtils.formatLongMonth(after)}`,
        kind: "milestone",
        score: isMajor ? 1.45 : 1.1,
        size: followers,
    };
};

/** Many times bigger than when tracking began. */
const getClimb = (points: HistoryPoint[]): Story | undefined => {
    const [first] = points;
    const latest = points.at(-1);

    // A floor on the starting size: 50 to 500 followers is 10x, but it isn't a story.
    if (
        first === undefined ||
        latest === undefined ||
        first.followers < 1000 ||
        latest.followers < first.followers * 5 ||
        latest.time - first.time < YEAR_MS
    ) {
        return undefined;
    }

    const times = latest.followers / first.followers;

    return {
        detail: formatRange(first, latest),
        headline: `${NumberUtils.formatNumber(times)}× since ${DateUtils.formatLongMonth(first.time)}`,
        kind: "climb",
        score: 0.6 + Math.min(1, Math.log10(times) / 2),
        size: times,
    };
};

/** The everyday story: most artists aren't surging, but nearly all have a year to compare. */
const getYear = (points: HistoryPoint[]): Story | undefined => {
    const latest = points.at(-1);

    if (latest === undefined) {
        return undefined;
    }

    const distance = (point: HistoryPoint) =>
        Math.abs(latest.time - point.time - YEAR_MS);

    const start = minBy(
        points.filter((point) => distance(point) <= 6 * WEEK_MS),
        distance
    );

    if (start === undefined || start.followers < 100) {
        return undefined;
    }

    const percent = (latest.followers / start.followers - 1) * 100;
    const size = Math.abs(percent);
    const shown = size >= 10 ? NumberUtils.formatNumber(size) : size.toFixed(1);
    const direction = percent > 0 ? "Up" : "Down";

    return {
        detail: formatRange(start, latest),
        headline:
            size < 1
                ? "Steady over a year"
                : `${direction} ${shown}% in a year`,
        kind: "year",
        score: 0.2 + Math.min(0.7, size / 200),
        size: percent,
    };
};

/** Always available, for artists with too little history for anything else. */
const getSteady = (points: HistoryPoint[]): Story | undefined => {
    const [first] = points;
    const latest = points.at(-1);

    if (first === undefined || latest === undefined) {
        return undefined;
    }

    const gain = Math.round(getLatestWeeklyGain(points) ?? 0);
    const direction = gain > 0 ? "up" : "down";
    const change =
        gain === 0
            ? ""
            : `, ${direction} ${NumberUtils.formatApproximate(Math.abs(gain))} in the latest week`;

    return {
        detail: `${NumberUtils.formatNumber(latest.followers)} followers in ${DateUtils.formatLongMonth(latest.time)}${change}.`,
        headline:
            points.length === 1
                ? `Counted once, in ${DateUtils.formatLongMonth(first.time)}`
                : `Tracked since ${DateUtils.formatLongMonth(first.time)}`,
        kind: "steady",
        score: 0,
        size: latest.followers,
    };
};

const getMedian = (values: number[]) =>
    sortBy(values)[Math.floor(values.length / 2)] ?? 0;

const formatRound = (value: number) =>
    value >= MILLION
        ? `${value / MILLION} million`
        : NumberUtils.formatNumber(value);

const formatRange = (from: HistoryPoint, to: HistoryPoint) =>
    `From ${NumberUtils.formatNumber(from.followers)} followers in ${DateUtils.formatLongMonth(from.time)} to ${NumberUtils.formatNumber(to.followers)} in ${DateUtils.formatLongMonth(to.time)}.`;

export { getStories };
export type { Story, StoryKind };
