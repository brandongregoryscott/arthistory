import type {
    Artist,
    HistoryPoint,
    Milestone,
    Story,
    ArtistPalette,
} from "@repo/common";
import { Box, Link as ChakraLink, Flex, Heading, Text } from "@chakra-ui/react";
import { getArtistName, SpotifyUtils } from "@repo/common";
import { GUTTER } from "@/components/page-layout";
import { Analytics } from "@/utils/analytics";
import { ArtistFacts } from "./artist-facts";
import { HistoryChart } from "./history-chart";

type ArtistHeroProps = {
    artist: Artist;
    isCurrent: boolean;
    latest: HistoryPoint;
    milestones: Milestone[];
    palette: ArtistPalette;
    points: HistoryPoint[];
    story: Story;
};

const ArtistHero: React.FC<ArtistHeroProps> = (props) => {
    const { artist, isCurrent, latest, milestones, palette, points, story } =
        props;
    const name = getArtistName(artist);

    const handleSpotifyClick = () =>
        Analytics.track("Spotify Opened", {
            spotifyId: artist.id,
            type: "artist",
        });

    return (
        <Box px={GUTTER}>
            <Heading
                as="h1"
                fontSize={getNameSize(name)}
                fontWeight="900"
                letterSpacing="-.02em"
                lineHeight=".95"
                overflowWrap="anywhere"
                pt={{ base: "4", md: "6" }}>
                {name}
            </Heading>
            <Text
                fontFamily="heading"
                fontSize={{ base: "34px", md: "52px" }}
                fontWeight="800"
                lineHeight="1.05"
                mt={{ base: "8", md: "14" }}>
                {story.headline}
            </Text>
            <Text fontSize={{ base: "17px", md: "20px" }} mt="2">
                {story.detail}
            </Text>
            <Flex
                align="flex-end"
                columnGap="10"
                flexWrap="wrap"
                mt={{ base: "6", md: "8" }}
                rowGap="4">
                <ArtistFacts
                    isCurrent={isCurrent}
                    latest={latest}
                    points={points}
                />
                <ChakraLink
                    color="inherit"
                    href={SpotifyUtils.getArtistUrl(artist.id)}
                    onClick={handleSpotifyClick}
                    textDecoration="underline">
                    Open in Spotify
                </ChakraLink>
            </Flex>
            {/* One reading has no line to draw. */}
            {points.length > 1 ? (
                <Box mt="5" mx={{ base: "-3", md: "0" }}>
                    <HistoryChart
                        milestones={milestones
                            .filter((milestone) => milestone.isExact)
                            .slice(-3)}
                        name={name}
                        palette={palette}
                        points={points}
                        story={story}
                    />
                </Box>
            ) : (
                <Box h={{ base: "12", md: "20" }} />
            )}
        </Box>
    );
};

const getNameSize = (name: string) => {
    if (name.length > 28) {
        return { base: "44px", md: "72px", xl: "88px" };
    }

    if (name.length > 14) {
        return { base: "60px", md: "104px", xl: "132px" };
    }

    return {
        base: name.length > 9 ? "64px" : "88px",
        md: "150px",
        xl: "200px",
    };
};

export { ArtistHero };
