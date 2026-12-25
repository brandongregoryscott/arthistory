import type { ArtistCover, StoryKind } from "@repo/common";
import { Box, Button, Grid, Text } from "@chakra-ui/react";
import {
    getLatestWeeklyGain,
    NumberUtils,
    toHistoryPoints,
    getArtistPalette,
} from "@repo/common";
import { Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { HistoryChart } from "@/components/artist/history-chart";
import { HeroHeading } from "@/components/hero-heading";
import { GUTTER } from "@/components/page-layout";
import { useGetArtistSnapshots } from "@/hooks";
import { Analytics } from "@/utils/analytics";
import { CHART_HEIGHT_PX } from "@/utils/chart-geometry";
import { getArtistLink } from "@/utils/get-artist-link";

type FeaturedArtistProps = {
    artist: ArtistCover;
};

/** These already say what happened in the latest week. */
const WEEKLY_STORIES: StoryKind[] = ["steady", "surge"];

const FeaturedArtist: React.FC<FeaturedArtistProps> = (props) => {
    const { artist } = props;
    const { id, name, story } = artist;
    const palette = getArtistPalette(id);
    const { data: snapshots, isError } = useGetArtistSnapshots({
        id,
        resolution: "weekly",
    });
    const points = useMemo(() => toHistoryPoints(snapshots ?? []), [snapshots]);
    const gain = Math.round(getLatestWeeklyGain(points) ?? 0);

    const handleClick = () =>
        Analytics.track("Artist Selected", {
            artistId: id,
            source: "featured artist",
        });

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
                <HeroHeading letterSpacing="-.01em" lineHeight="1">
                    {name}: {story.headline}
                </HeroHeading>
                <Box pb="2">
                    <Text maxW="38ch" textStyle="lead">
                        {story.detail}
                        {gain > 0 &&
                            !WEEKLY_STORIES.includes(story.kind) &&
                            ` Up ${NumberUtils.formatNumber(gain)} in the latest week.`}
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
                        <Link {...getArtistLink(artist)} onClick={handleClick}>
                            See the full history
                        </Link>
                    </Button>
                </Box>
            </Grid>
            {!isError && (
                // Holds the chart's place while it loads, so the shelves don't jump.
                <Box
                    minH={CHART_HEIGHT_PX}
                    px={{ base: "2", md: "10", xl: "16" }}>
                    {points.length > 1 && (
                        <HistoryChart
                            milestones={[]}
                            name={name}
                            palette={palette}
                            points={points}
                            story={story}
                        />
                    )}
                </Box>
            )}
        </Box>
    );
};

export { FeaturedArtist };
