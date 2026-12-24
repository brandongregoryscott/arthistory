import type { Shelf, StoryKind } from "@repo/common";
import { Box, Link as ChakraLink, Grid, Text } from "@chakra-ui/react";
import { Link } from "@tanstack/react-router";
import { arrangeCovers } from "@/utils/artist-covers";
import { ArtistCoverLink } from "./artist-cover-link";
import { ArtistSearch } from "./artist-search";
import { GUTTER } from "./page-layout";
import { SectionHeading } from "./section-heading";

type HomeShelvesProps = {
    shelves: Shelf[];
};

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

const HomeShelves: React.FC<HomeShelvesProps> = (props) => {
    const { shelves } = props;

    return (
        <Grid
            columnGap={COLUMN_GAP}
            px={GUTTER}
            py={{ base: "12", md: "20" }}
            rowGap={{ base: "14", md: "20" }}
            templateColumns={{
                base: "minmax(0,1fr)",
                lg: "repeat(2,minmax(0,1fr))",
            }}>
            {shelves.map((shelf) => (
                <ArtistShelf key={shelf.kind} shelf={shelf} />
            ))}
            <MissingArtist />
        </Grid>
    );
};

const MissingArtist: React.FC = () => (
    <Box as="section">
        <SectionHeading>Missing someone?</SectionHeading>
        <Text fontSize="19px" maxW="40ch" mb="5" mt="6">
            Search for any artist. If they aren't here yet, paste their Spotify
            link to start tracking them.
        </Text>
        <Box maxW="460px">
            <ArtistSearch
                color="ink"
                placeholder="Artist name or Spotify link"
            />
        </Box>
        <Text mt="6">
            Or{" "}
            <ChakraLink
                asChild={true}
                color="inherit"
                textDecoration="underline">
                <Link to="/compare">compare artists side by side</Link>
            </ChakraLink>
        </Text>
    </Box>
);

const ArtistShelf: React.FC<ArtistShelfProps> = (props) => {
    const { artists, kind } = props.shelf;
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
                {arrangeCovers(artists).map((cover) => (
                    <ArtistCoverLink cover={cover} key={cover.id} />
                ))}
            </Grid>
        </Box>
    );
};

export { HomeShelves };
