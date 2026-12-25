import type { SnapshotResolution } from "../snapshot-resolution.js";

type GetArtistBySlugOptions = {
    slug: string;
};

type GetArtistSnapshotsOptions = {
    id: string;
    resolution?: SnapshotResolution;
};

type ListArtistsOptions = {
    ids: string[];
};

type ListSongSnapshotsOptions = {
    id: string;
};

type RequestArtistOptions = {
    id: string;
};

type SearchArtistsByNameOptions = {
    name: string;
};

export type {
    GetArtistBySlugOptions,
    GetArtistSnapshotsOptions,
    ListArtistsOptions,
    ListSongSnapshotsOptions,
    RequestArtistOptions,
    SearchArtistsByNameOptions,
};
