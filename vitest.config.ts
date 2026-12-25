import type { Plugin } from "vitest/config";
import { readFileSync } from "node:fs";
import { defineConfig } from "vitest/config";

/** Matches the API's esbuild binary loader, which inlines fonts and wasm as bytes. */
const binaryAssets: Plugin = {
    enforce: "pre",
    load: (id) =>
        /\.(wasm|woff)$/.test(id)
            ? `export default Uint8Array.from(Buffer.from("${readFileSync(id).toString("base64")}", "base64"));`
            : undefined,
    name: "binary-assets",
};

const config = defineConfig({
    test: {
        projects: [
            {
                plugins: [binaryAssets],
                test: {
                    name: "api",
                    root: "./apps/api",
                    // Otherwise Node loads these assets itself, without the plugin.
                    server: {
                        deps: { inline: ["@fontsource", "@resvg/resvg-wasm"] },
                    },
                },
            },
            { test: { name: "common", root: "./packages/common" } },
            {
                extends: "./apps/web/vite.config.ts",
                test: {
                    environment: "jsdom",
                    name: "web",
                    root: "./apps/web",
                    setupFiles: ["./test/setup.ts"],
                },
            },
            { test: { name: "pocketbase", root: "./pocketbase" } },
        ],
    },
});

// eslint-disable-next-line collation/no-default-export -- Vitest loads the default configuration export.
export default config;
