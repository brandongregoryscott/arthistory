import type { RecordModel } from "pocketbase";
import { ClientResponseError } from "pocketbase";
import type { PocketBaseClient } from "../storage/pocketbase";
import type { ArtistPage } from "./artist-page";
import type { ArtistRecord } from "./artist-search-index";
import { ArtistPageClient, parseSpotifyArtistId } from "./artist-page";
import { ARTIST_RECORD_FIELDS } from "./artist-search-index";

type RegistryOptions = {
    client: PocketBaseClient;
    pages?: Pick<ArtistPageClient, "read">;
};

type RegisteredArtist = ArtistRecord & RecordModel;

type CreateArtistOptions = {
    page: ArtistPage;
    syncEnabled: boolean;
};

class ArtistRegistry {
    readonly #client: PocketBaseClient;

    readonly #pages: Pick<ArtistPageClient, "read">;

    constructor(options: RegistryOptions) {
        const { client, pages = new ArtistPageClient() } = options;

        this.#client = client;
        this.#pages = pages;
    }

    async add(input: string): Promise<RegisteredArtist> {
        const spotifyId = parseSpotifyArtistId(input);
        const existing = await this.#find(spotifyId);

        if (existing != null) {
            return existing;
        }

        const page = await this.#pages.read(spotifyId);

        return this.#create({ page, syncEnabled: false });
    }

    /** Turns on weekly syncing, adding the artist first if they're new. */
    async track(spotifyId: string): Promise<RegisteredArtist> {
        const existing = await this.#find(spotifyId);

        if (existing?.syncEnabled === true) {
            return existing;
        }

        // Checked for stored artists too: a page that can't be read pauses the whole sync job.
        const page = await this.#pages.read(spotifyId);
        const artist =
            existing ?? (await this.#create({ page, syncEnabled: true }));

        if (artist.syncEnabled) {
            return artist;
        }

        const updated = await this.#client.run((pb) =>
            pb.collection("artists").update<RegisteredArtist>(
                artist.id,
                // Artists without a next attempt are first in line.
                { nextAttemptAt: "", syncEnabled: true },
                { fields: ARTIST_RECORD_FIELDS }
            )
        );

        // Saving a name here would mark it as set by the owner, so the sync job does that.
        return {
            ...updated,
            displayName:
                updated.displayName === ""
                    ? page.displayName
                    : updated.displayName,
        };
    }

    async #create(options: CreateArtistOptions): Promise<RegisteredArtist> {
        const { page, syncEnabled } = options;
        const { displayName, spotifyId } = page;

        try {
            return await this.#client.run((pb) =>
                pb.collection("artists").create<RegisteredArtist>(
                    {
                        aliases: [],
                        displayName,
                        metadataSource: "spotify-public-page",
                        metadataUpdatedAt: new Date().toISOString(),
                        searchNames: [],
                        spotifyId,
                        syncEnabled,
                    },
                    { fields: ARTIST_RECORD_FIELDS }
                )
            );
        } catch (error) {
            if (
                error instanceof ClientResponseError &&
                error.status === 400 &&
                error.response.data?.spotifyId?.code === "validation_not_unique"
            ) {
                const raced = await this.#find(spotifyId);

                if (raced != null) {
                    return raced;
                }
            }

            throw error;
        }
    }

    async #find(spotifyId: string) {
        const result = await this.#client.run((pb) =>
            pb.collection("artists").getList<RegisteredArtist>(1, 1, {
                fields: ARTIST_RECORD_FIELDS,
                filter: pb.filter("spotifyId = {:spotifyId}", { spotifyId }),
                skipTotal: true,
            })
        );

        return result.items[0];
    }
}

export { ArtistRegistry };
