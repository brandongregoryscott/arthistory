import type { ApiError } from "@repo/common";
import { Box, Heading, Spinner, Text } from "@chakra-ui/react";
import {
    getMilestones,
    getStories,
    getTopSongs,
    isRecent,
    isValidationError,
    toHistoryPoints,
} from "@repo/common";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { useTitle } from "react-use";
import { ArtistDetails } from "@/components/artist-details";
import { ArtistHero } from "@/components/artist-hero";
import { GUTTER, PageLayout } from "@/components/page-layout";
import {
    useGetArtistSnapshots,
    useListArtists,
    useListSongSnapshots,
} from "@/hooks";
import { getArtistName } from "@/utils/artist-name";
import { DEFAULT_PALETTE, getArtistPalette } from "@/utils/artist-palette";

type ArtistPageProps = {
    id: string;
};

type MessageProps = {
    description: string;
    title: string;
};

const ArtistRoute: React.FC = () => {
    const { id } = Route.useParams();

    // A new key per artist, so nothing from the last one shows while the next one loads.
    return <ArtistPage id={id} key={id} />;
};

const ArtistPage: React.FC<ArtistPageProps> = (props) => {
    const { id } = props;
    const {
        data: artists,
        error: artistError,
        isLoading: isArtistLoading,
    } = useListArtists({ ids: [id] });
    const {
        data: snapshots,
        error: snapshotsError,
        isLoading: isHistoryLoading,
    } = useGetArtistSnapshots({ id, resolution: "weekly" });
    // Not part of the loading or error states, so a songs failure never hides the history.
    const { data: songSnapshots = [] } = useListSongSnapshots({ id });
    const { milestones, points, stories } = useMemo(() => {
        const points = toHistoryPoints(snapshots ?? []);

        return {
            milestones: getMilestones(points),
            points,
            stories: getStories(points),
        };
    }, [snapshots]);
    const artist = artists?.[id];
    const error: ApiError | null = artistError ?? snapshotsError;
    const palette = getArtistPalette(id);
    const [first] = points;
    const latest = points.at(-1);
    const [story] = stories;
    const name = artist === undefined ? undefined : getArtistName(artist);

    useTitle(name === undefined ? "arthistory" : `${name} · arthistory`);

    if (isArtistLoading || isHistoryLoading) {
        return (
            <PageLayout
                hero={
                    <Box
                        aria-label="Loading artist"
                        minH="70vh"
                        px={GUTTER}
                        py="20"
                        role="status">
                        <Spinner size="xl" />
                    </Box>
                }
                palette={palette}
            />
        );
    }

    if (error !== null && !isValidationError(error)) {
        return (
            <PageLayout
                hero={
                    <Message
                        description="Something went wrong on our side. Reload the page to try again."
                        title="This page didn't load"
                    />
                }
                palette={DEFAULT_PALETTE}
            />
        );
    }

    if (artist === undefined || name === undefined) {
        return (
            <PageLayout
                hero={
                    <Message
                        description="Search for them above. If they aren't tracked yet, you can request them."
                        title="Artist not found"
                    />
                }
                palette={DEFAULT_PALETTE}
            />
        );
    }

    if (first === undefined || latest === undefined || story === undefined) {
        return (
            <PageLayout
                hero={
                    <Message
                        description="Nothing has been recorded for this artist yet."
                        title={name}
                    />
                }
                palette={palette}
            />
        );
    }

    const isCurrent = isRecent(latest.time);

    return (
        <PageLayout
            hero={
                <ArtistHero
                    artist={artist}
                    isCurrent={isCurrent}
                    latest={latest}
                    milestones={milestones}
                    palette={palette}
                    points={points}
                    story={story}
                />
            }
            palette={palette}>
            <ArtistDetails
                first={first}
                id={id}
                isCurrent={isCurrent}
                isSyncEnabled={artist.syncEnabled === true}
                latest={latest}
                milestones={milestones}
                palette={palette}
                topSongs={getTopSongs(songSnapshots)}
            />
        </PageLayout>
    );
};

const Message: React.FC<MessageProps> = (props) => {
    const { description, title } = props;

    return (
        <Box minH="50vh" px={GUTTER} py={{ base: "12", md: "20" }}>
            <Heading
                as="h1"
                fontSize={{ base: "56px", md: "104px" }}
                fontWeight="900"
                lineHeight="1"
                overflowWrap="anywhere">
                {title}
            </Heading>
            <Text fontSize="20px" maxW="46ch" mt="6">
                {description}
            </Text>
        </Box>
    );
};

const Route = createFileRoute("/artists/$id")({ component: ArtistRoute });

export { Route };
