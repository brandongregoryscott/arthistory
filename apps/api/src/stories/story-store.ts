import type {
    ArtistStories,
    CurvePoint,
    Home,
    HomeSelection,
    Story,
} from "@repo/common";
import { getHomeArtists, MIN_SHELF_FOLLOWERS } from "@repo/common";
import { isEmpty } from "lodash-es";
import type { PocketbaseClient } from "../storage/pocketbase-client";
import { PAGE_SIZE } from "../storage/pocketbase-client";

type StoryStoreOptions = {
    client: PocketbaseClient;
};

/** An artist whose saved stories are missing or out of date. */
type DueArtist = {
    recordId: string;
    spotifyId: string;
    /** The row to replace, if there is one. */
    storiesId: string | undefined;
};

type SaveStoriesOptions = {
    artist: DueArtist;
    computedAt: number;
    curve: CurvePoint[];
    stories: Story[];
    /** Undefined for an artist with no usable readings. */
    summary:
        Pick<ArtistStories, "firstTime" | "followers" | "time"> | undefined;
};

type DueArtistRecord = {
    /** One row, not a list, because the collection allows one per artist. */
    expand?: { artist_stories_via_artist?: { id: string } };
    id: string;
    spotifyId: string;
};

type StoriesRecord = {
    artist: string;
    capturedAt: string;
    curve: CurvePoint[];
    expand: {
        artist: { displayName: string; slug?: string; spotifyId: string };
    };
    firstCapturedAt: string;
    followers: number;
    id: string;
    stories: Story[];
};

/** Raise this when the story or curve rules change, so every artist is worked out again. */
const RULES_VERSION = 1;

class StoryStore {
    readonly #client: PocketbaseClient;

    constructor(options: StoryStoreOptions) {
        this.#client = options.client;
    }

    /** Fills in the curves, which are left out of `listCandidates` to keep it small. */
    async addCurves(selection: HomeSelection): Promise<Home> {
        const ids = getHomeArtists(selection).map((artist) => artist.id);

        if (isEmpty(ids)) {
            return { featured: null, shelves: [] };
        }

        const { items } = await this.#client.run((pb) =>
            pb
                .collection("artist_stories")
                .getList<StoriesRecord>(1, ids.length, {
                    expand: "artist",
                    fields: "curve,expand.artist.spotifyId",
                    filter: ids
                        .map((id) =>
                            pb.filter("artist.spotifyId = {:id}", { id })
                        )
                        .join(" || "),
                    skipTotal: true,
                })
        );
        const curves = new Map(
            items.map((record) => [
                record.expand.artist.spotifyId,
                record.curve,
            ])
        );

        const addCurve = <TArtist extends { id: string }>(artist: TArtist) => ({
            ...artist,
            curve: curves.get(artist.id) ?? [],
        });

        const { featured, shelves } = selection;

        return {
            featured: featured === null ? null : addCurve(featured),
            shelves: shelves.map((shelf) => ({
                ...shelf,
                artists: shelf.artists.map(addCurve),
            })),
        };
    }

    /** Artists big enough, or updated recently enough, for a place on the home page. */
    async listCandidates(updatedSince: number): Promise<ArtistStories[]> {
        const candidates: ArtistStories[] = [];
        let cursor = "";

        while (true) {
            const { items } = await this.#client.run((pb) =>
                pb
                    .collection("artist_stories")
                    .getList<StoriesRecord>(1, PAGE_SIZE, {
                        expand: "artist",
                        fields: "id,stories,followers,firstCapturedAt,capturedAt,expand.artist.spotifyId,expand.artist.slug,expand.artist.displayName",
                        filter: pb.filter(
                            "id > {:cursor} && (followers >= {:followers} || capturedAt >= {:since})",
                            {
                                cursor,
                                followers: MIN_SHELF_FOLLOWERS,
                                since: new Date(updatedSince),
                            }
                        ),
                        skipTotal: true,
                        sort: "id",
                    })
            );

            for (const record of items) {
                const { displayName, slug, spotifyId } = record.expand.artist;

                cursor = record.id;
                candidates.push({
                    firstTime: Date.parse(record.firstCapturedAt),
                    followers: record.followers,
                    id: spotifyId,
                    name: displayName,
                    slug: isEmpty(slug) ? undefined : slug,
                    stories: record.stories,
                    time: Date.parse(record.capturedAt),
                });
            }

            if (items.length < PAGE_SIZE) {
                return candidates;
            }
        }
    }

    /** Named artists that are new, were synced since, or were worked out with older rules. */
    async listDue(cursor: string): Promise<DueArtist[]> {
        const { items } = await this.#client.run((pb) =>
            pb.collection("artists").getList<DueArtistRecord>(1, PAGE_SIZE, {
                expand: "artist_stories_via_artist",
                fields: "id,spotifyId,expand.artist_stories_via_artist.id",
                filter: pb.filter(
                    // An artist without a row has no version, so the first check finds them too.
                    "id > {:cursor} && displayName != '' && (artist_stories_via_artist.rulesVersion != {:version} || artist_stories_via_artist.computedAt < lastSuccessAt)",
                    { cursor, version: RULES_VERSION }
                ),
                skipTotal: true,
                sort: "id",
            })
        );

        return items.map((record) => ({
            recordId: record.id,
            spotifyId: record.spotifyId,
            storiesId: record.expand?.artist_stories_via_artist?.id,
        }));
    }

    async save(options: SaveStoriesOptions): Promise<void> {
        const { artist, computedAt, curve, stories, summary } = options;
        const row = {
            artist: artist.recordId,
            capturedAt: toIsoString(summary?.time),
            computedAt: toIsoString(computedAt),
            curve,
            firstCapturedAt: toIsoString(summary?.firstTime),
            followers: summary?.followers ?? 0,
            rulesVersion: RULES_VERSION,
            stories,
        };

        await this.#client.run((pb) => {
            const collection = pb.collection("artist_stories");

            return artist.storiesId === undefined
                ? collection.create(row)
                : collection.update(artist.storiesId, row);
        });
    }
}

const toIsoString = (time: number | undefined): string =>
    time === undefined ? "" : new Date(time).toISOString();

export { StoryStore };
export type { DueArtist, SaveStoriesOptions };
