import { sortBy } from "lodash-es";
import { describe, expect, it } from "vitest";
import { ARTIST_PALETTES, getArtistPalette } from "./artist-palette.js";

const luminance = (color: string) => {
    const [red = 0, green = 0, blue = 0] = [1, 3, 5]
        .map((start) => parseInt(color.slice(start, start + 2), 16) / 255)
        .map((channel) =>
            channel <= 0.04045
                ? channel / 12.92
                : ((channel + 0.055) / 1.055) ** 2.4
        );

    return red * 0.2126 + green * 0.7152 + blue * 0.0722;
};

const contrast = (first: string, second: string) => {
    const [darker = 0, lighter = 0] = sortBy([
        luminance(first),
        luminance(second),
    ]);

    return (lighter + 0.05) / (darker + 0.05);
};

describe("getArtistPalette", () => {
    it("keeps each artist's color stable", () => {
        const backgrounds = [
            "6lcwlkAjBPSKnFBZjjZFJs",
            "5AyEXCtu3xnnsTGCo4RVZh",
            "0RDwrHyhquCP4qWWe1NOq3",
        ].map((id) => getArtistPalette(id).background);

        expect(backgrounds).toStrictEqual(["#ef5b25", "#0b5b46", "#f2a5bd"]);
    });

    it("keeps text readable on every palette", () => {
        for (const { background, foreground } of ARTIST_PALETTES) {
            expect(contrast(background, foreground)).toBeGreaterThan(4.5);
        }
    });
});
