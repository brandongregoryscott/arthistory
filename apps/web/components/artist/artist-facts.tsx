import type { HistoryPoint } from "@repo/common";
import { Box, Text } from "@chakra-ui/react";
import { DateUtils, getLatestWeeklyGain, NumberUtils } from "@repo/common";

type ArtistFactsProps = {
    isCurrent: boolean;
    latest: HistoryPoint;
    points: HistoryPoint[];
};

type Fact = {
    label: string;
    value: string;
};

const ArtistFacts: React.FC<ArtistFactsProps> = (props) =>
    getFacts(props).map((fact) => {
        const { label, value } = fact;

        return (
            <Box key={label}>
                <Text fontSize={{ base: "30px", md: "36px" }} textStyle="stat">
                    {value}
                </Text>
                <Text>{label}</Text>
            </Box>
        );
    });

const getFacts = (options: ArtistFactsProps): Fact[] => {
    const { isCurrent, latest, points } = options;
    const { followers, monthlyListeners, time } = latest;
    const facts = [
        {
            label: isCurrent
                ? "followers"
                : `followers on ${DateUtils.formatDay(time)}`,
            value: NumberUtils.formatNumber(followers),
        },
    ];
    const gain = getLatestWeeklyGain(points);
    const popularity = points.flatMap((point) => point.popularity ?? []).at(-1);

    if (monthlyListeners !== null) {
        facts.push({
            label: "monthly listeners",
            value: NumberUtils.formatNumber(monthlyListeners),
        });
    }

    if (isCurrent && gain !== undefined) {
        facts.push({
            label: "followers in the latest week",
            value: NumberUtils.formatChange(gain),
        });
    }

    // Spotify stopped publishing popularity, so it only describes archived histories.
    if (!isCurrent && popularity !== undefined) {
        facts.push({
            label: "last popularity score",
            value: `${popularity} of 100`,
        });
    }

    return facts;
};

export { ArtistFacts };
