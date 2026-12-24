import type { HistoryPoint, Milestone } from "@repo/common";
import { Box, Button, Grid, Heading, Text } from "@chakra-ui/react";
import { isEmpty } from "lodash";
import type { ArtistPalette } from "@/utils/artist-palette";
import { useRequestArtist } from "@/hooks";
import { formatCompact, formatMonth } from "@/utils/format";
import { GUTTER } from "./page-layout";

type ArtistDetailsProps = {
    first: HistoryPoint;
    isCurrent: boolean;
    latest: HistoryPoint;
    milestones: Milestone[];
    palette: ArtistPalette;
} & PausedHistoryActionProps;

type PausedHistoryProps = Pick<
    ArtistDetailsProps,
    "id" | "isSyncEnabled" | "latest" | "palette"
>;

type PausedHistoryActionProps = {
    id: string;
    isSyncEnabled: boolean;
};

type MilestonesProps = Pick<ArtistDetailsProps, "first" | "milestones">;

const HEADING_SIZE = { base: "40px", md: "56px" };

const ArtistDetails: React.FC<ArtistDetailsProps> = (props) => {
    const { first, id, isCurrent, isSyncEnabled, latest, milestones } = props;

    return (
        <Grid
            gap={{ base: "14", lg: "20" }}
            px={GUTTER}
            py={{ base: "12", md: "20" }}
            templateColumns={{
                base: "minmax(0,1fr)",
                lg: isCurrent
                    ? "minmax(0,1fr)"
                    : "minmax(0,1.35fr) minmax(0,1fr)",
            }}>
            {!isCurrent && (
                <PausedHistory
                    id={id}
                    isSyncEnabled={isSyncEnabled}
                    latest={latest}
                    palette={props.palette}
                />
            )}
            <Milestones first={first} milestones={milestones} />
        </Grid>
    );
};

const PausedHistory: React.FC<PausedHistoryProps> = (props) => {
    const { id, isSyncEnabled, latest, palette } = props;
    const { isError, isPending, isSuccess, mutate } = useRequestArtist();

    const handleRequestClick = () => mutate({ id });

    return (
        <Box as="section">
            <Heading
                as="h2"
                fontSize={HEADING_SIZE}
                fontWeight="900"
                lineHeight="1">
                This history pauses in {formatMonth(latest.time)}
            </Heading>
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
                    <Button
                        _disabled={{ opacity: 1 }}
                        bg={palette.background}
                        borderRadius="full"
                        color={palette.foreground}
                        disabled={isPending || isSuccess}
                        fontSize="17px"
                        fontWeight="600"
                        h="52px"
                        mt="6"
                        onClick={handleRequestClick}
                        px="7">
                        {isSuccess ? "Request sent" : "Request weekly updates"}
                    </Button>
                    {isError && (
                        <Text mt="3" role="alert">
                            That didn't go through. Try again in a minute.
                        </Text>
                    )}
                </>
            )}
        </Box>
    );
};

const Milestones: React.FC<MilestonesProps> = (props) => {
    const { first, milestones } = props;

    return (
        <Box as="section">
            <Heading
                as="h2"
                fontSize={HEADING_SIZE}
                fontWeight="900"
                lineHeight="1"
                mb="6">
                Milestones
            </Heading>
            {isEmpty(milestones) ? (
                <Text color="soft">
                    None passed since tracking began in{" "}
                    {formatMonth(first.time)}.
                </Text>
            ) : (
                <Grid
                    columnGap="10"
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

    return isExact
        ? formatMonth(after)
        : `Between ${formatMonth(before)} and ${formatMonth(after)}`;
};

export { ArtistDetails };
