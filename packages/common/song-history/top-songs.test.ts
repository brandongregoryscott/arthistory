import { describe, expect, it } from "vitest";
import type { SongHistoryObservation } from "../api/types/index.js";
import { DAY_MS, WEEK_MS } from "../readings/index.js";
import { getTopSongs } from "./top-songs.js";

const START = Date.UTC(2026, 10, 23);

const observe = (
    name: string,
    week: number,
    listenCount: null | number
): SongHistoryObservation => {
    const timestamp = new Date(START + week * WEEK_MS).toISOString();

    return {
        capturedAt: timestamp,
        listenCount,
        name,
        spotifyId: name,
        timestamp,
    };
};

describe("getTopSongs", () => {
    it("has nothing to show without observations", () => {
        expect(getTopSongs([])).toBeUndefined();
    });

    it("ranks the newest list by plays gained rather than total plays", () => {
        const result = getTopSongs([
            observe("Harvey", 1, 210),
            observe("Treehouse", 0, 500),
            observe("Harvey", 0, 200),
            observe("Treehouse", 1, 505),
        ]);

        expect(result).toStrictEqual({
            songs: [
                {
                    isNew: false,
                    name: "Harvey",
                    spotifyId: "Harvey",
                    totalPlays: 210,
                    weeklyPlays: 10,
                },
                {
                    isNew: false,
                    name: "Treehouse",
                    spotifyId: "Treehouse",
                    totalPlays: 505,
                    weeklyPlays: 5,
                },
            ],
            time: START + WEEK_MS,
        });
    });

    it("drops songs that left the list and marks ones that just joined", () => {
        const result = getTopSongs([
            observe("Inside Out", 0, 400),
            observe("Stratosphere", 0, 20),
            observe("Inside Out", 1, 410),
            observe("Orbitron", 1, 60),
        ]);

        expect(
            result?.songs.map((song) => [
                song.name,
                song.isNew,
                song.weeklyPlays,
            ])
        ).toStrictEqual([
            ["Inside Out", false, 10],
            ["Orbitron", true, undefined],
        ]);
    });

    it("marks nothing as new on the first capture", () => {
        const result = getTopSongs([observe("Inside Out", 0, 400)]);

        expect(result?.songs[0]).toMatchObject({
            isNew: false,
            weeklyPlays: undefined,
        });
    });

    it("doesn't report plays across a gap as one week", () => {
        const result = getTopSongs([
            observe("Harvey", 0, 200),
            observe("Harvey", 1, 210),
            observe("Harvey", 40, 900),
        ]);

        expect(result?.songs[0]?.weeklyPlays).toBeUndefined();
    });

    it("scales an uneven step to a week", () => {
        const late = observe("Harvey", 1, 240);
        const result = getTopSongs([
            observe("Harvey", 0, 200),
            {
                ...late,
                capturedAt: new Date(START + 14 * DAY_MS).toISOString(),
            },
        ]);

        expect(result?.songs[0]?.weeklyPlays).toBe(20);
    });

    it("treats zero and missing counts as unpublished, including when a count first appears", () => {
        const result = getTopSongs([
            observe("Dog Wedding", 0, 0),
            observe("Dog Wedding", 1, 0),
            observe("Groceries", 0, 0),
            observe("Groceries", 1, 1032),
            observe("Shipwreck", 0, 5532),
            observe("Shipwreck", 1, null),
        ]);

        expect(
            result?.songs.map((song) => [
                song.name,
                song.totalPlays,
                song.weeklyPlays,
            ])
        ).toStrictEqual([
            ["Groceries", 1032, undefined],
            ["Dog Wedding", undefined, undefined],
            ["Shipwreck", undefined, undefined],
        ]);
    });

    it("keeps an unchanged count apart from a downward correction", () => {
        const result = getTopSongs([
            observe("Groceries", 0, 1033),
            observe("Groceries", 1, 1033),
            observe("Renovations", 0, 2000),
            observe("Renovations", 1, 1990),
        ]);

        expect(result?.songs.map((song) => song.weeklyPlays)).toStrictEqual([
            0,
            undefined,
        ]);
    });
});
