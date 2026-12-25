import { isEmpty, maxBy } from "lodash-es";
import type { ComparedArtist } from "./compared-artist.js";
import type { Overtake } from "./get-latest-overtake.js";
import type { GrowthPeriod, SharedGrowth } from "./get-shared-growth.js";
import { DateUtils, NumberUtils } from "../formatting/index.js";
import { isRecent } from "../readings/index.js";
import { getFollowers, getLatestOvertake } from "./get-latest-overtake.js";
import { getSharedGrowth } from "./get-shared-growth.js";

type Comparison = {
    detail: string;
    /** Fastest first. Artists without enough shared dates are left out. */
    growth: SharedGrowth[];
    headline: string;
};

/** Turns any set of histories into one headline that their readings support. */
const compareArtists = (artists: ComparedArtist[]): Comparison => {
    const recorded = artists.filter((artist) => !isEmpty(artist.points));
    const [first, second] = recorded;
    const latest = first?.points.at(-1);

    if (first === undefined || latest === undefined) {
        return {
            detail: "Pick any two artists to see who's bigger and who's growing faster.",
            growth: [],
            headline: "Who should we compare?",
        };
    }

    if (second === undefined) {
        return {
            detail: `${NumberUtils.formatNumber(latest.followers)} followers in ${DateUtils.formatLongMonth(latest.time)}.`,
            growth: [],
            headline: `Who should ${first.name} go up against?`,
        };
    }

    const period = getSharedGrowth(recorded);
    const growth = period?.growth ?? [];
    const overtake = getLatestOvertake(recorded);

    if (overtake !== undefined) {
        return { ...describeOvertake(overtake, period), growth };
    }

    if (period !== undefined) {
        return { ...describeGrowth(recorded, period), growth };
    }

    const biggest = maxBy(recorded, getFollowers) ?? first;

    return {
        detail: "There aren't enough readings from the same dates to compare their growth yet.",
        growth,
        headline: `${biggest.name} has the ${recorded.length === 2 ? "bigger" : "biggest"} following`,
    };
};

/** "Up 157%" */
const formatGrowth = (percent: number): string => {
    if (Math.abs(percent) < 0.5) {
        return "No real change";
    }

    return `${percent > 0 ? "Up" : "Down"} ${NumberUtils.formatNumber(Math.abs(percent))}%`;
};

const describeOvertake = (
    overtake: Overtake,
    period: GrowthPeriod | undefined
): Omit<Comparison, "growth"> => {
    const { loser, loserFollowers, time, winner, winnerFollowers } = overtake;
    const [fastest] = period?.growth ?? [];
    const counts = `They had ${NumberUtils.formatNumber(winnerFollowers)} and ${NumberUtils.formatNumber(loserFollowers)} followers that week.`;

    return {
        detail:
            period === undefined || fastest === undefined
                ? counts
                : `${counts} ${fastest.artist.name} grew ${period.growth.length === 2 ? "faster" : "the fastest"} from ${formatPeriod(period)}: ${formatGrowth(fastest.percent).toLowerCase()}.`,
        headline: `${winner.name} passed ${loser.name} in ${DateUtils.formatLongMonth(time)}`,
    };
};

const describeGrowth = (
    artists: ComparedArtist[],
    period: GrowthPeriod
): Omit<Comparison, "growth"> => {
    const { end, growth } = period;
    const [fastest, next] = growth;

    // Artists who stopped being recorded grew. They aren't "growing".
    const verb = isRecent(end) ? "is growing" : "grew";

    if (artists.length > 2) {
        return {
            detail: `${formatGrowth(fastest.percent)} from ${formatPeriod(period)}. ${next.artist.name} came next: ${formatGrowth(next.percent).toLowerCase()}.`,
            headline: `${fastest.artist.name} ${verb} the fastest`,
        };
    }

    const ratio = fastest.percent / next.percent;
    const speed =
        next.percent >= 1 && ratio >= 1.5
            ? `${NumberUtils.formatRatio(ratio)}× as fast as`
            : "faster than";

    return {
        detail: `From ${formatPeriod(period)}, ${formatGained(fastest)} and ${formatGained(next)}.`,
        headline: `${fastest.artist.name} ${verb} ${speed} ${next.artist.name}`,
    };
};

const formatPeriod = (period: GrowthPeriod): string =>
    `${DateUtils.formatLongMonth(period.start)} to ${DateUtils.formatLongMonth(period.end)}`;

const formatGained = (growth: SharedGrowth): string =>
    `${growth.artist.name} ${growth.gained < 0 ? "lost" : "gained"} ${NumberUtils.formatApproximate(Math.abs(growth.gained))} followers`;

export { compareArtists, formatGrowth };
export type { Comparison };
