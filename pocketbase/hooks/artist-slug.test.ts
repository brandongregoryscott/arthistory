import { describe, expect, it, vi } from "vitest";
import type { RecordApp } from "./record-app.js";
import { TestRecord } from "../test/test-record.js";
import { assignSlug, createSlug } from "./artist-slug.js";

const isTaken = () => false;

describe("artist slugs", () => {
    describe("createSlug", () => {
        it.each([
            ["KATSEYE", "katseye"],
            ["Beyoncé", "beyonce"],
            ["Guns N' Roses", "guns-n-roses"],
            ["César Menotti & Fabiano", "cesar-menotti-fabiano"],
            ["$uicideboy$", "suicideboys"],
            ["Mø", "mo"],
            ["𝐋𝐮𝐧𝐚™", "lunatm"],
            ["上田麗奈", "上田麗奈"],
            ["방탄소년단", "방탄소년단"],
            ["  (Sandy) Alex G ", "sandy-alex-g"],
            ["!!!", ""],
            ["", ""],
        ])("turns %j into %j", (name, slug) => {
            expect(createSlug(name, isTaken)).toBe(slug);
        });

        it("counts up until a slug is free", () => {
            const used = new Set(["luna", "luna-2"]);

            expect(createSlug("LUNA", (slug) => used.has(slug))).toBe("luna-3");
        });

        it("never looks like a Spotify ID", () => {
            expect(createSlug("a".repeat(22), isTaken)).toBe(
                `${"a".repeat(22)}-2`
            );
        });

        it("shortens long names", () => {
            expect(createSlug("word ".repeat(100), isTaken)).toBe(
                "word-".repeat(16).slice(0, -1)
            );
        });
    });

    describe("assignSlug", () => {
        const createArtist = (values: Record<string, string>) => {
            const artist = new TestRecord("artists");

            artist.values = values;

            return artist;
        };

        const createApp = (used: string[]) => ({
            findRecordsByFilter: vi.fn(
                (...args: Parameters<RecordApp["findRecordsByFilter"]>) =>
                    used.includes(String(args[5]?.slug))
                        ? [createArtist({})]
                        : []
            ),
        });

        it("numbers an artist whose name is taken", () => {
            const artist = createArtist({ displayName: "Luna" });

            assignSlug(createApp(["luna"]) as unknown as RecordApp, artist);

            expect(artist.getString("slug")).toBe("luna-2");
        });

        it("keeps the slug when an artist is renamed", () => {
            const app = createApp([]);
            const artist = createArtist({
                displayName: "New name",
                slug: "old",
            });

            assignSlug(app as unknown as RecordApp, artist);

            expect(artist.getString("slug")).toBe("old");
            expect(app.findRecordsByFilter).not.toHaveBeenCalled();
        });

        it("waits for a name", () => {
            const artist = createArtist({});

            assignSlug(createApp([]) as unknown as RecordApp, artist);

            expect(artist.getString("slug")).toBe("");
        });
    });
});
