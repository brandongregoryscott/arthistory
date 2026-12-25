import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ComparedArtist } from "./comparison.js";
import { WEEK_MS, WEEKLY_START } from "../readings/index.js";
import { compareArtists, formatGrowth } from "./comparison.js";

type HistoryOptions = {
    from: number;
    /** Weeks after weekly collection began. */
    start?: number;
    to: number;
    weeks?: number;
};

const YEAR = 52;

/** A weekly history that changes by the same amount each week. */
const artist = (name: string, options: HistoryOptions): ComparedArtist => {
    const { from, start = 0, to, weeks = YEAR } = options;

    return {
        id: name,
        name,
        points: Array.from({ length: weeks + 1 }, (_item, week) => ({
            followers: from + ((to - from) * week) / weeks,
            monthlyListeners: null,
            popularity: null,
            time: WEEKLY_START + (start + week) * WEEK_MS,
        })),
    };
};

const getNames = (artists: ComparedArtist[]) =>
    compareArtists(artists).growth.map((growth) => growth.artist.name);

describe("comparison", () => {
    beforeEach(() => {
        vi.useFakeTimers({ now: WEEKLY_START + YEAR * WEEK_MS });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("asks for artists until there are two with readings", () => {
        const duster = artist("Duster", { from: 100, to: 200 });

        expect(compareArtists([]).headline).toBe("Who should we compare?");
        expect(
            compareArtists([duster, { id: "new", name: "New", points: [] }])
                .headline
        ).toBe("Who should Duster go up against?");
    });

    it("says how much faster one of two artists is growing", () => {
        const comparison = compareArtists([
            artist("Duster", { from: 1000, to: 1500 }),
            artist("Alex G", { from: 2000, to: 5000 }),
        ]);

        expect(comparison.headline).toBe(
            "Alex G is growing 3.0× as fast as Duster"
        );
        expect(comparison.detail).toBe(
            "From April 2024 to March 2025, Alex G gained 3,000 followers and Duster gained 500 followers."
        );
    });

    it("doesn't use a multiple when the other artist barely grew or shrank", () => {
        const alex = artist("Alex G", { from: 2000, to: 5000 });

        expect(
            compareArtists([alex, artist("Duster", { from: 1000, to: 900 })])
        ).toMatchObject({
            detail: "From April 2024 to March 2025, Alex G gained 3,000 followers and Duster lost 100 followers.",
            headline: "Alex G is growing faster than Duster",
        });
    });

    it("uses the past tense once an artist's readings stop", () => {
        vi.setSystemTime(WEEKLY_START + 2 * YEAR * WEEK_MS);

        expect(
            compareArtists([
                artist("Alex G", { from: 2000, to: 5000, weeks: 2 * YEAR }),
                artist("Djo", { from: 100, to: 400 }),
                artist("Duster", { from: 1000, to: 1500 }),
            ]).headline
        ).toBe("Djo grew the fastest");
    });

    it("only measures growth over dates everyone shares", () => {
        const { growth } = compareArtists([
            artist("Alex G", { from: 1000, to: 2000 }),
            artist("KATSEYE", { from: 100, start: 26, to: 110, weeks: 26 }),
        ]);

        // Alex G doubled over the year, but was already at 1,500 when KATSEYE's readings begin.
        expect(growth.map((shared) => Math.round(shared.percent))).toEqual([
            33, 10,
        ]);
    });

    it("leaves out short histories instead of shrinking the period", () => {
        expect(
            getNames([
                artist("Alex G", { from: 2000, to: 5000 }),
                artist("Volena", { from: 10, start: 48, to: 500, weeks: 4 }),
                artist("Duster", { from: 1000, to: 1500 }),
            ])
        ).toEqual(["Alex G", "Duster"]);
    });

    it("only compares size when the readings don't overlap", () => {
        const comparison = compareArtists([
            artist("Djo", { from: 100, to: 200, weeks: 20 }),
            artist("Alex G", { from: 2000, start: 30, to: 5000, weeks: 20 }),
        ]);

        expect(comparison.growth).toEqual([]);
        expect(comparison.headline).toBe("Alex G has the bigger following");
    });

    it("ignores readings from before weekly collection", () => {
        const duster = artist("Duster", { from: 1000, to: 1500 });
        const early = duster.points.slice(0, 1).map((point) => ({
            ...point,
            followers: 1,
            time: Date.UTC(2020, 0, 1),
        }));
        const alex = artist("Alex G", { from: 2000, to: 5000 });

        expect(
            compareArtists([
                {
                    ...duster,
                    points: [...early, ...duster.points],
                },
                alex,
            ])
        ).toMatchObject({
            headline: "Alex G is growing 3.0× as fast as Duster",
        });
    });

    it("leads with one artist passing another", () => {
        const comparison = compareArtists([
            artist("Djo", { from: 2000, to: 2520 }),
            artist("The Marías", { from: 1000, to: 4120 }),
        ]);

        expect(comparison.headline).toBe(
            "The Marías passed Djo in August 2024"
        );
        expect(comparison.detail).toBe(
            "They had 2,260 and 2,210 followers that week. The Marías grew faster from April 2024 to March 2025: up 312%."
        );
    });

    it("doesn't date an overtake that happened while nobody was recording", () => {
        const withGap = (compared: ComparedArtist): ComparedArtist => ({
            ...compared,
            points: compared.points.filter(
                (_item, week) => week < 15 || week > 30
            ),
        });

        expect(
            compareArtists([
                withGap(artist("Djo", { from: 2000, to: 2520 })),
                withGap(artist("The Marías", { from: 1000, to: 4120 })),
            ]).headline
        ).toBe("The Marías is growing 12× as fast as Djo");
    });

    it("describes growth in either direction", () => {
        expect(formatGrowth(156.8)).toBe("Up 157%");
        expect(formatGrowth(-12)).toBe("Down 12%");
        expect(formatGrowth(0.2)).toBe("No real change");
    });
});
