import type { Home } from "@repo/common";
import { GET_HOME_ROUTE } from "@repo/common";
import { useQuery } from "@tanstack/react-query";
import { ApiClient } from "@/utils/api-client";

const useGetHome = () =>
    useQuery({
        queryFn: async () => ApiClient.get<Home>({ route: GET_HOME_ROUTE }),
        queryKey: ["get-home"],
    });

export { useGetHome };
