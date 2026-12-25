import type { Home } from "../../home/index.js";
import type { ApiResponse } from "../api-response.js";
import type { SnapshotResolution } from "../snapshot-resolution.js";
import type {
    ArtistSnapshot,
    ArtistWithTrackingStatus,
    SongHistoryObservation,
} from "../types/index.js";

type GetHomeResult = ApiResponse<Home>;

type GetLatestMetaResult = ApiResponse<Pick<ArtistSnapshot, "timestamp">>;

type GetArtistBySlugOptions = {
    slug: string;
};

type GetArtistBySlugResult = ApiResponse<ArtistWithTrackingStatus>;

type GetArtistSnapshotsOptions = {
    id: string;
    resolution?: SnapshotResolution;
};

type GetArtistSnapshotsResult = ApiResponse<ArtistSnapshot[]>;

type ListArtistsOptions = {
    ids: string[];
};

type ListArtistsResult = ApiResponse<Record<string, ArtistWithTrackingStatus>>;

type ListSongSnapshotsOptions = {
    id: string;
};

type ListSongSnapshotsResult = ApiResponse<SongHistoryObservation[]>;

type RequestArtistOptions = {
    id: string;
};

type RequestArtistResult = ApiResponse<ArtistWithTrackingStatus>;

type SearchArtistsByNameOptions = {
    name: string;
};

type SearchArtistByNameResult = ApiResponse<ArtistWithTrackingStatus[]>;

export type {
    GetArtistBySlugOptions,
    GetArtistBySlugResult,
    GetArtistSnapshotsOptions,
    GetArtistSnapshotsResult,
    GetHomeResult,
    GetLatestMetaResult,
    ListArtistsOptions,
    ListArtistsResult,
    ListSongSnapshotsOptions,
    ListSongSnapshotsResult,
    RequestArtistOptions,
    RequestArtistResult,
    SearchArtistByNameResult,
    SearchArtistsByNameOptions,
};
