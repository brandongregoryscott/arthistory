import { Box, Spinner } from "@chakra-ui/react";
import { GUTTER } from "./page-layout";

type HeroLoadingProps = {
    label: string;
};

const HeroLoading: React.FC<HeroLoadingProps> = (props) => (
    <Box aria-label={props.label} minH="70vh" px={GUTTER} py="20" role="status">
        <Spinner size="xl" />
    </Box>
);

export { HeroLoading };
