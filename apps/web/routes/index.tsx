import { createFileRoute } from "@tanstack/react-router";
import { useTitle } from "react-use";
import { HomeHero } from "@/components/home-hero";
import { HomeShelves } from "@/components/home-shelves";
import { PageLayout } from "@/components/page-layout";
import { useGetHome } from "@/hooks";
import { DEFAULT_PALETTE, getArtistPalette } from "@/utils/artist-palette";

const Route = createFileRoute("/")({ component: HomePage });

function HomePage() {
    useTitle("arthistory");

    // Without it the page still has search and requests, so errors aren't shown.
    const { data: home, isLoading } = useGetHome();
    const featured = home?.featured ?? null;

    return (
        <PageLayout
            hero={<HomeHero featured={featured} isLoading={isLoading} />}
            palette={
                featured === null
                    ? DEFAULT_PALETTE
                    : getArtistPalette(featured.id)
            }>
            <HomeShelves shelves={home?.shelves ?? []} />
        </PageLayout>
    );
}

export { Route };
