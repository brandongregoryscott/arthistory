import { compact, isEmpty, orderBy, sortBy, uniqBy, zip } from "lodash-es";
import type { Story, StoryKind } from "../artist-history/index.js";
import type { CurvePoint } from "../curve/index.js";
import { hash } from "../hash/index.js";
import { DAY_MS, isRecent } from "../readings/index.js";

type HomeOf<TArtist> = {
    /** Null until an artist has recent numbers. */
    featured: null | TArtist;
    shelves: Array<ShelfOf<TArtist>>;
};

/** Everything the home page needs to know about one artist. */
type ArtistStories = {
    /** The oldest reading, in epoch milliseconds. */
    firstTime: number;
    /** At the newest reading. */
    followers: number;
    id: string;
    name: string;
    /** Missing for artists without one. */
    slug?: string;
    stories: Story[];
    /** The newest reading, in epoch milliseconds. */
    time: number;
};

type SelectedArtist = {
    story: Story;
} & Pick<ArtistStories, "followers" | "id" | "name" | "slug" | "time">;

type ArtistCover = {
    curve: CurvePoint[];
} & SelectedArtist;

type ShelfOf<TArtist> = {
    artists: TArtist[];
    kind: StoryKind;
};

type HomeSelection = HomeOf<SelectedArtist>;

type Home = HomeOf<ArtistCover>;

type Shelf = ShelfOf<ArtistCover>;

type StoryPredicate = (artist: ArtistStories, story: Story) => boolean;

type ShelfRule = {
    isEligible: StoryPredicate;
    kind: StoryKind;
    /** How many of the best to choose from each day. Without it, the best are always shown. */
    poolSize?: number;
};

const ARTISTS_PER_SHELF = 4;

/** Percentages and multiples favor tiny starting counts, so older stories need a real audience. */
const MIN_SHELF_FOLLOWERS = 1_000_000;

const MIN_YEAR_PERCENT = 25;

/** Big enough that repeats are rare, small enough that every story is still a strong one. */
const FEATURED_POOL_SIZE = 30;

/** Growth stories barely change from week to week, so their shelves take turns. */
const GROWTH_POOL_SIZE = 20;

const NEWS_KINDS: StoryKind[] = ["surge", "milestone"];

const NEW_ARTIST_MS = 90 * DAY_MS;

/** Rarest story first, so an artist with several lands on the shelf that's hardest to fill. */
const SHELF_RULES: ShelfRule[] = [
    { isEligible: (artist) => isRecent(artist.time), kind: "surge" },
    { isEligible: (artist) => isRecent(artist.time), kind: "milestone" },
    {
        isEligible: (artist, story) => isNotable(artist, story),
        kind: "year",
        poolSize: GROWTH_POOL_SIZE,
    },
    {
        isEligible: (artist, story) => isNotable(artist, story),
        kind: "climb",
        poolSize: GROWTH_POOL_SIZE,
    },
    {
        // Everyone has this fallback story, but only recent arrivals are new.
        isEligible: (artist) =>
            isRecent(artist.time) &&
            artist.time - artist.firstTime < NEW_ARTIST_MS,
        kind: "steady",
    },
];

/**
 * Each artist appears once. Shelves nobody qualifies for are left out. The featured artist and
 * the growth shelves change at midnight UTC.
 */
const selectHome = (artists: ArtistStories[]): HomeSelection => {
    const featured = selectFeatured(artists);
    const used = new Set(featured === null ? [] : [featured.id]);
    const shelves = SHELF_RULES.map((rule) => {
        const { isEligible, kind, poolSize = ARTISTS_PER_SHELF } = rule;
        const pool = rankStories(
            artists.filter((artist) => !used.has(artist.id)),
            (artist, story) => story.kind === kind && isEligible(artist, story)
        ).slice(0, poolSize);
        const selected = pickForToday(pool, ARTISTS_PER_SHELF);

        for (const artist of selected) {
            used.add(artist.id);
        }

        return { artists: selected, kind };
    }).filter((shelf) => !isEmpty(shelf.artists));

    return { featured, shelves };
};

/** Every artist on the page, in the order they appear. */
const getHomeArtists = <TArtist>(home: HomeOf<TArtist>): TArtist[] => [
    ...(home.featured === null ? [] : [home.featured]),
    ...home.shelves.flatMap((shelf) => shelf.artists),
];

/** News comes first, topped up with growth so one big week can't lead the page until it expires. */
const selectFeatured = (artists: ArtistStories[]): null | SelectedArtist => {
    const recent = artists.filter((artist) => isRecent(artist.time));

    const rankKinds = (...kinds: StoryKind[]) =>
        rankStories(
            recent,
            (artist, story) =>
                kinds.includes(story.kind) && isNotable(artist, story)
        );

    // Alternated, because climbs outscore nearly every year and would fill the pool.
    const growth = compact(zip(rankKinds("year"), rankKinds("climb")).flat());
    const pool = uniqBy([...rankKinds(...NEWS_KINDS), ...growth], "id").slice(
        0,
        FEATURED_POOL_SIZE
    );
    const [featured] = pickForToday(pool, 1);

    // With nobody big enough, any recent story is better than an empty page.
    return featured ?? rankStories(recent, () => true)[0] ?? null;
};

/** A big enough audience for the lead or a growth shelf. A year needs real growth too. */
const isNotable: StoryPredicate = (artist, story) =>
    artist.followers >= MIN_SHELF_FOLLOWERS &&
    (story.kind !== "year" || story.size >= MIN_YEAR_PERCENT);

/**
 * Picks the same artists all day, and keeps them in order. Each artist's place in the draw is
 * their own, so someone joining or leaving the pool rarely changes the rest.
 */
const pickForToday = (
    pool: SelectedArtist[],
    count: number
): SelectedArtist[] => {
    const day = Math.floor(Date.now() / DAY_MS);
    const picked = new Set(
        sortBy(pool, (artist) => hash(`${day}:${artist.id}`))
            .slice(0, count)
            .map((artist) => artist.id)
    );

    return pool.filter((artist) => picked.has(artist.id));
};

const toSelected = (artist: ArtistStories, story: Story): SelectedArtist => {
    const { followers, id, name, slug, time } = artist;

    return { followers, id, name, slug, story, time };
};

/** Every matching story, best first. */
const rankStories = (
    artists: ArtistStories[],
    isMatch: StoryPredicate
): SelectedArtist[] =>
    orderBy(
        artists.flatMap((artist) =>
            artist.stories
                .filter((story) => isMatch(artist, story))
                .map((story) => toSelected(artist, story))
        ),
        ["story.score", "story.size"],
        ["desc", "desc"]
    );

export { getHomeArtists, MIN_SHELF_FOLLOWERS, selectHome };
export type { ArtistCover, ArtistStories, Home, HomeSelection, Shelf };
