import type { RecordModel } from "pocketbase";
import { isEmpty } from "lodash-es";
import { ClientResponseError } from "pocketbase";
import type { PocketbaseClient } from "../storage/pocketbase-client";
import type { ArtistRecord } from "./artist-record";
import type { ArtistPage } from "./parse-artist-page";
import { ArtistPageClient, parseSpotifyArtistId } from "./artist-page-client";
import { ARTIST_RECORD_FIELDS } from "./artist-record";
import { ARTIST_PAGE_SOURCE } from "./parse-artist-page";

type RegistryOptions = {
    client: PocketbaseClient;
    pages?: Pick<ArtistPageClient, "read">;
};

type RegisteredArtist = {
    nextAttemptAt: string;
    prioritized: boolean;
} & ArtistRecord &
    RecordModel;

type CreateArtistOptions = {
    /** Whether a visitor asked for them, rather than the owner. */
    isRequested: boolean;
    page: ArtistPage;
};

const FIELDS = `${ARTIST_RECORD_FIELDS},nextAttemptAt,prioritized`;

class ArtistRegistry {
    readonly #client: PocketbaseClient;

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

        return this.#create({ isRequested: false, page });
    }

    /** Turns on weekly syncing, adding the artist first if they're new. Their first sync gets priority. */
    async track(spotifyId: string): Promise<RegisteredArtist> {
        const existing = await this.#find(spotifyId);

        if (existing?.syncEnabled === true) {
            return this.#prioritize(existing);
        }

        // Checked for stored artists too: a page that can't be loaded pauses the whole sync job.
        const page = await this.#pages.read(spotifyId);
        const mergedInto =
            page.mergedIntoId === undefined
                ? undefined
                : await this.#find(page.mergedIntoId);
        // The sync job would only turn a merged artist off again.
        const artist =
            mergedInto ??
            existing ??
            (await this.#create({ isRequested: true, page }));

        if (artist.syncEnabled) {
            return this.#prioritize(artist);
        }

        const updated = await this.#update(artist.id, {
            // Prioritized artists without a next attempt are first in line.
            nextAttemptAt: "",
            prioritized: true,
            syncEnabled: true,
        });

        // Saving a name here would mark it as set by the owner, so the sync job does that.
        return {
            ...updated,
            displayName: isEmpty(updated.displayName)
                ? page.displayName
                : updated.displayName,
        };
    }

    async #create(options: CreateArtistOptions): Promise<RegisteredArtist> {
        const { isRequested, page } = options;
        const { displayName } = page;
        // A merged artist's old ID would only duplicate the one they're now part of.
        const spotifyId = page.mergedIntoId ?? page.spotifyId;

        try {
            return await this.#client.run((pb) =>
                pb.collection("artists").create<RegisteredArtist>(
                    {
                        aliases: [],
                        displayName,
                        metadataSource: ARTIST_PAGE_SOURCE,
                        metadataUpdatedAt: new Date().toISOString(),
                        prioritized: isRequested,
                        searchNames: [],
                        spotifyId,
                        syncEnabled: isRequested,
                    },
                    { fields: FIELDS }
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
        return this.#client.findFirst<RegisteredArtist>({
            collection: "artists",
            fields: FIELDS,
            getFilter: (pb) =>
                pb.filter("spotifyId = {:spotifyId}", { spotifyId }),
        });
    }

    /** Only for artists still waiting on their first sync, who have no next attempt yet. */
    async #prioritize(artist: RegisteredArtist): Promise<RegisteredArtist> {
        return artist.prioritized || !isEmpty(artist.nextAttemptAt)
            ? artist
            : this.#update(artist.id, { prioritized: true });
    }

    async #update(id: string, changes: Record<string, unknown>) {
        return this.#client.run((pb) =>
            pb
                .collection("artists")
                .update<RegisteredArtist>(id, changes, { fields: FIELDS })
        );
    }
}

export { ArtistRegistry };
