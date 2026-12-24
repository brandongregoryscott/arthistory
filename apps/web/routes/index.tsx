import type { Home } from "@repo/common";
import { Box, Heading, Text } from "@chakra-ui/react";
import { createFileRoute } from "@tanstack/react-router";
import { useTitle } from "react-use";
import { FeaturedArtist } from "@/components/featured-artist";
import { HeroLoading } from "@/components/hero-loading";
import { HomeShelves } from "@/components/home-shelves";
import { GUTTER, PageLayout } from "@/components/page-layout";
import { useGetHome } from "@/hooks";
import { DEFAULT_PALETTE, getArtistPalette } from "@/utils/artist-palette";

type HomeHeroProps = {
    featured: Home["featured"];
    isLoading: boolean;
};

const HomePage: React.FC = () => {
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
};

const HomeHero: React.FC<HomeHeroProps> = (props) => {
    const { featured, isLoading } = props;

    if (isLoading) {
        return <HeroLoading label="Loading artists" />;
    }

    if (featured !== null) {
        return <FeaturedArtist artist={featured} />;
    }

    return (
        <Box px={GUTTER} py={{ base: "12", md: "20" }}>
            <Heading
                as="h1"
                fontSize={{ base: "54px", md: "88px", xl: "106px" }}
                fontWeight="900"
                lineHeight="1"
                maxW="14ch">
                See how an artist's following grew
            </Heading>
            <Text fontSize="20px" maxW="46ch" mt="6">
                Search for an artist to see their Spotify followers over time.
            </Text>
        </Box>
    );
};

const Route = createFileRoute("/")({ component: HomePage });

export { Route };
