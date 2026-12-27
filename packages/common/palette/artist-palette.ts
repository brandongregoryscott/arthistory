import { hash } from "../hash/index.js";

/** `background` fills the page, `foreground` is text and the chart line on top of it. `tone` shades covers. */
type ArtistPalette = {
    background: string;
    foreground: string;
    tone: string;
};

/** Also the `ink` color in the theme. */
const DARK = "#161214";

/** Also the `soft` color in the theme. */
const SOFT = "#6b6266";

const LIGHT = "#ffffff";

/** Reordering or resizing this list changes artists' colors. */
const ARTIST_PALETTES: ArtistPalette[] = [
    { background: "#b80818", foreground: LIGHT, tone: "#ff8f7a" },
    { background: "#f3b71b", foreground: DARK, tone: "#a34a00" },
    { background: "#1747c9", foreground: LIGHT, tone: "#8fc1ff" },
    { background: "#f2a5bd", foreground: DARK, tone: "#a3123f" },
    { background: "#0b5b46", foreground: LIGHT, tone: "#7fe0b0" },
    { background: "#ef5b25", foreground: DARK, tone: "#6e1500" },
    { background: "#2a1a4a", foreground: LIGHT, tone: "#b79bff" },
    { background: "#a9d3e8", foreground: DARK, tone: "#0d4f86" },
    { background: "#7a1240", foreground: LIGHT, tone: "#ff9cc0" },
    { background: "#c9d64a", foreground: DARK, tone: "#4d5a00" },
    { background: "#0f6d80", foreground: LIGHT, tone: "#8fe6ee" },
    { background: "#c3b0ee", foreground: DARK, tone: "#4a1f9e" },
    { background: "#5a2d12", foreground: LIGHT, tone: "#f0a868" },
    { background: "#8fd6b4", foreground: DARK, tone: "#0b6247" },
    { background: "#c21f78", foreground: LIGHT, tone: "#ffb3dc" },
    { background: "#1d2b3a", foreground: LIGHT, tone: "#7fb0dc" },
];

const DEFAULT_PALETTE: ArtistPalette = {
    background: DARK,
    foreground: LIGHT,
    tone: SOFT,
};

/** Picks a stable palette from the Spotify ID alone, so there's nothing to store. */
const getArtistPalette = (id: string): ArtistPalette =>
    ARTIST_PALETTES[hash(id) % ARTIST_PALETTES.length] ?? DEFAULT_PALETTE;

export { ARTIST_PALETTES, DARK, DEFAULT_PALETTE, getArtistPalette, SOFT };
export type { ArtistPalette };
