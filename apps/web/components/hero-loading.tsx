import { Flex, Spinner } from "@chakra-ui/react";

type HeroLoadingProps = {
    label: string;
};

const HeroLoading: React.FC<HeroLoadingProps> = (props) => {
    const { label } = props;

    return (
        <Flex
            align="center"
            aria-label={label}
            justify="center"
            minH="70vh"
            role="status">
            <Spinner size="xl" />
        </Flex>
    );
};

export { HeroLoading };
