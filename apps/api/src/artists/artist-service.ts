import type {
    ArtistSnapshot,
    ArtistWithTrackingStatus,
    ListSongSnapshotsOptions,
    SnapshotResolution,
    SongHistoryObservation,
} from "@repo/common";
import { loadPocketBaseConfig } from "../config";
import { artistSnapshotStore, songSnapshotStore } from "../snapshots";
import { PocketBaseClient } from "../storage/pocketbase";
import { ArtistCache } from "./artist-cache";

type ListArtistSnapshotsOptions = {
    ids: string[];
    resolution?: SnapshotResolution;
};

type ListArtistsOptions = { ids: string[] };

type ArtistSearchPage = { artists: ArtistWithTrackingStatus[]; total: number };

const artistCache = new ArtistCache({
    client: new PocketBaseClient(loadPocketBaseConfig()),
});

class ArtistService {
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

    static async searchArtists(name: string): Promise<ArtistSearchPage> {
        const artists = artistCache.search(name);

        return { artists, total: artists.length };
    }
}

export { artistCache, ArtistService };
