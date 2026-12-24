import type { HeadingProps } from "@chakra-ui/react";
import { Heading } from "@chakra-ui/react";

type HeroHeadingProps = Omit<
    HeadingProps,
    "as" | "fontSize" | "fontWeight" | "overflowWrap"
>;

/** The page's main headline. Spacing is up to each page. */
const HeroHeading: React.FC<HeroHeadingProps> = (props) => (
    <Heading
        {...props}
        as="h1"
        fontSize={{ base: "54px", md: "88px", xl: "106px" }}
        fontWeight="900"
        overflowWrap="anywhere"
    />
);

export { HeroHeading };
