import { Box, Link as ChakraLink, Flex, Text } from "@chakra-ui/react";
import { Link } from "@tanstack/react-router";
import { useGetHome } from "@/hooks";
import { Analytics } from "@/utils/analytics";
import { ArtistCoverUtils } from "@/utils/artist-cover-utils";
import { getArtistPalette } from "@/utils/artist-palette";
import { CoverArt } from "./cover-art";
import { GUTTER } from "./page-layout";

type NextArtistProps = {
    /** The artist being viewed. */
    id: string;
};

/** Leads on to an artist from the home page. Hidden if there isn't one. */
const NextArtist: React.FC<NextArtistProps> = (props) => {
    const { id } = props;
    const { data: home } = useGetHome();
    const next =
        home === undefined ? undefined : ArtistCoverUtils.getNext(home, id);

    if (next === undefined) {
        return null;
    }

    const { background, foreground, tone } = getArtistPalette(next.id);

    const handleClick = () =>
        Analytics.track("Artist Selected", {
            artistId: next.id,
            source: "next artist",
        });

    return (
        <ChakraLink
            _hover={{ textDecoration: "none" }}
            asChild={true}
            bg={background}
            color={foreground}
            display="block">
            <Link
                onClick={handleClick}
                params={{ id: next.id }}
                to="/artists/$id">
                <Flex
                    align="flex-end"
                    gap="8"
                    justify="space-between"
                    pt="10"
                    px={GUTTER}>
                    <Box minW="0">
                        <Text fontSize="17px">Next</Text>
                        <Text
                            fontFamily="heading"
                            fontSize={{ base: "56px", md: "96px" }}
                            fontWeight="900"
                            lineHeight="1"
                            overflowWrap="anywhere">
                            {next.name}
                        </Text>
                    </Box>
                    <Text
                        display={{ base: "none", md: "block" }}
                        flexShrink="0"
                        fontSize="19px"
                        pb="2">
                        {next.story.headline}
                    </Text>
                </Flex>
                <CoverArt color={tone} curve={next.curve} height="110px" />
            </Link>
        </ChakraLink>
    );
};

export { NextArtist };
