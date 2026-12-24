import type { ArtistCover, StoryKind } from "@repo/common";
import { Box, Button, Grid, Heading, Text } from "@chakra-ui/react";
import {
    formatNumber,
    getLatestWeeklyGain,
    toHistoryPoints,
} from "@repo/common";
import { Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { useGetArtistSnapshots } from "@/hooks";
import { getArtistPalette } from "@/utils/artist-palette";
import { CHART_HEIGHT, HistoryChart } from "./history-chart";
import { GUTTER } from "./page-layout";

type FeaturedArtistProps = {
    artist: ArtistCover;
};

/** These already say what happened in the latest week. */
const WEEKLY_STORIES: StoryKind[] = ["steady", "surge"];

const FeaturedArtist: React.FC<FeaturedArtistProps> = (props) => {
    const { id, name, story } = props.artist;
    const palette = getArtistPalette(id);
    const { data: snapshots, isError } = useGetArtistSnapshots({
        id,
        resolution: "weekly",
    });
    const points = useMemo(() => toHistoryPoints(snapshots ?? []), [snapshots]);
    const gain = Math.round(getLatestWeeklyGain(points) ?? 0);

    return (
        <Box>
            <Grid
                alignItems="end"
                gap={{ base: "6", lg: "12" }}
                pb="4"
                pt={{ base: "6", md: "10" }}
                px={GUTTER}
                templateColumns={{
                    base: "minmax(0,1fr)",
                    lg: "minmax(0,1.5fr) minmax(0,1fr)",
                }}>
                <Heading
                    as="h1"
                    fontSize={{ base: "54px", md: "88px", xl: "106px" }}
                    fontWeight="900"
                    letterSpacing="-.01em"
                    lineHeight="1"
                    overflowWrap="anywhere">
                    {name}: {story.headline}
                </Heading>
                <Box pb="2">
                    <Text fontSize="19px" maxW="38ch">
                        {story.detail}
                        {gain > 0 &&
                            !WEEKLY_STORIES.includes(story.kind) &&
                            ` Up ${formatNumber(gain)} in the latest week.`}
                    </Text>
                    <Button
                        asChild={true}
                        bg={palette.foreground}
                        borderRadius="full"
                        color={palette.background}
                        fontSize="16px"
                        fontWeight="600"
                        h="48px"
                        mt="5"
                        px="6">
                        <Link params={{ id }} to="/artists/$id">
                            See the full history
                        </Link>
                    </Button>
                </Box>
            </Grid>
            {!isError && (
                // Holds the chart's place while it loads, so the shelves don't jump.
                <Box
                    minH={{
                        base: `${CHART_HEIGHT.base}px`,
                        md: `${CHART_HEIGHT.md}px`,
                    }}
                    px={{ base: "2", md: "10", xl: "16" }}>
                    {points.length > 1 && (
                        <HistoryChart
                            label={`${name}'s Spotify followers over time. ${story.detail}`}
                            milestones={[]}
                            palette={palette}
                            points={points}
                        />
                    )}
                </Box>
            )}
        </Box>
    );
};

export { FeaturedArtist };
