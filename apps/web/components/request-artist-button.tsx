import type { ButtonProps } from "@chakra-ui/react";
import { Button, Text } from "@chakra-ui/react";
import { useRequestArtist } from "@/hooks";

/** `children` is the label before the request is sent. */
type RequestArtistButtonProps = {
    id: string;
} & Omit<ButtonProps, "disabled" | "id" | "onClick">;

const RequestArtistButton: React.FC<RequestArtistButtonProps> = (props) => {
    const { children, id, ...buttonProps } = props;
    const { isError, isPending, isSuccess, mutate } = useRequestArtist();

    const handleRequestClick = () => mutate({ id });

    return (
        <>
            <Button
                {...buttonProps}
                disabled={isPending || isSuccess}
                onClick={handleRequestClick}>
                {isSuccess ? "Request sent" : children}
            </Button>
            {isError && (
                // A span, so this can also sit inside a paragraph.
                <Text as="span" display="block" mt="3" role="alert">
                    That didn't go through. Try again in a minute.
                </Text>
            )}
        </>
    );
};

export { RequestArtistButton };
