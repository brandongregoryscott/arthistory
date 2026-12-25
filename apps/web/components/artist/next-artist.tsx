import { Box, Link as ChakraLink, Flex, Text } from "@chakra-ui/react";
import { getArtistPalette } from "@repo/common";
import { Link } from "@tanstack/react-router";
import { CoverArt } from "@/components/cover-art";
import { GUTTER } from "@/components/page-layout";
import { useGetHome } from "@/hooks";
import { Analytics } from "@/utils/analytics";
import { ArtistCoverUtils } from "@/utils/artist-cover-utils";
import { getArtistLink } from "@/utils/get-artist-link";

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
            <Link {...getArtistLink(next)} onClick={handleClick}>
                <Flex
                    align="flex-end"
                    gap="8"
                    justify="space-between"
                    pt="10"
                    px={GUTTER}>
                    <Box minW="0">
                        <Text fontSize="17px">Next</Text>
                        <Text
                            fontSize={{ base: "56px", md: "96px" }}
                            overflowWrap="anywhere"
                            textStyle="display">
                            {next.name}
                        </Text>
                    </Box>
                    <Text
                        display={{ base: "none", md: "block" }}
                        flexShrink="0"
                        pb="2"
                        textStyle="lead">
                        {next.story.headline}
                    </Text>
                </Flex>
                <CoverArt color={tone} curve={next.curve} height="110px" />
            </Link>
        </ChakraLink>
    );
};

export { NextArtist };
