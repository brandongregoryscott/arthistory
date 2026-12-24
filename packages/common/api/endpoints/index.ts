import type { Home } from "../../home/index.js";
import type { ApiErrorResponse, ApiSuccessResponse } from "../responses.js";
import type { SnapshotResolution } from "../snapshot-resolution.js";
import type {
    ArtistSnapshot,
    ArtistWithTrackingStatus,
    SongHistoryObservation,
} from "../types/index.js";

type GetHomeResult = ApiErrorResponse | ApiSuccessResponse<Home>;

type GetLatestMetaResult =
    ApiErrorResponse | ApiSuccessResponse<Pick<ArtistSnapshot, "timestamp">>;

type GetArtistSnapshotsOptions = {
    id: string;
    resolution?: SnapshotResolution;
};

type GetArtistSnapshotsResult =
    ApiErrorResponse | ApiSuccessResponse<ArtistSnapshot[]>;

type ListArtistSnapshotsOptions = {
    ids: string[];
};

type ListArtistSnapshotsResult =
    ApiErrorResponse | ApiSuccessResponse<ArtistSnapshot[]>;

type ListArtistsOptions = {
    ids: string[];
};

type ListArtistsResult =
    | ApiErrorResponse
    | ApiSuccessResponse<Record<string, ArtistWithTrackingStatus>>;

type ListSongSnapshotsOptions = {
    id: string;
};

type ListSongSnapshotsResult =
    ApiErrorResponse | ApiSuccessResponse<SongHistoryObservation[]>;

type RequestArtistOptions = {
    id: string;
};

type RequestArtistResult = ApiErrorResponse | ApiSuccessResponse<true>;

type SearchArtistsByNameOptions = {
    name: string;
};

type SearchArtistByNameResult =
    ApiErrorResponse | ApiSuccessResponse<ArtistWithTrackingStatus[]>;

export type {
    GetArtistSnapshotsOptions,
    GetArtistSnapshotsResult,
    GetHomeResult,
    GetLatestMetaResult,
    ListArtistSnapshotsOptions,
    ListArtistSnapshotsResult,
    ListArtistsOptions,
    ListArtistsResult,
    ListSongSnapshotsOptions,
    ListSongSnapshotsResult,
    RequestArtistOptions,
    RequestArtistResult,
    SearchArtistByNameResult,
    SearchArtistsByNameOptions,
};
