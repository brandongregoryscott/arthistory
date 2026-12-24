import type { PropsWithChildren } from "react";
import { Heading } from "@chakra-ui/react";

const SectionHeading: React.FC<PropsWithChildren> = (props) => (
    <Heading
        as="h2"
        fontSize={{ base: "40px", md: "56px" }}
        fontWeight="900"
        lineHeight="1">
        {props.children}
    </Heading>
);

export { SectionHeading };
