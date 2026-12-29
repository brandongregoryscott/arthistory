import type {
    ArtistSnapshot,
    Artist,
    GetArtistSnapshotsOptions,
    ListArtistsOptions,
    ListSongSnapshotsOptions,
    SongHistoryObservation,
} from "@repo/common";
import { NotFoundError } from "@repo/common";
import type { ArtistSnapshotStore } from "../snapshots/artist-snapshot-store";
import type { SongSnapshotStore } from "../snapshots/song-snapshot-store";
import type { ArtistCache } from "./artist-cache";
import type { ArtistRegistry } from "./artist-registry";
import { ArtistPageHttpError } from "./artist-page-client";
import { toArtist } from "./artist-record";

type ArtistServiceOptions = {
    artistCache: ArtistCache;
    artistRegistry: ArtistRegistry;
    artistSnapshotStore: ArtistSnapshotStore;
    songSnapshotStore: SongSnapshotStore;
};

class ArtistService {
    readonly #artistCache: ArtistCache;

    readonly #artistRegistry: ArtistRegistry;

    readonly #artistSnapshotStore: ArtistSnapshotStore;

    readonly #songSnapshotStore: SongSnapshotStore;

    constructor(options: ArtistServiceOptions) {
        this.#artistCache = options.artistCache;
        this.#artistRegistry = options.artistRegistry;
        this.#artistSnapshotStore = options.artistSnapshotStore;
        this.#songSnapshotStore = options.songSnapshotStore;
    }

    getArtistBySlug(slug: string): Artist {
        const artist = this.#artistCache.findBySlug(slug);

        if (artist === undefined) {
            throw new NotFoundError("No artist has this link.");
        }

        return artist;
    }

    async getArtistSnapshots(
        options: GetArtistSnapshotsOptions
    ): Promise<ArtistSnapshot[]> {
        const { id, resolution } = options;

        return this.#artistSnapshotStore.list({
            ids: [this.#findCurrentId(id)],
            resolution,
        });
    }

    listArtists(options: ListArtistsOptions): Record<string, Artist> {
        return this.#artistCache.list(options.ids);
    }

    async listSongSnapshots(
        options: ListSongSnapshotsOptions
    ): Promise<SongHistoryObservation[]> {
        return this.#songSnapshotStore.list(this.#findCurrentId(options.id));
    }

    searchArtists(name: string): Artist[] {
        return this.#artistCache.search(name);
    }

    async trackArtist(id: string): Promise<Artist> {
        try {
            const artist = await this.#artistRegistry.track(
                this.#findCurrentId(id)
            );

            this.#artistCache.save(artist);

            return toArtist(
                artist,
                this.#artistCache.list([artist.spotifyId])[artist.spotifyId]
                    ?.isTracked
            );
        } catch (error) {
            if (error instanceof ArtistPageHttpError && error.status === 404) {
                throw new NotFoundError("Spotify doesn't have this artist.");
            }

            throw error;
        }
    }

    /** Old links and saved comparisons can still have a merged artist's ID. */
    #findCurrentId(id: string): string {
        return this.#artistCache.list([id])[id]?.id ?? id;
    }
}

export { ArtistService };
