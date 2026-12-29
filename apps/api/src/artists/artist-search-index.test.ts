import { describe, expect, it } from "vitest";
import type { ArtistRecord } from "./artist-record";
import { ArtistSearchIndex } from "./artist-search-index";

const artist = (
    number: number,
    name: string,
    aliases: string[] = []
): ArtistRecord => ({
    aliases,
    displayName: name,
    id: String(number).padStart(15, "0"),
    mergedIntoId: "",
    slug: "",
    spotifyId: String(number).padStart(22, "0"),
    syncEnabled: false,
});

describe("ArtistSearchIndex", () => {
    it("finds artists by slug, including ones saved later", () => {
        const index = new ArtistSearchIndex();

        index.add({ ...artist(1, "Luna"), slug: "luna" });
        index.add(artist(2, "!!!"));
        index.finish();
        index.save({ ...artist(3, "Luna"), slug: "luna-2" });

        expect(index.findBySlug("luna")).toMatchObject({
            id: artist(1, "").spotifyId,
            slug: "luna",
        });
        expect(index.findBySlug("luna-2")?.id).toBe(artist(3, "").spotifyId);
        expect(index.findBySlug("")).toBeUndefined();
        expect(index.search("!!!")[0]?.slug).toBeUndefined();
    });

    it("resolves a merged artist's ID, slug and name to who they're now part of", () => {
        const index = new ArtistSearchIndex();
        const oldest = artist(1, "Former name", ["Moon"]);
        const older = artist(2, "Luna");
        const current = artist(3, "Luna");

        index.add({
            ...oldest,
            mergedIntoId: older.spotifyId,
            slug: "luna",
        });
        index.add({ ...older, mergedIntoId: current.spotifyId });
        index.add({ ...current, slug: "luna-3" });
        index.markHistory(current.id);

        const expected = {
            id: current.spotifyId,
            isTracked: true,
            slug: "luna-3",
        };

        index.finish();

        for (const name of ["Luna", "Former name", "Moon"]) {
            expect(index.search(name)).toEqual([
                expect.objectContaining(expected),
            ]);
        }

        expect(index.findBySlug("luna")).toMatchObject(expected);
        expect(index.list([oldest.spotifyId])).toMatchObject({
            [oldest.spotifyId]: expected,
        });
    });

    it("keeps merged artists as they are when there's nobody to resolve them to", () => {
        const index = new ArtistSearchIndex();
        const ids = [1, 2, 3].map((number) => artist(number, "").spotifyId);
        const [first = "", second = "", third = ""] = ids;

        // The first isn't merged into anyone stored. The others point at each other.
        index.add({
            ...artist(1, "Luna"),
            mergedIntoId: artist(9, "").spotifyId,
        });
        index.add({ ...artist(2, "Duster"), mergedIntoId: third });
        index.add({ ...artist(3, "Duster"), mergedIntoId: second });

        expect(
            Object.entries(index.list(ids)).map(([id, { id: found }]) => [
                id,
                found,
            ])
        ).toEqual([
            [first, first],
            [second, second],
            [third, third],
        ]);

        index.finish();
        expect(index.search("Luna")).toHaveLength(1);
        expect(index.search("Duster")).toHaveLength(2);
    });

    it("finds Duster from Dustr with exact/prefix/substring results before fuzzy matches", () => {
        const index = new ArtistSearchIndex();

        [
            artist(1, "Duster"),
            artist(2, "Dustr"),
            artist(3, "Dustr Collective"),
            artist(4, "The Dustr Band"),
        ].forEach((record) => index.add(record));

        index.finish();

        const results = index.search("Dustr");

        expect(results.map((result) => result.name)).toEqual([
            "Dustr",
            "Dustr Collective",
            "The Dustr Band",
            "Duster",
        ]);
    });

    it("applies alias match order before Fuse limits results and resets it for each query", () => {
        const index = new ArtistSearchIndex();

        for (let number = 1; number <= 30; number++) {
            index.add(artist(number, "Duster"));
        }

        index.add(artist(31, "Zed", ["Dustr Collective Orchestra Ensemble"]));
        index.add(artist(32, "Alias", ["Dustr"]));
        index.finish();

        const results = index.search("Dustr");
        const nextResults = index.search("Duster");
        const typoResults = index.search("Daster");

        expect(results).toHaveLength(20);
        expect(results.slice(0, 3).map((artist) => artist.name)).toEqual([
            "Alias",
            "Zed",
            "Duster",
        ]);
        expect(nextResults.every((artist) => artist.name === "Duster")).toBe(
            true
        );
        expect(typoResults[0]?.name).toBe("Duster");
    });

    it("normalizes aliases, accents, case and punctuation while retaining non-Latin and symbol names", () => {
        const index = new ArtistSearchIndex();

        [
            artist(1, "Sigur - Rós", ["Jónsi's Band"]),
            artist(2, "東京事変"),
            artist(3, "!!!"),
            artist(4, "|"),
        ].forEach((record) => index.add(record));

        index.finish();

        expect(index.search("SIGUR ROS")[0]?.name).toBe("Sigur - Rós");
        expect(index.search("jonsis band")[0]?.name).toBe("Sigur - Rós");
        expect(index.search("東京")[0]?.name).toBe("東京事変");
        expect(index.search("!!!")[0]?.name).toBe("!!!");
        expect(index.search("|")[0]?.name).toBe("|");
        expect(index.search("  ")).toEqual([]);
    });

    it("keeps duplicate names distinct, bounds results and reports history separately from sync", () => {
        const index = new ArtistSearchIndex();

        for (let number = 1; number <= 30; number++) {
            index.add(artist(number, "Duster"));
        }

        index.markHistory(artist(1, "").id);
        index.finish();

        const results = index.search("Duster");

        expect(results).toHaveLength(20);
        expect(new Set(results.map((result) => result.id)).size).toBe(20);
        expect(results[0]).toMatchObject({
            isTracked: true,
            syncEnabled: false,
        });
        expect(results[1]?.isTracked).toBe(false);
        expect(() => index.search("a".repeat(101))).toThrow("100");
    });

    it("keeps unresolved artists available by ID without inventing a name or metrics", () => {
        const index = new ArtistSearchIndex();
        const record = artist(1, "");

        index.add(record);
        index.finish();

        expect(index.search("unknown")).toEqual([]);
        expect(index.coverage).toEqual({ artists: 1, named: 0, unresolved: 1 });
        expect(
            index.list([record.spotifyId, artist(2, "").spotifyId])[
                record.spotifyId
            ]
        ).toMatchObject({ name: record.spotifyId });
    });

    it("rejects record, name and byte budgets instead of publishing a partial index", () => {
        const records = new ArtistSearchIndex({ maxArtists: 1 });

        records.add(artist(1, "Duster"));

        expect(() => records.add(artist(2, "Other"))).toThrow("budget");
        expect(() =>
            new ArtistSearchIndex({ maxNames: 1 }).add(
                artist(1, "Duster", ["Dust"])
            )
        ).toThrow("budget");
        expect(() =>
            new ArtistSearchIndex({ maxTextBytes: 10 }).add(artist(1, "Duster"))
        ).toThrow("budget");
    });
});
