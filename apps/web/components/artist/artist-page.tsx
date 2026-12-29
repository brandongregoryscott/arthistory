import {
    getMilestones,
    getStories,
    getTopSongs,
    isRecent,
    toHistoryPoints,
    getArtistPalette,
    getArtistName,
} from "@repo/common";
import { Navigate } from "@tanstack/react-router";
import { useMemo } from "react";
import { useTitle } from "react-use";
import { HeroLoading } from "@/components/hero-loading";
import { MessagePage } from "@/components/message-page";
import { PageLayout } from "@/components/page-layout";
import {
    useGetArtistSnapshots,
    useListArtists,
    useListSongSnapshots,
    useTrackArtistView,
} from "@/hooks";
import { getArtistLink } from "@/utils/get-artist-link";
import { ArtistDetails } from "./artist-details";
import { ArtistHero } from "./artist-hero";
import { ArtistLoadError } from "./artist-load-error";
import { NextArtist } from "./next-artist";
import { StartTrackingButton } from "./start-tracking-button";

type ArtistPageProps = {
    id: string;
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
    const isMerged = artist !== undefined && artist.id !== id;
    const error = artistError ?? snapshotsError;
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
            !isMerged &&
            error === null,
        isSyncEnabled: artist?.syncEnabled === true,
        readingCount: points.length,
    });

    if (isMerged) {
        return <Navigate {...getArtistLink(artist)} replace={true} />;
    }

    if (isArtistLoading || isHistoryLoading) {
        return (
            <PageLayout
                hero={<HeroLoading label="Loading artist" />}
                palette={palette}
            />
        );
    }

    if (error !== null) {
        return <ArtistLoadError />;
    }

    if (artist === undefined || name === undefined) {
        return (
            <MessagePage
                description="Start tracking them to record their followers every week from now on."
                palette={palette}
                title="This artist isn't here yet">
                <StartTrackingButton id={id} palette={palette} />
            </MessagePage>
        );
    }

    if (first === undefined && artist.syncEnabled === true) {
        return (
            <MessagePage
                description="They've just been added. Their first numbers usually arrive within a few minutes. Reload the page to see them."
                palette={palette}
                title={name}
            />
        );
    }

    if (first === undefined || latest === undefined || story === undefined) {
        return (
            <MessagePage
                description="Nothing has been recorded for this artist yet."
                palette={palette}
                title={name}>
                <StartTrackingButton id={id} palette={palette} />
            </MessagePage>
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

export { ArtistPage };
