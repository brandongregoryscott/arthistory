import type { ArtistPalette } from "@/utils/artist-palette";
import { WeeklyUpdatesButton } from "./weekly-updates-button";

type StartTrackingButtonProps = {
    id: string;
    palette: ArtistPalette;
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

export { StartTrackingButton };
