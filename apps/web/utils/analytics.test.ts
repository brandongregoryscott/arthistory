import { describe, expect, it } from "vitest";
import { removeLinkParameters } from "./analytics";

describe("removeLinkParameters", () => {
    it("drops the sharing code from a Spotify link", () => {
        expect(
            removeLinkParameters(
                "https://open.spotify.com/artist/4Z8W4fKeB5YxbusRsdQVPb?si=abc123&pi=x"
            )
        ).toBe("https://open.spotify.com/artist/4Z8W4fKeB5YxbusRsdQVPb");
    });

    it("keeps question marks in artist names", () => {
        expect(removeLinkParameters("? and the Mysterians")).toBe(
            "? and the Mysterians"
        );
        expect(removeLinkParameters("Who?")).toBe("Who?");
    });
});
