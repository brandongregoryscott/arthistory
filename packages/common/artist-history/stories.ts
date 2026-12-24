import type { HistoryPoint } from "./history.js";
import {
    DAY_MS,
    getLatestWeeklyGain,
    getWeeklyGains,
    WEEK_MS,
} from "./history.js";
import { getMilestones } from "./milestones.js";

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
    const [best] = [...recent].sort((a, b) => b.gain - a.gain);

    if (best === undefined || earlier.length < 8) {
        return undefined;
    }

    const usual = getMedian(earlier.map((week) => week.gain));

    // Must be unusual for them, and big enough to notice at their size.
    if (
        usual <= 0 ||
        best.gain < 500 ||
        best.gain < latest.followers * 0.005 ||
        best.gain < usual * 3
    ) {
        return undefined;
    }

    const ratio = best.gain / usual;
    const unusual = Math.min(0.5, Math.log10(ratio) / 3);
    const relative = Math.min(0.4, (best.gain / latest.followers) * 4);
    // 1K followers scores nothing, 1M scores in full.
    const absolute = clamp((Math.log10(best.gain) - 3) / 3) * 0.8;

    return {
        detail: `That week in ${formatMonth(best.time)} was ${formatRatio(ratio)} times the usual pace.`,
        headline: `+${formatApproximate(best.gain)} in one week`,
        kind: "surge",
        score: 0.8 + unusual + relative + absolute,
        size: best.gain,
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
        detail: `${formatNumber(latest.followers)} followers at the last count.`,
        headline: `Passed ${formatRound(followers)} in ${formatMonth(after)}`,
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
        headline: `${formatNumber(times)}× since ${formatMonth(first.time)}`,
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

    const [start] = points
        .filter((point) => distance(point) <= 6 * WEEK_MS)
        .sort((a, b) => distance(a) - distance(b));

    if (start === undefined || start.followers < 100) {
        return undefined;
    }

    const percent = (latest.followers / start.followers - 1) * 100;
    const size = Math.abs(percent);
    const shown = size >= 10 ? formatNumber(size) : size.toFixed(1);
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
            : `, ${direction} ${formatApproximate(Math.abs(gain))} in the latest week`;

    return {
        detail: `${formatNumber(latest.followers)} followers in ${formatMonth(latest.time)}${change}.`,
        headline:
            points.length === 1
                ? `Counted once, in ${formatMonth(first.time)}`
                : `Tracked since ${formatMonth(first.time)}`,
        kind: "steady",
        score: 0,
        size: latest.followers,
    };
};

/** Everything worth saying about an artist's history, best first. Empty only without history. */
const getStories = (points: HistoryPoint[]): Story[] =>
    [getSurge, getRecentMilestone, getClimb, getYear, getSteady]
        .flatMap((getStory) => getStory(points) ?? [])
        .sort((a, b) => b.score - a.score);

const clamp = (value: number) => Math.min(1, Math.max(0, value));

const getMedian = (values: number[]) =>
    [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;

const formatNumber = (value: number) =>
    Math.round(value).toLocaleString("en-US");

const formatApproximate = (value: number) => {
    if (value >= MILLION) {
        return `${(value / MILLION).toFixed(1)} million`;
    }

    return formatNumber(
        value >= 10_000 ? Math.round(value / 1000) * 1000 : value
    );
};

const formatRound = (value: number) =>
    value >= MILLION ? `${value / MILLION} million` : formatNumber(value);

const formatRatio = (ratio: number) => {
    if (ratio > 100) {
        return "more than 100";
    }

    return ratio >= 10 ? formatNumber(ratio) : ratio.toFixed(1);
};

const formatMonth = (time: number) =>
    new Date(time).toLocaleDateString("en-US", {
        month: "long",
        timeZone: "UTC",
        year: "numeric",
    });

const formatRange = (from: HistoryPoint, to: HistoryPoint) =>
    `From ${formatNumber(from.followers)} followers in ${formatMonth(from.time)} to ${formatNumber(to.followers)} in ${formatMonth(to.time)}.`;

export { getStories };
export type { Story, StoryKind };
