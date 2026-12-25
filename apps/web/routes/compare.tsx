import { Box, Grid, Text } from "@chakra-ui/react";
import {
    compareArtists,
    DateUtils,
    getCurveScale,
    getWeeklyPoints,
    isRecent,
    DEFAULT_PALETTE,
} from "@repo/common";
import { createFileRoute } from "@tanstack/react-router";
import { isString, without } from "lodash-es";
import { useState } from "react";
import { useTitle } from "react-use";
import { ComparisonColumns } from "@/components/compare/comparison-columns";
import { ScaleToggle } from "@/components/compare/scale-toggle";
import { HeroHeading } from "@/components/hero-heading";
import { GUTTER, PageLayout } from "@/components/page-layout";
import { useComparedArtists } from "@/hooks";
import { Analytics } from "@/utils/analytics";
import { parseComparedIds } from "@/utils/parse-compared-ids";

type CompareSearch = {
    /** Spotify IDs, separated by commas. */
    ids?: string;
};

const Route = createFileRoute("/compare")({
    component: ComparePage,
    validateSearch,
});

function ComparePage() {
    useTitle("Compare artists · arthistory");

    const search = Route.useSearch();
    const navigate = Route.useNavigate();
    const [isScaleShared, setIsScaleShared] = useState(true);
    const ids = parseComparedIds(search.ids);
    const picks = useComparedArtists(ids);
    const artists = picks.flatMap((pick) => pick.artist ?? []);
    const drawn = artists.filter(
        (artist) => getWeeklyPoints(artist.points).length > 1
    );
    const { detail, growth, headline } = compareArtists(artists);
    const scale = getCurveScale(artists.map((artist) => artist.points));
    const isLoading = picks.some((pick) => pick.isLoading);
    const hasStopped = drawn.some(
        (artist) => !isRecent(artist.points.at(-1)?.time ?? 0)
    );

    const setIds = (nextIds: string[]) =>
        void navigate({
            replace: true,
            resetScroll: false,
            search: { ids: nextIds.join(",") },
        });

    const handleAdd = (id: string) => {
        const nextIds = [...ids, id];

        setIds(nextIds);
        Analytics.track("Comparison Changed", {
            action: "added",
            artistId: id,
            artistIds: nextIds,
        });
    };

    const handleRemove = (id: string) => {
        const nextIds = without(ids, id);

        setIds(nextIds);
        Analytics.track("Comparison Changed", {
            action: "removed",
            artistId: id,
            artistIds: nextIds,
        });
    };

    const handleScaleChange = (isShared: boolean) => setIsScaleShared(isShared);

    return (
        <PageLayout
            hero={
                <ComparisonColumns
                    growth={growth}
                    isScaleShared={isScaleShared}
                    onAdd={handleAdd}
                    onRemove={handleRemove}
                    picks={picks}
                    scale={scale}
                />
            }
            palette={DEFAULT_PALETTE}>
            <Grid
                alignItems="end"
                gap="8"
                minH="300px"
                px={GUTTER}
                py={{ base: "12", md: "20" }}
                templateColumns={{
                    base: "minmax(0,1fr)",
                    lg: "minmax(0,1.5fr) minmax(0,1fr)",
                }}>
                {/* Until everyone has loaded, the headline would be about the wrong artists. */}
                {!isLoading && (
                    <>
                        <HeroHeading letterSpacing="-.01em" lineHeight="1.04">
                            {headline}
                        </HeroHeading>
                        <Box>
                            <Text maxW="42ch" textStyle="lead">
                                {detail}
                            </Text>
                            {drawn.length > 1 && (
                                <Box mt="5">
                                    <ScaleToggle
                                        isShared={isScaleShared}
                                        onChange={handleScaleChange}
                                    />
                                    <Text
                                        color="soft"
                                        mt="3"
                                        textStyle="caption">
                                        Drawn from{" "}
                                        {DateUtils.formatShortMonth(
                                            scale.start
                                        )}{" "}
                                        to{" "}
                                        {DateUtils.formatShortMonth(scale.end)},{" "}
                                        {isScaleShared
                                            ? "all to the same scale."
                                            : "each to its own scale."}
                                        {hasStopped &&
                                            " Shapes end where the readings do."}
                                    </Text>
                                </Box>
                            )}
                        </Box>
                    </>
                )}
            </Grid>
        </PageLayout>
    );
}

function validateSearch(search: Record<string, unknown>): CompareSearch {
    return isString(search.ids) ? { ids: search.ids } : {};
}

export { Route };
