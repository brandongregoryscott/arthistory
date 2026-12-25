import { SpotifyUtils } from "@repo/common";
import { createFileRoute } from "@tanstack/react-router";
import { ArtistBySlug } from "@/components/artist/artist-by-slug";
import { ArtistPage } from "@/components/artist/artist-page";

const Route = createFileRoute("/artists/$id")({
    // Read here so it stays with this page. The router's location changes before the page does.
    beforeLoad: (options) => ({
        linkedId: options.location.state.artistId,
    }),
    component: ArtistRoute,
});

/** The address has the artist's slug or their Spotify ID. */
function ArtistRoute() {
    const { id: idOrSlug } = Route.useParams();
    const { linkedId } = Route.useRouteContext();
    const id = SpotifyUtils.isId(idOrSlug) ? idOrSlug : linkedId;

    // A new key per artist, so nothing from the last one shows while the next one loads.
    return id === undefined ? (
        <ArtistBySlug key={idOrSlug} slug={idOrSlug} />
    ) : (
        <ArtistPage id={id} key={id} />
    );
}

export { Route };
