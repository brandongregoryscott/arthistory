import type { HistoryPoint } from "@repo/common";
import { Box } from "@chakra-ui/react";
import { DateUtils, NumberUtils } from "@repo/common";
import type { ArtistPalette } from "@/utils/artist-palette";

type ChartTooltipProps = {
    palette: ArtistPalette;
    point: HistoryPoint;
    top: number;
    width: number;
    x: number;
};

const TOOLTIP_WIDTH = 170;

const ChartTooltip: React.FC<ChartTooltipProps> = (props) => {
    const { palette, point, top, width, x: pointX } = props;
    const { background, foreground } = palette;

    return (
        <Box
            bg={foreground}
            borderRadius="4px"
            color={background}
            fontSize="13px"
            left={`${Math.max(0, Math.min(pointX + 12, width - TOOLTIP_WIDTH))}px`}
            lineHeight="1.6"
            pointerEvents="none"
            position="absolute"
            px="3"
            py="2"
            top={`${top}px`}>
            <Box fontWeight="600">{DateUtils.formatDay(point.time)}</Box>
            {NumberUtils.formatNumber(point.followers)} followers
        </Box>
    );
};

export { ChartTooltip };
