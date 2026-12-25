import type { ButtonProps } from "@chakra-ui/react";
import { Button, Text } from "@chakra-ui/react";
import { isNotFoundError, isRateLimitError } from "@repo/common";
import type { RequestSource } from "@/utils/analytics";
import { useRequestArtist } from "@/hooks";

/** `children` is the label before the request is sent. */
type RequestArtistButtonProps = {
    id: string;
    source: RequestSource;
} & Omit<ButtonProps, "disabled" | "id" | "loading" | "onClick">;

const RequestArtistButton: React.FC<RequestArtistButtonProps> = (props) => {
    const { children, id, source, ...buttonProps } = props;
    const { error, isPending, isSuccess, mutate } = useRequestArtist({
        source,
    });

    const handleRequestClick = () => mutate({ id });

    return (
        <>
            <Button
                {...buttonProps}
                disabled={isSuccess}
                loading={isPending}
                loadingText="Adding…"
                onClick={handleRequestClick}>
                {isSuccess ? "Added" : children}
            </Button>
            {error !== null && (
                // A span, so this can also sit inside a paragraph.
                <Text as="span" display="block" mt="3" role="alert">
                    {getErrorMessage(error)}
                </Text>
            )}
        </>
    );
};

const getErrorMessage = (error: Error) => {
    if (isNotFoundError(error)) {
        return "Spotify doesn't have this artist. Check the link and try again.";
    }

    if (isRateLimitError(error)) {
        return "That's a lot of requests in one hour. Try again later.";
    }

    return "That didn't go through. Try again in a minute.";
};

export { RequestArtistButton };
