import type { TopSong } from "@repo/common";
import { Box, Link as ChakraLink, Grid, Text } from "@chakra-ui/react";
import { NumberUtils, SpotifyUtils } from "@repo/common";
import { Analytics } from "@/utils/analytics";

type SongRowProps = {
    barColor: string;
    /** Plays of the fastest-growing song, which gets a full-width bar. */
    maxWeeklyPlays: number;
    rank: number;
    song: TopSong;
};

const SongRow: React.FC<SongRowProps> = (props) => {
    const { barColor, maxWeeklyPlays, rank, song } = props;
    const { name, spotifyId, totalPlays, weeklyPlays = 0 } = song;
    const change = getChangeLabel(song);

    const handleSongClick = () =>
        Analytics.track("Spotify Opened", { spotifyId, type: "song" });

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
                href={SpotifyUtils.getTrackUrl(spotifyId)}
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
                        : `${NumberUtils.formatCompact(totalPlays)} total`}
                </Text>
            </Box>
        </Grid>
    );
};

const getChangeLabel = (song: TopSong): string | undefined => {
    const { isNew, weeklyPlays } = song;

    if (isNew) {
        return "New";
    }

    if (weeklyPlays === undefined) {
        return undefined;
    }

    return weeklyPlays === 0
        ? "No change"
        : `+${NumberUtils.formatCompact(weeklyPlays)}`;
};

export { SongRow };
