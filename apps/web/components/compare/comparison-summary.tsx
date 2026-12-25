import type { ComparedArtist, CurveScale } from "@repo/common";
import { Box, Text } from "@chakra-ui/react";
import { DateUtils, getWeeklyPoints, isRecent } from "@repo/common";
import { HeroHeading } from "@/components/hero-heading";
import { ScaleToggle } from "./scale-toggle";

type ComparisonSummaryProps = {
    artists: ComparedArtist[];
    detail: string;
    headline: string;
    isScaleShared: boolean;
    onScaleChange: (isShared: boolean) => void;
    scale: CurveScale;
};

const ComparisonSummary: React.FC<ComparisonSummaryProps> = (props) => {
    const {
        artists,
        detail,
        headline,
        isScaleShared,
        onScaleChange: handleScaleChange,
        scale,
    } = props;
    const drawn = artists.filter(
        (artist) => getWeeklyPoints(artist.points).length > 1
    );
    const hasStopped = drawn.some(
        (artist) => !isRecent(artist.points.at(-1)?.time ?? 0)
    );

    return (
        <>
            <HeroHeading letterSpacing="-.01em" lineHeight="1.04">
                {headline}
            </HeroHeading>
            <Box>
                <Text maxW="42ch" textStyle="lead">
                    {detail}
                </Text>
                {drawn.length > 1 && (
                    <Box mt="5">
                        <ScaleToggle
                            isShared={isScaleShared}
                            onChange={handleScaleChange}
                        />
                        <Text color="soft" mt="3" textStyle="caption">
                            Drawn from {DateUtils.formatShortMonth(scale.start)}{" "}
                            to {DateUtils.formatShortMonth(scale.end)},{" "}
                            {isScaleShared
                                ? "all to the same scale."
                                : "each to its own scale."}
                            {hasStopped && " Shapes end where the readings do."}
                        </Text>
                    </Box>
                )}
            </Box>
        </>
    );
};

export { ComparisonSummary };
