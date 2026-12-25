import type { Shelf, StoryKind } from "@repo/common";
import { Box, Grid } from "@chakra-ui/react";
import { SectionHeading } from "@/components/section-heading";
import { ArtistCoverUtils } from "@/utils/artist-cover-utils";
import { ArtistCoverLink } from "./artist-cover-link";

type ArtistShelfProps = {
    shelf: Shelf;
};

const SHELF_TITLES: Record<StoryKind, string> = {
    climb: "The long climb",
    milestone: "Milestones passed",
    steady: "New to arthistory",
    surge: "Biggest weeks",
    year: "A year of growth",
};

const COLUMN_GAP = { base: "4", md: "7" };

const ArtistShelf: React.FC<ArtistShelfProps> = (props) => {
    const { shelf } = props;
    const { artists, kind } = shelf;
    // One or two covers take half a row, so small shelves pair up instead of leaving holes.
    const isWide = artists.length > 2;

    return (
        <Box as="section" gridColumn={{ lg: isWide ? "span 2" : "auto" }}>
            <SectionHeading>{SHELF_TITLES[kind]}</SectionHeading>
            <Grid
                columnGap={COLUMN_GAP}
                mt="6"
                rowGap="8"
                templateColumns={{
                    base: "repeat(2,minmax(0,1fr))",
                    lg: isWide
                        ? "repeat(4,minmax(0,1fr))"
                        : "repeat(2,minmax(0,1fr))",
                }}>
                {ArtistCoverUtils.arrange(artists).map((cover) => (
                    <ArtistCoverLink cover={cover} key={cover.id} />
                ))}
            </Grid>
        </Box>
    );
};

export { ArtistShelf, COLUMN_GAP };
