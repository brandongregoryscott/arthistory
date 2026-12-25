import type {
    ArtistSnapshot,
    ArtistWithTrackingStatus,
    ListSongSnapshotsOptions,
    SnapshotResolution,
    SongHistoryObservation,
} from "@repo/common";
import { NotFoundError } from "@repo/common";
import { loadPocketbaseConfig } from "../config";
import { artistSnapshotStore, songSnapshotStore } from "../snapshots";
import { PocketbaseClient } from "../storage/pocketbase-client";
import { ArtistCache } from "./artist-cache";
import { ArtistPageHttpError } from "./artist-page";
import { ArtistRegistry } from "./artist-registry";
import { toArtist } from "./artist-search-index";

type ListArtistSnapshotsOptions = {
    ids: string[];
    resolution?: SnapshotResolution;
};

type ListArtistsOptions = { ids: string[] };

const client = new PocketbaseClient(loadPocketbaseConfig());

const artistCache = new ArtistCache({ client });

const artistRegistry = new ArtistRegistry({ client });

class ArtistService {
    static async getArtistBySlug(
        slug: string
    ): Promise<ArtistWithTrackingStatus> {
        const artist = artistCache.findBySlug(slug);

        if (artist === undefined) {
            throw new NotFoundError("No artist has this link.");
        }

        return artist;
    }

    static async listArtists(
        options: ListArtistsOptions
    ): Promise<Record<string, ArtistWithTrackingStatus>> {
        return artistCache.list(options.ids);
    }

    static async listArtistSnapshots(
        options: ListArtistSnapshotsOptions
    ): Promise<ArtistSnapshot[]> {
        return artistSnapshotStore.list(options);
    }

    static async listSongSnapshots(
        options: ListSongSnapshotsOptions
    ): Promise<SongHistoryObservation[]> {
        return songSnapshotStore.list(options.id);
    }

    static async searchArtists(
        name: string
    ): Promise<ArtistWithTrackingStatus[]> {
        return artistCache.search(name);
    }

    static async trackArtist(id: string): Promise<ArtistWithTrackingStatus> {
        try {
            const artist = await artistRegistry.track(id);

            artistCache.save(artist);

            return toArtist(artist, artistCache.list([id])[id]?.hasHistory);
        } catch (error) {
            if (error instanceof ArtistPageHttpError && error.status === 404) {
                throw new NotFoundError("Spotify doesn't have this artist.");
            }

            throw error;
        }
    }
}

export { artistCache, ArtistService };
