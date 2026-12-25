import type {
    ListSongSnapshotsOptions,
    SongHistoryObservation,
} from "@repo/common";
import { LIST_SONG_SNAPSHOTS_ROUTE } from "@repo/common";
import { useQuery } from "@tanstack/react-query";
import { isEmpty } from "lodash-es";
import { ApiClient } from "@/utils/api-client";

const useListSongSnapshots = (options: ListSongSnapshotsOptions) => {
    const { id } = options;

    return useQuery({
        enabled: !isEmpty(id),
        queryFn: async () =>
            ApiClient.get<SongHistoryObservation[]>({
                params: { id },
                route: LIST_SONG_SNAPSHOTS_ROUTE,
            }),
        queryKey: ["list-song-snapshots", id],
    });
};

export { useListSongSnapshots };
