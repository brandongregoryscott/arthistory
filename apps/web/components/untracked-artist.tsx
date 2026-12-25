import { Box, Text } from "@chakra-ui/react";
import { RequestArtistButton } from "./request-artist-button";

type UntrackedArtistProps = {
    id: string;
    name: string;
};

const UntrackedArtist: React.FC<UntrackedArtistProps> = (props) => {
    const { id, name } = props;

    return (
        <Box px="2" py="1.5">
            <Text>{name}</Text>
            <Text color="fg.muted" fontSize="sm">
                Not tracked yet.{" "}
                <RequestArtistButton
                    h="auto"
                    id={id}
                    minW="0"
                    p="0"
                    size="sm"
                    source="search"
                    textDecoration="underline"
                    variant="plain">
                    Start tracking
                </RequestArtistButton>
            </Text>
        </Box>
    );
};

export { UntrackedArtist };
