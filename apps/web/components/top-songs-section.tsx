import type { TopSong, TopSongs } from "@repo/common";
import { Box, Link as ChakraLink, Grid, Text } from "@chakra-ui/react";
import { isRecent } from "@repo/common";
import type { ArtistPalette } from "@/utils/artist-palette";
import { trackEvent } from "@/utils/analytics";
import { formatCompact, formatDay } from "@/utils/format";
import { SectionHeading } from "./section-heading";

type TopSongsSectionProps = {
    palette: ArtistPalette;
    topSongs: TopSongs;
};

type SongRowProps = {
    barColor: string;
    /** Plays of the fastest-growing song, which gets a full-width bar. */
    maxWeeklyPlays: number;
    rank: number;
    song: TopSong;
};

const TopSongsSection: React.FC<TopSongsSectionProps> = (props) => {
    const { palette, topSongs } = props;
    const { songs, time } = topSongs;
    const [leader] = songs;
    const maxWeeklyPlays = leader?.weeklyPlays ?? 0;

    return (
        <Box as="section">
            <SectionHeading>
                {leader !== undefined && maxWeeklyPlays > 0 && isRecent(time)
                    ? `${leader.name} is gaining the most plays`
                    : "Top songs"}
            </SectionHeading>
            <Text color="soft" mb="6" mt="3">
                {getCaption(topSongs)}
            </Text>
            <Box as="ol" listStyleType="none">
                {songs.map((song, index) => (
                    <SongRow
                        barColor={index === 0 ? palette.background : "bar"}
                        key={song.spotifyId}
                        maxWeeklyPlays={maxWeeklyPlays}
                        rank={index + 1}
                        song={song}
                    />
                ))}
            </Box>
        </Box>
    );
};

const SongRow: React.FC<SongRowProps> = (props) => {
    const { barColor, maxWeeklyPlays, rank, song } = props;
    const { name, spotifyId, totalPlays, weeklyPlays = 0 } = song;
    const change = getChangeLabel(song);

    const handleSongClick = () =>
        trackEvent("Spotify Opened", { spotifyId, type: "song" });

    return (
        <Grid
            alignItems="center"
            as="li"
            borderColor="ink"
            borderTopWidth="2px"
            columnGap="4"
            py="4"
            templateColumns={{
                base: "24px minmax(0,1fr) auto",
                md: "32px minmax(0,1fr) minmax(0,1.4fr) 110px",
            }}>
            <Text color="soft" fontSize="18px">
                {rank}
            </Text>
            <ChakraLink
                color="ink"
                fontSize="20px"
                fontWeight="600"
                href={`https://open.spotify.com/track/${spotifyId}`}
                lineHeight="1.25"
                onClick={handleSongClick}
                overflowWrap="anywhere">
                {name}
            </ChakraLink>
            <Box display={{ base: "none", md: "block" }}>
                {weeklyPlays > 0 && (
                    <Box
                        bg={barColor}
                        borderRightRadius="4px"
                        h="22px"
                        minW="2px"
                        w={`${(weeklyPlays / maxWeeklyPlays) * 100}%`}
                    />
                )}
            </Box>
            <Box textAlign="right">
                {change !== undefined && (
                    <Text fontSize="18px" fontWeight="600">
                        {change}
                    </Text>
                )}
                <Text color="soft" fontSize="14px">
                    {totalPlays === undefined
                        ? "No count yet"
                        : `${formatCompact(totalPlays)} total`}
                </Text>
            </Box>
        </Grid>
    );
};

const getCaption = (topSongs: TopSongs): string => {
    const { songs, time } = topSongs;

    if (songs.some((song) => song.weeklyPlays !== undefined)) {
        return `Plays added in the week to ${formatDay(time)}`;
    }

    return songs.some((song) => song.totalPlays !== undefined)
        ? `Total plays on ${formatDay(time)}`
        : "Spotify hasn't published play counts for these songs";
};

const getChangeLabel = (song: TopSong): string | undefined => {
    const { isNew, weeklyPlays } = song;

    if (isNew) {
        return "New";
    }

    if (weeklyPlays === undefined) {
        return undefined;
    }

    return weeklyPlays === 0 ? "No change" : `+${formatCompact(weeklyPlays)}`;
};

export { TopSongsSection };
