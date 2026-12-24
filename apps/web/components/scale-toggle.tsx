import { Button, Flex } from "@chakra-ui/react";

type ScaleToggleProps = {
    isShared: boolean;
    onChange: (isShared: boolean) => void;
};

type ScaleButtonProps = {
    isSelected: boolean;
    label: string;
    onClick: () => void;
};

const ScaleToggle: React.FC<ScaleToggleProps> = (props) => {
    const { isShared, onChange } = props;

    const handleSharedClick = () => onChange(true);

    const handleOwnClick = () => onChange(false);

    return (
        <Flex
            aria-label="Scale"
            border="1px solid"
            borderColor="ink"
            borderRadius="full"
            p="1"
            role="group"
            w="fit-content">
            <ScaleButton
                isSelected={isShared}
                label="Same scale"
                onClick={handleSharedClick}
            />
            <ScaleButton
                isSelected={!isShared}
                label="Own scale"
                onClick={handleOwnClick}
            />
        </Flex>
    );
};

const ScaleButton: React.FC<ScaleButtonProps> = (props) => {
    const { isSelected, label } = props;

    return (
        <Button
            aria-pressed={isSelected}
            bg={isSelected ? "ink" : "transparent"}
            borderRadius="full"
            color={isSelected ? "white" : "ink"}
            fontSize="15px"
            fontWeight="600"
            h="36px"
            onClick={props.onClick}
            px="4">
            {label}
        </Button>
    );
};

export { ScaleToggle };
