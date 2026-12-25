import type { DueArtist } from "../src/stories/story-store";

class TestUtils {
    // The SDK checks the JWT's expiry locally.
    static readonly TOKEN = `test.${Buffer.from(JSON.stringify({ exp: 4000000000 })).toString("base64url")}.test`;

    static createDueArtist(number: number): DueArtist {
        return {
            recordId: String(number).padStart(15, "0"),
            spotifyId: String(number).padStart(22, "0"),
            storiesId: undefined,
        };
    }
}

export { TestUtils };
