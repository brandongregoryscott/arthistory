import { maxBy } from "lodash-es";
import type { HistoryPoint } from "../artist-history/index.js";
import type { ComparedArtist } from "./compared-artist.js";
import { getWeeklyPoints } from "../artist-history/index.js";
import { MAX_STEP_MS } from "../readings/index.js";

type Overtake = {
    loser: ComparedArtist;
    loserFollowers: number;
    time: number;
    winner: ComparedArtist;
    winnerFollowers: number;
};

/** The last time one artist passed another while both were being recorded, if they're still ahead. */
const getLatestOvertake = (artists: ComparedArtist[]): Overtake | undefined => {
    const overtakes = artists.flatMap((winner) =>
        artists
            .filter(
                (loser) =>
                    loser !== winner &&
                    getFollowers(winner) > getFollowers(loser)
            )
            .flatMap((loser) => getOvertakes(winner, loser))
    );

    return maxBy(overtakes, "time");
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

const getFollowers = (artist: ComparedArtist): number =>
    artist.points.at(-1)?.followers ?? 0;

export { getFollowers, getLatestOvertake };
export type { Overtake };
