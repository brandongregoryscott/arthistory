import { QueryClient } from "@tanstack/react-query";

/** Histories change weekly, so nothing is loaded twice in one visit. */
const createQueryClient = () =>
    new QueryClient({
        defaultOptions: {
            queries: {
                refetchOnWindowFocus: false,
                retry: false,
                staleTime: Infinity,
            },
        },
    });

export { createQueryClient };
