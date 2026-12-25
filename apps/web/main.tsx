import { ChakraProvider } from "@chakra-ui/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { createRouter, RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { routeTree } from "./routeTree.gen";
import { theme } from "./theme";
import { Analytics } from "./utils/analytics";
import { createQueryClient } from "./utils/create-query-client";
import "./global.css";

const queryClient = createQueryClient();

const router = createRouter({ routeTree });

declare module "@tanstack/react-router" {
    // eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- Router registration requires module augmentation.
    interface Register {
        router: typeof router;
    }
}

const root = document.getElementById("root");

if (root === null) {
    throw new Error("Missing application root.");
}

Analytics.start();

createRoot(root).render(
    <StrictMode>
        <ChakraProvider value={theme}>
            <QueryClientProvider client={queryClient}>
                <RouterProvider router={router} />
            </QueryClientProvider>
        </ChakraProvider>
    </StrictMode>
);
