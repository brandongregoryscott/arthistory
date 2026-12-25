import type {
    ArtistWithTrackingStatus,
    HistoryPoint,
    Milestone,
    Story,
} from "@repo/common";
import { Box, Link as ChakraLink, Flex, Heading, Text } from "@chakra-ui/react";
import { DateUtils, getLatestWeeklyGain, NumberUtils } from "@repo/common";
import type { ArtistPalette } from "@/utils/artist-palette";
import { Analytics } from "@/utils/analytics";
import { getArtistName } from "@/utils/get-artist-name";
import { HistoryChart } from "./history-chart";
import { GUTTER } from "./page-layout";

type ArtistHeroProps = {
    artist: ArtistWithTrackingStatus;
    isCurrent: boolean;
    latest: HistoryPoint;
    milestones: Milestone[];
    palette: ArtistPalette;
    points: HistoryPoint[];
    story: Story;
};

type FactsOptions = Pick<ArtistHeroProps, "isCurrent" | "latest" | "points">;

type Fact = {
    label: string;
    value: string;
};

const ArtistHero: React.FC<ArtistHeroProps> = (props) => {
    const { artist, isCurrent, latest, milestones, palette, points, story } =
        props;
    const name = getArtistName(artist);
    const facts = getFacts({ isCurrent, latest, points });
    const spotifyUrl = artist.external_urls.spotify;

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
                {facts.map((fact) => {
                    const { label, value } = fact;

                    return (
                        <Box key={label}>
                            <Text
                                fontSize={{ base: "30px", md: "36px" }}
                                fontWeight="600"
                                letterSpacing="-.02em"
                                lineHeight="1.1">
                                {value}
                            </Text>
                            <Text>{label}</Text>
                        </Box>
                    );
                })}
                {spotifyUrl !== undefined && (
                    <ChakraLink
                        color="inherit"
                        href={spotifyUrl}
                        onClick={handleSpotifyClick}
                        textDecoration="underline">
                        Open in Spotify
                    </ChakraLink>
                )}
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

const getFacts = (options: FactsOptions): Fact[] => {
    const { isCurrent, latest, points } = options;
    const { followers, monthlyListeners, time } = latest;
    const facts = [
        {
            label: isCurrent
                ? "followers"
                : `followers on ${DateUtils.formatDay(time)}`,
            value: NumberUtils.formatNumber(followers),
        },
    ];
    const gain = getLatestWeeklyGain(points);
    const popularity = points.flatMap((point) => point.popularity ?? []).at(-1);

    if (monthlyListeners !== null) {
        facts.push({
            label: "monthly listeners",
            value: NumberUtils.formatNumber(monthlyListeners),
        });
    }

    if (isCurrent && gain !== undefined) {
        facts.push({
            label: "followers in the latest week",
            value: NumberUtils.formatChange(gain),
        });
    }

    // Spotify stopped publishing popularity, so it only describes archived histories.
    if (!isCurrent && popularity !== undefined) {
        facts.push({
            label: "last popularity score",
            value: `${popularity} of 100`,
        });
    }

    return facts;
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
