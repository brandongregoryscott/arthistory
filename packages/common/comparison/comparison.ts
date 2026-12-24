import type { HistoryPoint } from "../artist-history/index.js";
import {
    formatApproximate,
    formatLongMonth,
    formatNumber,
    formatRatio,
    getWeeklyPoints,
} from "../artist-history/index.js";
import { DAY_MS, isRecent, MAX_STEP_MS } from "../readings/index.js";

/** `points` are oldest first. */
type ComparedArtist = {
    id: string;
    name: string;
    points: HistoryPoint[];
};

/** One artist's change over the dates every compared artist shares. */
type SharedGrowth = {
    artist: ComparedArtist;
    gained: number;
    percent: number;
};

type Comparison = {
    detail: string;
    /** Fastest first. Artists without enough shared dates are left out. */
    growth: SharedGrowth[];
    headline: string;
};

type GrowthPeriod = {
    end: number;
    /** Fastest first. */
    growth: [SharedGrowth, SharedGrowth, ...SharedGrowth[]];
    start: number;
};

type Overtake = {
    loser: ComparedArtist;
    loserFollowers: number;
    time: number;
    winner: ComparedArtist;
    winnerFollowers: number;
};

/** Growth over less than this says more about timing than about the artists. */
const MIN_SHARED_MS = 90 * DAY_MS;

/** Turns any set of histories into one headline that their readings support. */
const compareArtists = (artists: ComparedArtist[]): Comparison => {
    const recorded = artists.filter((artist) => artist.points.length > 0);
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
            detail: `${formatNumber(latest.followers)} followers in ${formatLongMonth(latest.time)}.`,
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

    const [biggest = first] = [...recorded].sort(
        (a, b) => getFollowers(b) - getFollowers(a)
    );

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

    return `${percent > 0 ? "Up" : "Down"} ${formatNumber(Math.abs(percent))}%`;
};

/** Artists with a short history sit out, rather than shrinking the period for everyone. */
const getSharedGrowth = (
    artists: ComparedArtist[]
): GrowthPeriod | undefined => {
    const histories = artists.flatMap((artist) => {
        const points = getWeeklyPoints(artist.points);
        const [first] = points;
        const latest = points.at(-1);

        return first === undefined ||
            latest === undefined ||
            latest.time - first.time < MIN_SHARED_MS
            ? []
            : [{ artist, end: latest.time, points, start: first.time }];
    });
    const start = Math.max(...histories.map((history) => history.start));
    const end = Math.min(...histories.map((history) => history.end));

    if (histories.length < 2 || end - start < MIN_SHARED_MS) {
        return undefined;
    }

    const [fastest, next, ...others] = histories
        .flatMap((history) => {
            const { artist, points } = history;
            const from = getNearest(points, start);
            const to = getNearest(points, end);

            // Growth from nothing has no percentage.
            if (
                from === undefined ||
                to === undefined ||
                from.followers === 0
            ) {
                return [];
            }

            const gained = to.followers - from.followers;

            return [
                { artist, gained, percent: (gained / from.followers) * 100 },
            ];
        })
        .sort((a, b) => b.percent - a.percent);

    if (fastest === undefined || next === undefined) {
        return undefined;
    }

    return { end, growth: [fastest, next, ...others], start };
};

/** The last time one artist passed another while both were being recorded, if they're still ahead. */
const getLatestOvertake = (artists: ComparedArtist[]): Overtake | undefined => {
    const [latest] = artists
        .flatMap((winner) =>
            artists
                .filter(
                    (loser) =>
                        loser !== winner &&
                        getFollowers(winner) > getFollowers(loser)
                )
                .flatMap((loser) => getOvertakes(winner, loser))
        )
        .sort((a, b) => b.time - a.time);

    return latest;
};

const getOvertakes = (
    winner: ComparedArtist,
    loser: ComparedArtist
): Overtake[] => {
    const shared = getWeeklyPoints(winner.points).flatMap((point) => {
        const loserFollowers = getFollowersAt(loser.points, point.time);

        return loserFollowers === undefined
            ? []
            : [
                  {
                      loser,
                      loserFollowers,
                      time: point.time,
                      winner,
                      winnerFollowers: point.followers,
                  },
              ];
    });

    return shared.filter((current, index) => {
        const previous = shared[index - 1];

        return (
            previous !== undefined &&
            current.time - previous.time <= MAX_STEP_MS &&
            previous.winnerFollowers <= previous.loserFollowers &&
            current.winnerFollowers > current.loserFollowers
        );
    });
};

const describeOvertake = (
    overtake: Overtake,
    period: GrowthPeriod | undefined
): Omit<Comparison, "growth"> => {
    const { loser, loserFollowers, time, winner, winnerFollowers } = overtake;
    const [fastest] = period?.growth ?? [];
    const counts = `They had ${formatNumber(winnerFollowers)} and ${formatNumber(loserFollowers)} followers that week.`;

    return {
        detail:
            period === undefined || fastest === undefined
                ? counts
                : `${counts} ${fastest.artist.name} grew ${period.growth.length === 2 ? "faster" : "the fastest"} from ${formatPeriod(period)}: ${formatGrowth(fastest.percent).toLowerCase()}.`,
        headline: `${winner.name} passed ${loser.name} in ${formatLongMonth(time)}`,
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
            ? `${formatRatio(ratio)}× as fast as`
            : "faster than";

    return {
        detail: `From ${formatPeriod(period)}, ${formatGained(fastest)} and ${formatGained(next)}.`,
        headline: `${fastest.artist.name} ${verb} ${speed} ${next.artist.name}`,
    };
};

/** Followers on a date, or undefined during a stretch nobody recorded. */
const getFollowersAt = (
    points: HistoryPoint[],
    time: number
): number | undefined => {
    const index = points.findIndex((point) => point.time >= time);
    const after = points[index];
    const before = points[index - 1];

    if (after?.time === time) {
        return after.followers;
    }

    if (
        after === undefined ||
        before === undefined ||
        after.time - before.time > MAX_STEP_MS
    ) {
        return undefined;
    }

    const progress = (time - before.time) / (after.time - before.time);

    return before.followers + progress * (after.followers - before.followers);
};

const getNearest = (
    points: HistoryPoint[],
    time: number
): HistoryPoint | undefined => {
    const [nearest] = [...points].sort(
        (a, b) => Math.abs(a.time - time) - Math.abs(b.time - time)
    );

    return nearest;
};

const getFollowers = (artist: ComparedArtist): number =>
    artist.points.at(-1)?.followers ?? 0;

const formatPeriod = (period: GrowthPeriod): string =>
    `${formatLongMonth(period.start)} to ${formatLongMonth(period.end)}`;

const formatGained = (growth: SharedGrowth): string =>
    `${growth.artist.name} ${growth.gained < 0 ? "lost" : "gained"} ${formatApproximate(Math.abs(growth.gained))} followers`;

export { compareArtists, formatGrowth };
export type { ComparedArtist, Comparison, SharedGrowth };
