/** `background` fills the page, `foreground` is text and the chart line on top of it. */
type ArtistPalette = {
    background: string;
    foreground: string;
};

/** Also the `ink` color in the theme. */
const DARK = "#161214";

const LIGHT = "#ffffff";

/** Reordering or resizing this list changes artists' colors. */
const ARTIST_PALETTES: ArtistPalette[] = [
    { background: "#b80818", foreground: LIGHT },
    { background: "#f3b71b", foreground: DARK },
    { background: "#1747c9", foreground: LIGHT },
    { background: "#f2a5bd", foreground: DARK },
    { background: "#0b5b46", foreground: LIGHT },
    { background: "#ef5b25", foreground: DARK },
    { background: "#2a1a4a", foreground: LIGHT },
    { background: "#a9d3e8", foreground: DARK },
    { background: "#7a1240", foreground: LIGHT },
    { background: "#c9d64a", foreground: DARK },
    { background: "#0f6d80", foreground: LIGHT },
    { background: "#c3b0ee", foreground: DARK },
    { background: "#5a2d12", foreground: LIGHT },
    { background: "#8fd6b4", foreground: DARK },
    { background: "#c21f78", foreground: LIGHT },
    { background: "#1d2b3a", foreground: LIGHT },
];

const DEFAULT_PALETTE: ArtistPalette = { background: DARK, foreground: LIGHT };

/** Picks a stable palette from the Spotify ID alone, so there's nothing to store. */
const getArtistPalette = (id: string): ArtistPalette =>
    ARTIST_PALETTES[hash(id) % ARTIST_PALETTES.length] ?? DEFAULT_PALETTE;

/** FNV-1a: small, stable, and spreads similar IDs well. */
const hash = (value: string): number => {
    let result = 0x811c9dc5;

    for (let index = 0; index < value.length; index++) {
        result = Math.imul(result ^ value.charCodeAt(index), 0x01000193) >>> 0;
    }

    return (result ^ (result >>> 16)) >>> 0;
};

export { ARTIST_PALETTES, DARK, DEFAULT_PALETTE, getArtistPalette };
export type { ArtistPalette };
