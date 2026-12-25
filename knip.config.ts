import type { KnipConfig } from "knip";

const config: KnipConfig = {
    compilers: {
        // Lets Knip see the font packages that stylesheets import.
        css: (text: string) =>
            [...text.matchAll(/(?<=@)import[^;]+/g)].join("\n"),
    },
    workspaces: {
        ".": {
            entry: [
                ".github/workflows/*.mts",
                "pocketbase/hooks/*.pb.ts",
                // Handlers load these by path at run time, so Knip can't tell which exports they use.
                "pocketbase/hooks/{artist-slug,artist-sync,read-artist-name,validation}.ts",
                "pocketbase/migrations/*.js",
                "scripts/*.ts",
            ],
            project: [
                ".github/**/*.{mjs,mts}",
                "pocketbase/**/*.{js,ts}",
                "scripts/**/*.ts",
            ],
        },
        "apps/api": {
            entry: ["src/scripts/*.ts"],
            project: ["{src,test}/**/*.ts"],
        },
        "apps/web": {
            entry: ["main.tsx", "routes/**/*.tsx"],
            project: ["**/*.{css,ts,tsx}"],
        },
        "packages/common": {
            // Only this repo imports the package, so an export nobody uses is dead.
            includeEntryExports: true,
            project: ["**/*.ts"],
        },
    },
};

// eslint-disable-next-line collation/no-default-export -- Knip loads the default configuration export.
export default config;
