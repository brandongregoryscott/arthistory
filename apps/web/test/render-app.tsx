import { ChakraProvider } from "@chakra-ui/react";
import { ErrorName } from "@repo/common";
import { QueryClientProvider } from "@tanstack/react-query";
import {
    createMemoryHistory,
    createRouter,
    RouterProvider,
} from "@tanstack/react-router";
import { render } from "@testing-library/react";
import { vi } from "vitest";
import { routeTree } from "../routeTree.gen";
import { theme } from "../theme";
import { createQueryClient } from "../utils/create-query-client";

/** What each API path returns: its data, or an error to fail with. */
type ApiStub = Record<string, unknown>;

/** Opens a page of the real app, with only the API stubbed. Paths left out aren't found. */
const renderApp = (path: string, api: ApiStub) => {
    const fetch = vi.fn(async (input: string, _init?: RequestInit) => {
        const { pathname } = new URL(input);
        const result = pathname in api ? api[pathname] : notFound();

        return result instanceof Error
            ? Response.json(
                  {
                      data: null,
                      error: { message: result.message, name: result.name },
                  },
                  {
                      status:
                          result.name === ErrorName.ERROR_NOT_FOUND ? 404 : 500,
                  }
              )
            : Response.json({ data: result, error: null });
    });

    vi.stubGlobal("fetch", fetch);

    const router = createRouter({
        history: createMemoryHistory({ initialEntries: [path] }),
        routeTree,
    });

    render(
        <ChakraProvider value={theme}>
            <QueryClientProvider client={createQueryClient()}>
                <RouterProvider router={router} />
            </QueryClientProvider>
        </ChakraProvider>
    );

    return { fetch, router };
};

const notFound = () =>
    Object.assign(new Error("Not found."), {
        name: ErrorName.ERROR_NOT_FOUND,
    });

export { renderApp };
export type { ApiStub };
