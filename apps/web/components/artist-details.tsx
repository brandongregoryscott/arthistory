import type { HistoryPoint, Milestone, TopSongs } from "@repo/common";
import { Flex, Grid } from "@chakra-ui/react";
import type { ArtistPalette } from "@/utils/artist-palette";
import { Milestones } from "./milestones";
import { GUTTER } from "./page-layout";
import { PausedHistory } from "./paused-history";
import { TopSongsSection } from "./top-songs-section";

type ArtistDetailsProps = {
    first: HistoryPoint;
    id: string;
    isCurrent: boolean;
    isSyncEnabled: boolean;
    latest: HistoryPoint;
    milestones: Milestone[];
    palette: ArtistPalette;
    topSongs: TopSongs | undefined;
};

const ArtistDetails: React.FC<ArtistDetailsProps> = (props) => {
    const {
        first,
        id,
        isCurrent,
        isSyncEnabled,
        latest,
        milestones,
        palette,
        topSongs,
    } = props;
    const hasMainColumn = !isCurrent || topSongs !== undefined;

    return (
        <Grid
            gap={{ base: "14", lg: "20" }}
            px={GUTTER}
            py={{ base: "12", md: "20" }}
            templateColumns={{
                base: "minmax(0,1fr)",
                lg: hasMainColumn
                    ? "minmax(0,1.35fr) minmax(0,1fr)"
                    : "minmax(0,1fr)",
            }}>
            {hasMainColumn && (
                <Flex direction="column" gap="14">
                    {!isCurrent && (
                        <PausedHistory
                            id={id}
                            isSyncEnabled={isSyncEnabled}
                            latest={latest}
                            palette={palette}
                        />
                    )}
                    {topSongs !== undefined && (
                        <TopSongsSection
                            palette={palette}
                            topSongs={topSongs}
                        />
                    )}
                </Flex>
            )}
            <Milestones first={first} milestones={milestones} />
        </Grid>
    );
};

export { ArtistDetails };
