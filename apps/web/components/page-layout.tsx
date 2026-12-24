import type { PropsWithChildren, ReactNode } from "react";
import { Box, Link as ChakraLink, Flex } from "@chakra-ui/react";
import { Link } from "@tanstack/react-router";
import type { ArtistPalette } from "@/utils/artist-palette";
import { ArtistSearch } from "./artist-search";

type PageLayoutProps = {
    /** Sits on the colored part of the page, under the site header. */
    hero: ReactNode;
    palette: ArtistPalette;
} & PropsWithChildren;

const GUTTER = { base: "5", md: "10", xl: "16" };

const PageLayout: React.FC<PageLayoutProps> = (props) => {
    const { children, hero, palette } = props;
    const { background, foreground } = palette;

    return (
        <Flex bg="white" color="ink" direction="column" minH="100dvh">
            <Box bg={background} color={foreground}>
                <Flex
                    align="center"
                    as="header"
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
                {hero}
            </Box>
            <Box as="main" flex="1">
                {children}
            </Box>
            <Flex
                as="footer"
                bg="ink"
                color="white"
                fontSize="15px"
                gap="6"
                justify={{ md: "flex-end" }}
                px={GUTTER}
                py="8">
                <a href="https://github.com/brandongregoryscott/arthistory">
                    GitHub
                </a>
                <a href="https://ko-fi.com/bscott">Buy me a coffee</a>
                <a href="mailto:contact@brandonscott.me">Contact</a>
            </Flex>
        </Flex>
    );
};

export { GUTTER, PageLayout };
