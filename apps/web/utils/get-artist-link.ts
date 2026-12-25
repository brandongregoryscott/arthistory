import type { ArtistWithTrackingStatus } from "@repo/common";
import { linkOptions } from "@tanstack/react-router";

declare module "@tanstack/react-router" {
    // eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- Typed history state requires module augmentation.
    interface HistoryState {
        /** Lets the artist page load without looking up the slug first. */
        artistId?: string;
    }
}

type LinkedArtist = Pick<ArtistWithTrackingStatus, "id" | "slug">;

/** Props for a link to an artist's page. Artists without a slug are linked by their Spotify ID. */
const getArtistLink = (artist: LinkedArtist) => {
    const { id, slug } = artist;
    const idOrSlug = slug ?? id;

    return linkOptions({
        params: { id: idOrSlug },
        state: { artistId: id },
        to: "/artists/$id",
    });
};

export { getArtistLink };
