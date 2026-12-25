import type { TopSongs } from "@repo/common";
import { Box, Text } from "@chakra-ui/react";
import { isRecent, DateUtils } from "@repo/common";
import type { ArtistPalette } from "@/utils/artist-palette";
import { SectionHeading } from "./section-heading";
import { SongRow } from "./song-row";

type TopSongsSectionProps = {
    palette: ArtistPalette;
    topSongs: TopSongs;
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

const getCaption = (topSongs: TopSongs): string => {
    const { songs, time } = topSongs;

    if (songs.some((song) => song.weeklyPlays !== undefined)) {
        return `Plays added in the week to ${DateUtils.formatDay(time)}`;
    }

    return songs.some((song) => song.totalPlays !== undefined)
        ? `Total plays on ${DateUtils.formatDay(time)}`
        : "Spotify hasn't published play counts for these songs";
};

export { TopSongsSection };
