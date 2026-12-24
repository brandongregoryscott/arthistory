import { Box, Heading, Text } from "@chakra-ui/react";
import { GUTTER, HERO_FONT_SIZE } from "./page-layout";

type HeroMessageProps = {
    description: string;
    title: string;
    titleMaxWidth?: string;
};

/** A plain title and description, for when there's no artist to show in the hero. */
const HeroMessage: React.FC<HeroMessageProps> = (props) => {
    const { description, title, titleMaxWidth } = props;

    return (
        <Box minH="50vh" px={GUTTER} py={{ base: "12", md: "20" }}>
            <Heading
                as="h1"
                fontSize={HERO_FONT_SIZE}
                fontWeight="900"
                lineHeight="1"
                maxW={titleMaxWidth}
                overflowWrap="anywhere">
                {title}
            </Heading>
            <Text fontSize="20px" maxW="46ch" mt="6">
                {description}
            </Text>
        </Box>
    );
};

export { HeroMessage };
