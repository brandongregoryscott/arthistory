import { Box, Link as ChakraLink, Text } from "@chakra-ui/react";
import { Link } from "@tanstack/react-router";
import { ArtistSearch } from "./artist-search";
import { SectionHeading } from "./section-heading";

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

export { MissingArtist };
