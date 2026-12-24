import type { PropsWithChildren } from "react";
import { Box, Text } from "@chakra-ui/react";
import { HeroHeading } from "./hero-heading";
import { GUTTER } from "./page-layout";

type HeroMessageProps = {
    description: string;
    title: string;
    titleMaxWidth?: string;
} & PropsWithChildren;

/** A plain title and description, for when there's no artist to show in the hero. */
const HeroMessage: React.FC<HeroMessageProps> = (props) => {
    const { children, description, title, titleMaxWidth } = props;

    return (
        <Box minH="50vh" px={GUTTER} py={{ base: "12", md: "20" }}>
            <HeroHeading lineHeight="1" maxW={titleMaxWidth}>
                {title}
            </HeroHeading>
            <Text fontSize="20px" maxW="46ch" mt="6">
                {description}
            </Text>
            {children}
        </Box>
    );
};

export { HeroMessage };
