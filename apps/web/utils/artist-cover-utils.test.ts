import type { ArtistCover, Home } from "@repo/common";
import { describe, expect, it } from "vitest";
import { ArtistCoverUtils } from "./artist-cover-utils";
import { getArtistPalette } from "./artist-palette";

const cover = (id: string): ArtistCover => ({
    curve: [],
    followers: 1,
    id,
    name: id,
    story: { detail: "", headline: "", kind: "climb", score: 1, size: 1 },
    time: 0,
});

const getIds = (covers: ArtistCover[]) => covers.map((shown) => shown.id);

/** IDs that share the first one's color. */
const getMatchingIds = (count: number) => {
    const ids = Array.from(
        { length: 200 },
        (_item, index) => `artist-${index}`
    );

    return ids
        .filter((id) => getArtistPalette(id) === getArtistPalette("artist-0"))
        .slice(0, count);
};

describe("artist covers", () => {
    it("separates matching colors when it can, and keeps every cover", () => {
        const [first = "", second = ""] = getMatchingIds(2);
        const others = ["artist-1", "artist-2"].map(cover);
        const arranged = ArtistCoverUtils.arrange([
            cover(first),
            cover(second),
            ...others,
        ]);

        expect(getIds(arranged)).toStrictEqual([
            first,
            "artist-1",
            "artist-2",
            second,
        ]);
        expect(
            getIds(ArtistCoverUtils.arrange([cover(first), cover(second)]))
        ).toStrictEqual([first, second]);
    });

    it("steps through the home page and wraps around", () => {
        const home: Home = {
            featured: cover("a"),
            shelves: [{ artists: [cover("b"), cover("c")], kind: "climb" }],
        };

        expect(ArtistCoverUtils.getNext(home, "a")?.id).toBe("b");
        expect(ArtistCoverUtils.getNext(home, "c")?.id).toBe("a");
        expect(["a", "b", "c"]).toContain(
            ArtistCoverUtils.getNext(home, "other")?.id
        );
    });

    it("has nowhere to go without another artist", () => {
        const empty: Home = { featured: null, shelves: [] };

        expect(ArtistCoverUtils.getNext(empty, "a")).toBeUndefined();
        expect(
            ArtistCoverUtils.getNext({ ...empty, featured: cover("a") }, "a")
        ).toBeUndefined();
    });
});
