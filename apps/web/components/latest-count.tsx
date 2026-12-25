import type { ComparedArtist } from "@repo/common";
import { Text } from "@chakra-ui/react";
import { DateUtils, isRecent, NumberUtils } from "@repo/common";

type LatestCountProps = {
    artist: ComparedArtist;
    isDense: boolean;
};

const LatestCount: React.FC<LatestCountProps> = (props) => {
    const { artist, isDense } = props;
    const latest = artist.points.at(-1);

    if (latest === undefined) {
        return <Text mt="4">No readings yet</Text>;
    }

    const { followers, time } = latest;

    return (
        <>
            <Text
                fontSize={{ base: "28px", lg: isDense ? "28px" : "40px" }}
                fontWeight="600"
                letterSpacing="-.02em"
                lineHeight="1.1"
                mt={{ base: "3", md: "5" }}>
                {isDense
                    ? NumberUtils.formatCompact(followers)
                    : NumberUtils.formatNumber(followers)}
            </Text>
            <Text>
                {isRecent(time)
                    ? "followers"
                    : `followers in ${DateUtils.formatLongMonth(time)}`}
            </Text>
        </>
    );
};

export { LatestCount };
