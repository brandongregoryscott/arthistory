import type {
    GetArtistSnapshotsOptions,
    GetArtistSnapshotsResult,
} from "@repo/common";
import { GET_ARTIST_SNAPSHOTS_ROUTE } from "@repo/common";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { isEmpty } from "lodash";
import { get } from "@/utils/fetch";

const useGetArtistSnapshots = (options: GetArtistSnapshotsOptions) =>
    useQuery(getArtistSnapshotsQuery(options));

const getArtistSnapshotsQuery = (options: GetArtistSnapshotsOptions) => {
    const { id, resolution = "monthly" } = options;

    return queryOptions({
        enabled: !isEmpty(id),
        queryFn: async () => {
            const { data, error } = (await get(
                `${GET_ARTIST_SNAPSHOTS_ROUTE.replace(":id", id)}?resolution=${resolution}`
            )) as GetArtistSnapshotsResult;

            if (error !== null) {
                throw error;
            }

            return data;
        },
        queryKey: ["get-artist-snapshots", id, resolution],
    });
};

export { getArtistSnapshotsQuery, useGetArtistSnapshots };
