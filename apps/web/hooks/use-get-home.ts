import type { GetHomeResult } from "@repo/common";
import { GET_HOME_ROUTE } from "@repo/common";
import { useQuery } from "@tanstack/react-query";
import { ApiClient } from "@/utils/api-client";

const useGetHome = () => {
    return useQuery({
        queryFn: async () => {
            const { data, error } = (await ApiClient.get(
                GET_HOME_ROUTE
            )) as GetHomeResult;

            if (error !== null) {
                throw error;
            }

            return data;
        },
        queryKey: ["get-home"],
    });
};

export { useGetHome };
