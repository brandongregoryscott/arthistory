import { Grid } from "@chakra-ui/react";
import { compareArtists, DEFAULT_PALETTE, getCurveScale } from "@repo/common";
import { createFileRoute } from "@tanstack/react-router";
import { isString, without } from "lodash-es";
import { useState } from "react";
import { useTitle } from "react-use";
import { ComparisonColumns } from "@/components/compare/comparison-columns";
import { ComparisonSummary } from "@/components/compare/comparison-summary";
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
    const { detail, growth, headline } = compareArtists(artists);
    const scale = getCurveScale(artists.map((artist) => artist.points));
    const isLoading = picks.some((pick) => pick.isLoading);

    const changeIds = (
        action: "added" | "removed",
        artistId: string,
        artistIds: string[]
    ) => {
        void navigate({
            replace: true,
            resetScroll: false,
            search: { ids: artistIds.join(",") },
        });
        Analytics.track("Comparison Changed", { action, artistId, artistIds });
    };

    const handleAdd = (id: string) => changeIds("added", id, [...ids, id]);

    const handleRemove = (id: string) =>
        changeIds("removed", id, without(ids, id));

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
                    <ComparisonSummary
                        artists={artists}
                        detail={detail}
                        headline={headline}
                        isScaleShared={isScaleShared}
                        onScaleChange={handleScaleChange}
                        scale={scale}
                    />
                )}
            </Grid>
        </PageLayout>
    );
}

function validateSearch(search: Record<string, unknown>): CompareSearch {
    return isString(search.ids) ? { ids: search.ids } : {};
}

export { Route };
