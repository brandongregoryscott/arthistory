import type {
    ListSongSnapshotsOptions,
    ListSongSnapshotsResult,
} from "@repo/common";
import { LIST_SONG_SNAPSHOTS_ROUTE } from "@repo/common";
import { useQuery } from "@tanstack/react-query";
import { isEmpty } from "lodash-es";
import { ApiClient } from "@/utils/api-client";

const useListSongSnapshots = (options: ListSongSnapshotsOptions) => {
    const { id } = options;

    return useQuery({
        enabled: !isEmpty(id),
        queryFn: async () => {
            const { data, error } = (await ApiClient.get(
                LIST_SONG_SNAPSHOTS_ROUTE.replace(":id", id)
            )) as ListSongSnapshotsResult;

            if (error !== null) {
                throw error;
            }

            return data;
        },
        queryKey: ["list-song-snapshots", id],
    });
};

export { useListSongSnapshots };
