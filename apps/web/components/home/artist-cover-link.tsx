import type { ArtistCover } from "@repo/common";
import { Link as ChakraLink, Flex, Text } from "@chakra-ui/react";
import {
    DateUtils,
    isRecent,
    NumberUtils,
    getArtistPalette,
} from "@repo/common";
import { Link } from "@tanstack/react-router";
import { CoverArt } from "@/components/cover-art";
import { Analytics } from "@/utils/analytics";
import { getArtistLink } from "@/utils/get-artist-link";

type ArtistCoverLinkProps = {
    cover: ArtistCover;
};

const ArtistCoverLink: React.FC<ArtistCoverLinkProps> = (props) => {
    const { cover } = props;
    const { curve, followers, id, name, story, time } = cover;
    const { background, foreground, tone } = getArtistPalette(id);

    const handleClick = () =>
        Analytics.track("Artist Selected", {
            artistId: id,
            source: "shelf",
            storyKind: story.kind,
        });

    return (
        <ChakraLink
            _hover={{
                textDecoration: "none",
                transform: "translateY(-4px)",
            }}
            asChild={true}
            color="ink"
            display="block"
            transition="transform .18s">
            <Link {...getArtistLink(cover)} onClick={handleClick}>
                <Flex
                    aspectRatio="1"
                    bg={background}
                    color={foreground}
                    direction="column"
                    justify="space-between"
                    overflow="hidden">
                    <Text
                        flexShrink="0"
                        fontFamily="heading"
                        fontSize={getNameSize(name)}
                        fontWeight="800"
                        lineClamp={{ base: "2", md: "3" }}
                        // Clamping hides overflow, so shorter lines would cut off letters like "g".
                        lineHeight="1.2"
                        m={{ base: "3", md: "4" }}
                        overflowWrap="anywhere">
                        {name}
                    </Text>
                    <CoverArt color={tone} curve={curve} height="42%" />
                </Flex>
                <Text fontWeight="600" mt="3">
                    {story.headline}
                </Text>
                <Text color="soft" textStyle="caption">
                    {NumberUtils.formatCompact(followers)} followers
                    {!isRecent(time) && `, ${DateUtils.formatShortMonth(time)}`}
                </Text>
            </Link>
        </ChakraLink>
    );
};

const getNameSize = (name: string) => ({
    base: name.length > 10 ? "26px" : "32px",
    md: name.length > 14 ? "36px" : "46px",
});

export { ArtistCoverLink };
