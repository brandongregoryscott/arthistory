import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
    HistoryPoint,
    Story,
    StoryKind,
} from "../artist-history/index.js";
import type { ArtistStories } from "./home.js";
import { DAY_MS, WEEK_MS } from "../readings/index.js";
import { getCurve } from "./curve.js";
import { getHomeArtists, selectHome } from "./home.js";

const NOW = Date.UTC(2026, 11, 24);

const LAST_WEEK = NOW - WEEK_MS;

const ARCHIVED = Date.UTC(2026, 0, 12);

const story = (kind: StoryKind, score = 1, size = 100): Story => ({
    detail: "",
    headline: kind,
    kind,
    score,
    size,
});

const artist = (
    id: string,
    stories: Story[],
    overrides: Partial<ArtistStories> = {}
): ArtistStories => ({
    firstTime: Date.UTC(2020, 0, 20),
    followers: 2_000_000,
    id,
    name: id,
    stories,
    time: ARCHIVED,
    ...overrides,
});

const point = (time: number, followers: number): HistoryPoint => ({
    followers,
    monthlyListeners: null,
    popularity: null,
    time,
});

const getShelves = (artists: ArtistStories[]) =>
    selectHome(artists).shelves.map((shelf) => [
        shelf.kind,
        ...shelf.artists.map((selected) => selected.id),
    ]);

describe("home", () => {
    beforeEach(() => {
        vi.useFakeTimers({ now: NOW });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    describe("selectHome", () => {
        it("is empty without artists", () => {
            expect(selectHome([])).toStrictEqual({
                featured: null,
                shelves: [],
            });
        });

        it("features the best story from an artist with recent numbers", () => {
            const home = selectHome([
                artist("archived", [story("climb", 9)]),
                artist("quiet", [story("year", 1)], { time: LAST_WEEK }),
                artist("live", [story("climb", 2)], { time: LAST_WEEK }),
            ]);

            expect(home.featured?.id).toBe("live");
            expect(getHomeArtists(home).map((shown) => shown.id)).toStrictEqual(
                ["live", "quiet", "archived"]
            );
        });

        it("keeps old numbers off the shelves about recent events", () => {
            const events = [story("surge"), story("milestone")];

            expect(getShelves([artist("archived", events)])).toStrictEqual([]);
            expect(
                getShelves([
                    artist("lead", [story("surge", 9)], { time: LAST_WEEK }),
                    artist("live", events, { time: LAST_WEEK }),
                ])
            ).toStrictEqual([["surge", "live"]]);
        });

        it("needs a real audience for growth measured against the past", () => {
            const small = { followers: 999_999 };

            expect(
                getShelves([
                    artist("tiny-year", [story("year")], small),
                    artist("tiny-climb", [story("climb")], small),
                    artist("slow", [story("year", 1, 24)]),
                    artist("year", [story("year", 1, 25)]),
                    artist("climb", [story("climb")]),
                ])
            ).toStrictEqual([
                ["year", "year"],
                ["climb", "climb"],
            ]);
        });

        it("shows each artist once, best first, up to four to a shelf", () => {
            const climbers = [1, 2, 3, 4, 5].map((size) =>
                artist(`climb-${size}`, [story("climb", 1, size)])
            );

            expect(
                getShelves([
                    artist("both", [story("climb", 9), story("year")]),
                    ...climbers,
                ])
            ).toStrictEqual([
                ["year", "both"],
                ["climb", "climb-5", "climb-4", "climb-3", "climb-2"],
            ]);
        });

        it("only calls an artist new for their first 90 days", () => {
            const lead = artist("lead", [story("climb", 9)], {
                time: LAST_WEEK,
            });

            const startedAgo = (days: number) => ({
                firstTime: LAST_WEEK - days * DAY_MS,
                followers: 10,
                time: LAST_WEEK,
            });

            expect(
                getShelves([
                    lead,
                    artist("new", [story("steady", 0)], startedAgo(89)),
                    artist("settled", [story("steady", 0)], startedAgo(90)),
                ])
            ).toStrictEqual([["steady", "new"]]);
        });
    });

    describe("getCurve", () => {
        const start = Date.UTC(2024, 3, 8);

        it("starts with weekly collection and scales to the highest count", () => {
            expect(
                getCurve([
                    point(Date.UTC(2020, 0, 20), 1),
                    point(start, 50),
                    point(start + WEEK_MS, 200),
                    point(start + 4 * WEEK_MS, 100),
                ])
            ).toStrictEqual([
                { x: 0, y: 0.25 },
                { x: 0.25, y: 1 },
                { x: 1, y: 0.5 },
            ]);
        });

        it("has no shape without two readings", () => {
            expect(getCurve([])).toStrictEqual([]);
            expect(getCurve([point(start, 5)])).toStrictEqual([]);
            expect(
                getCurve([point(Date.UTC(2020, 0, 20), 1), point(start, 5)])
            ).toStrictEqual([]);
        });

        it("thins long histories but keeps both ends", () => {
            const curve = getCurve(
                Array.from({ length: 300 }, (_, week) =>
                    point(start + week * WEEK_MS, week + 1)
                )
            );

            expect(curve.length).toBeLessThanOrEqual(41);
            expect(curve[0]).toStrictEqual({ x: 0, y: 0.003 });
            expect(curve.at(-1)).toStrictEqual({ x: 1, y: 1 });
        });
    });
});
