import type { HistoryPoint, Milestone } from "@repo/common";
import { Box, Grid, Text } from "@chakra-ui/react";
import { DateUtils, NumberUtils } from "@repo/common";
import { isEmpty } from "lodash-es";
import { SectionHeading } from "@/components/section-heading";

type MilestonesProps = {
    first: HistoryPoint;
    milestones: Milestone[];
};

const Milestones: React.FC<MilestonesProps> = (props) => {
    const { first, milestones } = props;

    return (
        <Box as="section">
            <SectionHeading>Milestones</SectionHeading>
            {isEmpty(milestones) ? (
                <Text color="soft" mt="6">
                    None passed since tracking began in{" "}
                    {DateUtils.formatShortMonth(first.time)}.
                </Text>
            ) : (
                <Grid
                    columnGap="10"
                    mt="6"
                    rowGap="7"
                    // As many 250px columns as fit, up to three.
                    templateColumns="repeat(auto-fill, minmax(min(100%, max(250px, 30%)), 1fr))">
                    {milestones
                        .slice(-6)
                        .reverse()
                        .map((milestone) => (
                            <Box key={milestone.followers}>
                                <Text
                                    fontFamily="heading"
                                    fontSize="40px"
                                    fontWeight="800"
                                    lineHeight="1">
                                    {NumberUtils.formatCompact(
                                        milestone.followers
                                    )}
                                </Text>
                                <Text
                                    color={milestone.isExact ? "ink" : "soft"}>
                                    {formatMilestoneDate(milestone)}
                                </Text>
                            </Box>
                        ))}
                </Grid>
            )}
        </Box>
    );
};

const formatMilestoneDate = (milestone: Milestone): string => {
    const { after, before, isExact } = milestone;
    const from = DateUtils.formatShortMonth(before);
    const to = DateUtils.formatShortMonth(after);

    return isExact || from === to ? to : `Between ${from} and ${to}`;
};

export { Milestones };
