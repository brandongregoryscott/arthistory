import { range, sortBy } from "lodash-es";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Story, StoryKind } from "../artist-history/index.js";
import type { ArtistStories } from "./home.js";
import { DAY_MS, WEEK_MS } from "../readings/index.js";
import { getHomeArtists, selectHome } from "./home.js";

const NOW = Date.UTC(2026, 11, 24);

const LAST_WEEK = NOW - WEEK_MS;

const ARCHIVED = Date.UTC(2026, 0, 12);

/** Just short of the audience the home page asks for. */
const SMALL_FOLLOWERS = 999_999;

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

const getShelves = (artists: ArtistStories[]) =>
    selectHome(artists).shelves.map((shelf) => [
        shelf.kind,
        ...shelf.artists.map((selected) => selected.id),
    ]);

const getFeaturedByDay = (artists: ArtistStories[], days: number) =>
    range(days).map((day) => {
        vi.setSystemTime(NOW + day * DAY_MS);

        return selectHome(artists).featured;
    });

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

        it("only features artists with recent numbers", () => {
            const home = selectHome([
                artist("archived", [story("climb", 9)]),
                artist("live", [story("climb", 2)], { time: LAST_WEEK }),
            ]);

            expect(home.featured?.id).toBe("live");
            expect(getHomeArtists(home).map((shown) => shown.id)).toStrictEqual(
                ["live", "archived"]
            );
        });

        it("gives everyone in the pool a turn, one a day", () => {
            const artists = range(30).map((index) =>
                artist(`live-${index}`, [story("climb", 1.6, index)], {
                    time: NOW + 365 * DAY_MS,
                })
            );
            const days = range(365).map((day) => {
                vi.setSystemTime(NOW + day * DAY_MS);

                const morning = selectHome(artists).featured?.id;

                vi.setSystemTime(NOW + (day + 1) * DAY_MS - 1);
                expect(selectHome(artists).featured?.id).toBe(morning);

                return morning;
            });

            expect(new Set(days).size).toBe(30);
        });

        it("features news ahead of growth once there is enough of it", () => {
            const climbers = range(20).map((index) =>
                artist(`climb-${index}`, [story("climb", 9)], {
                    time: LAST_WEEK,
                })
            );
            // Their climb scores higher, but the milestone is what's new.
            const news = range(30).map((index) =>
                artist(
                    `news-${index}`,
                    [story("climb", 9), story("milestone")],
                    { time: LAST_WEEK }
                )
            );

            const getKinds = (artists: ArtistStories[]) =>
                new Set(
                    getFeaturedByDay(artists, 14).map(
                        (featured) => featured?.story.kind
                    )
                );

            expect(getKinds([...climbers, ...news])).toStrictEqual(
                new Set(["milestone"])
            );
            expect(getKinds([...climbers, ...news.slice(0, 1)])).toContain(
                "climb"
            );
        });

        it("mixes years with climbs, though climbs score higher", () => {
            const artists = range(20).flatMap((index) => [
                artist(`climb-${index}`, [story("climb", 1.6)], {
                    time: NOW,
                }),
                artist(`year-${index}`, [story("year", 0.9)], { time: NOW }),
            ]);
            const kinds = getFeaturedByDay(artists, 14).map(
                (featured) => featured?.story.kind
            );

            expect(new Set(kinds)).toStrictEqual(new Set(["climb", "year"]));
        });

        it("features a small artist only when nobody bigger qualifies", () => {
            const small = artist("small", [story("milestone", 9)], {
                followers: SMALL_FOLLOWERS,
                time: LAST_WEEK,
            });
            const big = artist("big", [story("climb")], { time: LAST_WEEK });

            expect(selectHome([small, big]).featured?.id).toBe("big");
            expect(selectHome([small]).featured?.id).toBe("small");
        });

        it("keeps old numbers off the shelves about recent events", () => {
            const events = [story("surge"), story("milestone")];

            expect(getShelves([artist("archived", events)])).toStrictEqual([]);
            expect(
                getShelves([
                    artist("lead", [story("climb")], { time: LAST_WEEK }),
                    artist("live", events, {
                        followers: SMALL_FOLLOWERS,
                        time: LAST_WEEK,
                    }),
                ])
            ).toStrictEqual([["surge", "live"]]);
        });

        it("needs a real audience for growth measured against the past", () => {
            const small = { followers: SMALL_FOLLOWERS };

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
            const surging = range(5).map((size) =>
                artist(`surge-${size}`, [story("surge", 1, size)], {
                    followers: SMALL_FOLLOWERS,
                    time: LAST_WEEK,
                })
            );

            expect(
                getShelves([
                    artist("lead", [story("climb")], { time: LAST_WEEK }),
                    artist("both", [story("climb", 9), story("year")]),
                    ...surging,
                ])
            ).toStrictEqual([
                ["surge", "surge-4", "surge-3", "surge-2", "surge-1"],
                ["year", "both"],
            ]);
        });

        it("rotates growth shelves through the twenty best, still best first", () => {
            const climbers = range(25).map((size) =>
                artist(`climb-${size}`, [story("climb", 1, size)])
            );
            const seen = new Set<number>();

            for (const day of range(60)) {
                vi.setSystemTime(NOW + day * DAY_MS);

                const sizes = selectHome(climbers).shelves.flatMap((shelf) =>
                    shelf.artists.map((selected) => selected.story.size)
                );

                expect(sizes).toHaveLength(4);
                expect(sizes).toStrictEqual(sortBy(sizes).toReversed());

                for (const size of sizes) {
                    seen.add(size);
                }
            }

            expect(seen).toStrictEqual(new Set(range(5, 25)));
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
});
