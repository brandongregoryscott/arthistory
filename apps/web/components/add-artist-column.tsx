import { Box, Flex, Text } from "@chakra-ui/react";
import { isEmpty } from "lodash-es";
import type { ArtistPick } from "@/hooks";
import { ArtistSearch } from "./artist-search";

type AddArtistColumnProps = {
    onAdd: (id: string) => void;
    picks: ArtistPick[];
};

const AddArtistColumn: React.FC<AddArtistColumnProps> = (props) => {
    const { onAdd: handleAdd, picks } = props;

    return (
        <Flex
            bg="tint"
            color="ink"
            direction="column"
            justify="center"
            minH="200px"
            minW="0"
            px={{ base: "5", lg: "6" }}
            py="8">
            <Text
                fontFamily="heading"
                fontSize="40px"
                fontWeight="900"
                lineHeight="1"
                mb="4">
                {isEmpty(picks) ? "Pick an artist" : "Who else?"}
            </Text>
            <Box maxW="460px">
                <ArtistSearch
                    color="ink"
                    disabledIds={picks.map((pick) => pick.id)}
                    label="Add an artist"
                    onSelect={handleAdd}
                />
            </Box>
        </Flex>
    );
};

export { AddArtistColumn };
