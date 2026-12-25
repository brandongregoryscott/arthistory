import type { ArtistCover, Home } from "@repo/common";
import { getHomeArtists } from "@repo/common";
import { isEmpty } from "lodash-es";
import { getArtistPalette } from "./artist-palette";
import { hash } from "./hash";

class ArtistCoverUtils {
    /**
     * Keeps the ranking, but brings the next cover forward when two of the same color would touch.
     * Looking back two covers also handles the two-column layout on phones.
     */
    static arrange(covers: ArtistCover[]): ArtistCover[] {
        const remaining = [...covers];
        const arranged: ArtistCover[] = [];

        while (!isEmpty(remaining)) {
            const nearby = arranged
                .slice(-2)
                .map((cover) => getArtistPalette(cover.id));
            const next = remaining.findIndex(
                (cover) => !nearby.includes(getArtistPalette(cover.id))
            );

            arranged.push(...remaining.splice(Math.max(0, next), 1));
        }

        return arranged;
    }

    /** Steps through the home page's artists. Anyone else starts from a spot picked by their ID. */
    static getNext(home: Home, id: string): ArtistCover | undefined {
        const covers = getHomeArtists(home);
        const position = covers.findIndex((cover) => cover.id === id);

        if (position === -1) {
            return covers[hash(id) % covers.length];
        }

        return covers.length > 1
            ? covers[(position + 1) % covers.length]
            : undefined;
    }
}

export { ArtistCoverUtils };
