import { DEFAULT_ARTIST_IDS } from "@repo/common";
import { describe, expect, it } from "vitest";
import { MAX_COMPARED_ARTISTS, parseComparedIds } from "./parse-compared-ids";

const [ALEX_G = "", DUSTER = ""] = DEFAULT_ARTIST_IDS;

describe("parseComparedIds", () => {
    it("starts with the default artists, but stays empty once they're removed", () => {
        expect(parseComparedIds(undefined)).toStrictEqual([ALEX_G, DUSTER]);
        expect(parseComparedIds("")).toStrictEqual([]);
    });

    it("drops repeats and anything that isn't a Spotify ID", () => {
        expect(
            parseComparedIds(`${DUSTER},${DUSTER},../home,${ALEX_G}`)
        ).toStrictEqual([DUSTER, ALEX_G]);
    });

    it("stops at the most the page can show", () => {
        const ids = Array.from({ length: 12 }, (_item, index) =>
            String(index).padStart(22, "0")
        );

        expect(parseComparedIds(ids.join(","))).toHaveLength(
            MAX_COMPARED_ARTISTS
        );
    });
});
