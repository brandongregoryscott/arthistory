import type { ApiError } from "@repo/common";
import {
    getMilestones,
    getStories,
    getTopSongs,
    isRecent,
    isSpotifyId,
    isValidationError,
    toHistoryPoints,
} from "@repo/common";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { useTitle } from "react-use";
import type { ArtistPalette } from "@/utils/artist-palette";
import { ArtistDetails } from "@/components/artist-details";
import { ArtistHero } from "@/components/artist-hero";
import { HeroLoading } from "@/components/hero-loading";
import { HeroMessage } from "@/components/hero-message";
import { NextArtist } from "@/components/next-artist";
import { PageLayout } from "@/components/page-layout";
import { WeeklyUpdatesButton } from "@/components/weekly-updates-button";
import {
    useGetArtistSnapshots,
    useListArtists,
    useListSongSnapshots,
    useTrackArtistView,
} from "@/hooks";
import { getArtistName } from "@/utils/artist-name";
import { DEFAULT_PALETTE, getArtistPalette } from "@/utils/artist-palette";

type ArtistPageProps = {
    id: string;
};

type StartTrackingButtonProps = {
    id: string;
    palette: ArtistPalette;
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
    const { data: songSnapshots = [], isLoading: areSongsLoading } =
        useListSongSnapshots({ id });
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
    const topSongs = getTopSongs(songSnapshots);
    const [first] = points;
    const latest = points.at(-1);
    const [story] = stories;
    const name = artist === undefined ? undefined : getArtistName(artist);

    useTitle(name === undefined ? "arthistory" : `${name} · arthistory`);
    useTrackArtistView({
        artistId: id,
        hasTopSongs: topSongs !== undefined,
        isFound: artist !== undefined,
        isReady:
            !isArtistLoading &&
            !isHistoryLoading &&
            !areSongsLoading &&
            error === null,
        isSyncEnabled: artist?.syncEnabled === true,
        readingCount: points.length,
    });

    if (isArtistLoading || isHistoryLoading) {
        return (
            <PageLayout
                hero={<HeroLoading label="Loading artist" />}
                palette={palette}
            />
        );
    }

    if (error !== null && !isValidationError(error)) {
        return (
            <PageLayout
                hero={
                    <HeroMessage
                        description="Something went wrong on our side. Reload the page to try again."
                        title="This page didn't load"
                    />
                }
                palette={DEFAULT_PALETTE}
            />
        );
    }

    if (artist === undefined && isSpotifyId(id)) {
        return (
            <PageLayout
                hero={
                    <HeroMessage
                        description="Start tracking them to record their followers every week from now on."
                        title="This artist isn't here yet">
                        <StartTrackingButton id={id} palette={palette} />
                    </HeroMessage>
                }
                palette={palette}
            />
        );
    }

    if (artist === undefined || name === undefined) {
        return (
            <PageLayout
                hero={
                    <HeroMessage
                        description="Search for them above, or paste their Spotify link there to add them."
                        title="Artist not found"
                    />
                }
                palette={DEFAULT_PALETTE}
            />
        );
    }

    if (first === undefined && artist.syncEnabled === true) {
        return (
            <PageLayout
                hero={
                    <HeroMessage
                        description="They've just been added. Their first numbers usually arrive within a few minutes. Reload the page to see them."
                        title={name}
                    />
                }
                palette={palette}
            />
        );
    }

    if (first === undefined || latest === undefined || story === undefined) {
        return (
            <PageLayout
                hero={
                    <HeroMessage
                        description="Nothing has been recorded for this artist yet."
                        title={name}>
                        <StartTrackingButton id={id} palette={palette} />
                    </HeroMessage>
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
                topSongs={topSongs}
            />
            <NextArtist id={id} />
        </PageLayout>
    );
};

const StartTrackingButton: React.FC<StartTrackingButtonProps> = (props) => {
    const { id, palette } = props;

    return (
        <WeeklyUpdatesButton
            bg={palette.foreground}
            color={palette.background}
            id={id}>
            Start tracking
        </WeeklyUpdatesButton>
    );
};

const Route = createFileRoute("/artists/$id")({ component: ArtistRoute });

export { Route };
