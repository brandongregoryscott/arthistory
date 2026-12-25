import type {
    ArtistSnapshot,
    ArtistWithTrackingStatus,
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
import { ArtistPageHttpError } from "./artist-page";
import { toArtist } from "./artist-search-index";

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

    getArtistBySlug(slug: string): ArtistWithTrackingStatus {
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

        return this.#artistSnapshotStore.list({ ids: [id], resolution });
    }

    listArtists(
        options: ListArtistsOptions
    ): Record<string, ArtistWithTrackingStatus> {
        return this.#artistCache.list(options.ids);
    }

    async listSongSnapshots(
        options: ListSongSnapshotsOptions
    ): Promise<SongHistoryObservation[]> {
        return this.#songSnapshotStore.list(options.id);
    }

    searchArtists(name: string): ArtistWithTrackingStatus[] {
        return this.#artistCache.search(name);
    }

    async trackArtist(id: string): Promise<ArtistWithTrackingStatus> {
        try {
            const artist = await this.#artistRegistry.track(id);

            this.#artistCache.save(artist);

            return toArtist(
                artist,
                this.#artistCache.list([id])[id]?.hasHistory
            );
        } catch (error) {
            if (error instanceof ArtistPageHttpError && error.status === 404) {
                throw new NotFoundError("Spotify doesn't have this artist.");
            }

            throw error;
        }
    }
}

export { ArtistService };
