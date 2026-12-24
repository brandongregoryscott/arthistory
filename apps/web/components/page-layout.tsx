import type { PropsWithChildren, ReactNode } from "react";
import { Box, Link as ChakraLink, Flex } from "@chakra-ui/react";
import { FooterLinks } from "@repo/ui";
import { Link } from "@tanstack/react-router";
import type { ArtistPalette } from "@/utils/artist-palette";
import { ArtistSearch } from "./artist-search";

type PageLayoutProps = {
    /** Sits on the colored part of the page, under the site header. */
    hero: ReactNode;
    palette: ArtistPalette;
} & PropsWithChildren;

const GUTTER = { base: "5", md: "10", xl: "16" };

const HERO_FONT_SIZE = { base: "54px", md: "88px", xl: "106px" };

const PageLayout: React.FC<PageLayoutProps> = (props) => {
    const { children, hero, palette } = props;
    const { background, foreground } = palette;

    return (
        <Flex bg="white" color="ink" direction="column" minH="100dvh">
            <Flex
                align="center"
                as="header"
                bg={background}
                color={foreground}
                gap={{ base: "4", md: "8" }}
                justify="space-between"
                px={GUTTER}
                py="5">
                <ChakraLink
                    _hover={{ textDecoration: "none" }}
                    asChild={true}
                    color={foreground}
                    fontFamily="heading"
                    fontSize="30px"
                    fontWeight="900"
                    lineHeight="1">
                    <Link to="/">arthistory</Link>
                </ChakraLink>
                <Box flex="1" maxW="420px">
                    <ArtistSearch color={foreground} />
                </Box>
            </Flex>
            <Box as="main" flex="1">
                <Box bg={background} color={foreground}>
                    {hero}
                </Box>
                {children}
            </Box>
            <Flex
                as="footer"
                bg="ink"
                color="white"
                flexWrap="wrap"
                fontSize="15px"
                gap="6"
                justify={{ md: "flex-end" }}
                px={GUTTER}
                py="8">
                <ChakraLink asChild={true} color="inherit">
                    <Link to="/compare">Compare artists</Link>
                </ChakraLink>
                <FooterLinks color="inherit" />
            </Flex>
        </Flex>
    );
};

export { GUTTER, HERO_FONT_SIZE, PageLayout };
