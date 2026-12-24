import type { HistoryPoint, Milestone, TopSongs } from "@repo/common";
import { Box, Flex, Grid, Text } from "@chakra-ui/react";
import { formatShortMonth } from "@repo/common";
import { isEmpty } from "lodash";
import type { ArtistPalette } from "@/utils/artist-palette";
import { formatCompact } from "@/utils/format";
import { GUTTER } from "./page-layout";
import { RequestArtistButton } from "./request-artist-button";
import { SectionHeading } from "./section-heading";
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

type PausedHistoryProps = Pick<
    ArtistDetailsProps,
    "id" | "isSyncEnabled" | "latest" | "palette"
>;

type MilestonesProps = Pick<ArtistDetailsProps, "first" | "milestones">;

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

const PausedHistory: React.FC<PausedHistoryProps> = (props) => {
    const { id, isSyncEnabled, latest, palette } = props;

    return (
        <Box as="section">
            <SectionHeading>
                This history pauses in {formatShortMonth(latest.time)}
            </SectionHeading>
            {isSyncEnabled ? (
                <Text fontSize="19px" maxW="46ch" mt="4">
                    Weekly updates are on for this artist. New numbers will show
                    up here after the next one.
                </Text>
            ) : (
                <>
                    <Text fontSize="19px" maxW="46ch" mt="4">
                        This artist isn't on weekly updates right now. Send a
                        request if you'd like to see this history continue.
                    </Text>
                    <RequestArtistButton
                        _disabled={{ opacity: 1 }}
                        bg={palette.background}
                        borderRadius="full"
                        color={palette.foreground}
                        fontSize="17px"
                        fontWeight="600"
                        h="52px"
                        id={id}
                        mt="6"
                        px="7">
                        Request weekly updates
                    </RequestArtistButton>
                </>
            )}
        </Box>
    );
};

const Milestones: React.FC<MilestonesProps> = (props) => {
    const { first, milestones } = props;

    return (
        <Box as="section">
            <SectionHeading>Milestones</SectionHeading>
            {isEmpty(milestones) ? (
                <Text color="soft" mt="6">
                    None passed since tracking began in{" "}
                    {formatShortMonth(first.time)}.
                </Text>
            ) : (
                <Grid
                    columnGap="10"
                    mt="6"
                    rowGap="7"
                    // As many 250px columns as fit, up to three.
                    templateColumns="repeat(auto-fill, minmax(min(100%, max(250px, 30%)), 1fr))">
                    {milestones
                        .slice(-6)
                        .reverse()
                        .map((milestone) => (
                            <Box key={milestone.followers}>
                                <Text
                                    fontFamily="heading"
                                    fontSize="40px"
                                    fontWeight="800"
                                    lineHeight="1">
                                    {formatCompact(milestone.followers)}
                                </Text>
                                <Text
                                    color={milestone.isExact ? "ink" : "soft"}>
                                    {formatMilestoneDate(milestone)}
                                </Text>
                            </Box>
                        ))}
                </Grid>
            )}
        </Box>
    );
};

const formatMilestoneDate = (milestone: Milestone): string => {
    const { after, before, isExact } = milestone;
    const from = formatShortMonth(before);
    const to = formatShortMonth(after);

    return isExact || from === to ? to : `Between ${from} and ${to}`;
};

export { ArtistDetails };
