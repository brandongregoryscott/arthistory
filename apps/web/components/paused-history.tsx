import type { HistoryPoint } from "@repo/common";
import { Box, Text } from "@chakra-ui/react";
import { DateUtils } from "@repo/common";
import type { ArtistPalette } from "@/utils/artist-palette";
import { SectionHeading } from "./section-heading";
import { WeeklyUpdatesButton } from "./weekly-updates-button";

type PausedHistoryProps = {
    id: string;
    isSyncEnabled: boolean;
    latest: HistoryPoint;
    palette: ArtistPalette;
};

const PausedHistory: React.FC<PausedHistoryProps> = (props) => {
    const { id, isSyncEnabled, latest, palette } = props;

    return (
        <Box as="section">
            <SectionHeading>
                This history pauses in {DateUtils.formatShortMonth(latest.time)}
            </SectionHeading>
            {isSyncEnabled ? (
                <Text fontSize="19px" maxW="46ch" mt="4">
                    Weekly updates are on for this artist. New numbers will show
                    up here soon.
                </Text>
            ) : (
                <>
                    <Text fontSize="19px" maxW="46ch" mt="4">
                        This artist isn't on weekly updates right now. Turn them
                        back on to pick this history up again.
                    </Text>
                    <WeeklyUpdatesButton
                        bg={palette.background}
                        color={palette.foreground}
                        id={id}>
                        Turn on weekly updates
                    </WeeklyUpdatesButton>
                </>
            )}
        </Box>
    );
};

export { PausedHistory };
