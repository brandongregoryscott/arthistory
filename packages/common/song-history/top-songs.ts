import type { Song, SongHistoryObservation } from "../api/types/index.js";
import type { Reading } from "../readings/index.js";
import { getLatestWeeklyChange } from "../readings/index.js";

type TopSong = {
    /** First seen in the newest list, so there's no earlier count to compare. */
    isNew: boolean;
    totalPlays: number | undefined;
    weeklyPlays: number | undefined;
} & Song;

type TopSongs = {
    songs: TopSong[];
    /** When the newest list was captured, in epoch milliseconds. */
    time: number;
};

/** Songs on the artist's newest list, fastest-growing first. */
const getTopSongs = (
    observations: SongHistoryObservation[]
): TopSongs | undefined => {
    const [newest] = [...observations].sort((a, b) =>
        b.timestamp.localeCompare(a.timestamp)
    );

    if (newest === undefined) {
        return undefined;
    }

    const earlier = observations.filter(
        (observation) => observation.timestamp !== newest.timestamp
    );
    const songs = observations
        .filter((observation) => observation.timestamp === newest.timestamp)
        .map((current): TopSong => {
            const { name, spotifyId } = current;
            const history = earlier.filter(
                (observation) => observation.spotifyId === spotifyId
            );
            const readings = toPlayReadings([...history, current]);
            const change = getLatestWeeklyChange(readings);
            const totalPlays = getPublishedPlays(current);

            return {
                isNew: earlier.length > 0 && history.length === 0,
                name,
                spotifyId,
                totalPlays,
                // Spotify occasionally corrects totals downwards, which isn't negative listening.
                weeklyPlays:
                    totalPlays === undefined ||
                    change === undefined ||
                    change < 0
                        ? undefined
                        : Math.round(change),
            };
        })
        .sort((a, b) => {
            const weeklyPlays = (b.weeklyPlays ?? -1) - (a.weeklyPlays ?? -1);

            return weeklyPlays !== 0
                ? weeklyPlays
                : (b.totalPlays ?? -1) - (a.totalPlays ?? -1);
        });

    return { songs, time: Date.parse(newest.capturedAt) };
};

const toPlayReadings = (observations: SongHistoryObservation[]): Reading[] =>
    observations
        .flatMap((observation) => {
            const value = getPublishedPlays(observation);

            return value === undefined
                ? []
                : [{ time: Date.parse(observation.capturedAt), value }];
        })
        .sort((a, b) => a.time - b.time);

/** Artist pages report 0 for songs too small to have a public count. */
const getPublishedPlays = (
    observation: SongHistoryObservation
): number | undefined => {
    const { listenCount } = observation;

    return listenCount === null || listenCount === 0 ? undefined : listenCount;
};

export { getTopSongs };
export type { TopSong, TopSongs };
