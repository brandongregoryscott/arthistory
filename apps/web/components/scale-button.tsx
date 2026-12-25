import { Button } from "@chakra-ui/react";

type ScaleButtonProps = {
    isSelected: boolean;
    label: string;
    onClick: () => void;
};

const ScaleButton: React.FC<ScaleButtonProps> = (props) => {
    const { isSelected, label, onClick: handleClick } = props;

    return (
        <Button
            aria-pressed={isSelected}
            bg={isSelected ? "ink" : "transparent"}
            borderRadius="full"
            color={isSelected ? "white" : "ink"}
            fontSize="15px"
            fontWeight="600"
            h="36px"
            onClick={handleClick}
            px="4">
            {label}
        </Button>
    );
};

export { ScaleButton };
