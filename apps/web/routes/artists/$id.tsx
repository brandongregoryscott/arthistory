import { isSpotifyId } from "@repo/common";
import { createFileRoute, useLocation } from "@tanstack/react-router";
import { ArtistBySlug } from "@/components/artist-by-slug";
import { ArtistPage } from "@/components/artist-page";

const Route = createFileRoute("/artists/$id")({ component: ArtistRoute });

/** The address has the artist's slug or their Spotify ID. */
function ArtistRoute() {
    const { id: idOrSlug } = Route.useParams();
    const linkedId = useLocation({
        select: (location) => location.state.artistId,
    });
    const id = isSpotifyId(idOrSlug) ? idOrSlug : linkedId;

    // A new key per artist, so nothing from the last one shows while the next one loads.
    return id === undefined ? (
        <ArtistBySlug key={idOrSlug} slug={idOrSlug} />
    ) : (
        <ArtistPage id={id} key={id} />
    );
}

export { Route };
