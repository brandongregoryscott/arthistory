import { describe, expect, it } from "vitest";
import { getArtistLink } from "./get-artist-link";

const ID = "6lcwlkAjBPSKnFBZjjZFJs";

describe("getArtistLink", () => {
    it("links by slug, and remembers the ID", () => {
        expect(getArtistLink({ id: ID, slug: "alex-g" })).toEqual({
            params: { id: "alex-g" },
            state: { artistId: ID },
            to: "/artists/$id",
        });
    });

    it("links by ID when there's no slug", () => {
        expect(getArtistLink({ id: ID }).params).toEqual({ id: ID });
    });
});
