import { createFileRoute } from "@tanstack/react-router";
import { ArtistPage } from "@/components/artist-page";

const Route = createFileRoute("/artists/$id")({ component: ArtistRoute });

function ArtistRoute() {
    const { id } = Route.useParams();

    // A new key per artist, so nothing from the last one shows while the next one loads.
    return <ArtistPage id={id} key={id} />;
}

export { Route };
