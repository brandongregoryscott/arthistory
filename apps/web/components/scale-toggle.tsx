import { Flex } from "@chakra-ui/react";
import { ScaleButton } from "./scale-button";

type ScaleToggleProps = {
    isShared: boolean;
    onChange: (isShared: boolean) => void;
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

export { ScaleToggle };
