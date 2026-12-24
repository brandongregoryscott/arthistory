import type { PropsWithChildren } from "react";
import { Tag } from "@chakra-ui/react";

type RemovableBadgeProps = {
    onRemove: () => void;
    removeLabel: string;
} & PropsWithChildren;

const RemovableBadge: React.FC<RemovableBadgeProps> = (props) => {
    const { children, removeLabel } = props;

    return (
        <Tag.Root colorPalette="teal" size="lg">
            <Tag.Label>{children}</Tag.Label>
            <Tag.EndElement>
                <Tag.CloseTrigger
                    aria-label={removeLabel}
                    onClick={props.onRemove}
                />
            </Tag.EndElement>
        </Tag.Root>
    );
};

export type { RemovableBadgeProps };
export { RemovableBadge };
