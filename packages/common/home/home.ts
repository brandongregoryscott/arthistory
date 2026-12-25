import { isEmpty, orderBy } from "lodash-es";
import type { Story, StoryKind } from "../artist-history/index.js";
import type { CurvePoint } from "../curve/index.js";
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

type ShelfRule = {
    isEligible: (artist: ArtistStories, story: Story) => boolean;
    kind: StoryKind;
};

const ARTISTS_PER_SHELF = 4;

/** Percentages and multiples favor tiny starting counts, so older stories need a real audience. */
const MIN_SHELF_FOLLOWERS = 1_000_000;

const MIN_YEAR_PERCENT = 25;

const NEW_ARTIST_MS = 90 * DAY_MS;

/** Rarest story first, so an artist with several lands on the shelf that's hardest to fill. */
const SHELF_RULES: ShelfRule[] = [
    { isEligible: (artist) => isRecent(artist.time), kind: "surge" },
    { isEligible: (artist) => isRecent(artist.time), kind: "milestone" },
    {
        isEligible: (artist, story) =>
            artist.followers >= MIN_SHELF_FOLLOWERS &&
            story.size >= MIN_YEAR_PERCENT,
        kind: "year",
    },
    {
        isEligible: (artist) => artist.followers >= MIN_SHELF_FOLLOWERS,
        kind: "climb",
    },
    {
        // Everyone has this fallback story, but only recent arrivals are new.
        isEligible: (artist) =>
            isRecent(artist.time) &&
            artist.time - artist.firstTime < NEW_ARTIST_MS,
        kind: "steady",
    },
];

/** Each artist appears once. Shelves nobody qualifies for are left out. */
const selectHome = (artists: ArtistStories[]): HomeSelection => {
    const [featured = null] = rankByStory(
        artists
            .filter((artist) => isRecent(artist.time))
            .flatMap((artist) =>
                artist.stories
                    .slice(0, 1)
                    .map((story) => toSelected(artist, story))
            )
    );
    const used = new Set(featured === null ? [] : [featured.id]);
    const shelves = SHELF_RULES.map((rule) => {
        const { isEligible, kind } = rule;
        const selected = rankByStory(
            artists
                .filter((artist) => !used.has(artist.id))
                .flatMap((artist) =>
                    artist.stories
                        .filter(
                            (story) =>
                                story.kind === kind && isEligible(artist, story)
                        )
                        .map((story) => toSelected(artist, story))
                )
        ).slice(0, ARTISTS_PER_SHELF);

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

const toSelected = (artist: ArtistStories, story: Story): SelectedArtist => {
    const { followers, id, name, slug, time } = artist;

    return { followers, id, name, slug, story, time };
};

const rankByStory = (artists: SelectedArtist[]): SelectedArtist[] =>
    orderBy(artists, ["story.score", "story.size"], ["desc", "desc"]);

export { getHomeArtists, MIN_SHELF_FOLLOWERS, selectHome };
export type { ArtistCover, ArtistStories, Home, HomeSelection, Shelf };
