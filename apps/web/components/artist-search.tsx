import type { ArtistWithTrackingStatus } from "@repo/common";
import {
    Box,
    Button,
    Combobox,
    createListCollection,
    Text,
} from "@chakra-ui/react";
import { useNavigate } from "@tanstack/react-router";
import { isEmpty } from "lodash";
import { useState } from "react";
import { useDebounce } from "react-use";
import { useRequestArtist, useSearchArtistsByName } from "@/hooks";

type ArtistSearchProps = {
    color: string;
};

type UntrackedArtistProps = {
    artist: ArtistWithTrackingStatus;
};

const DEBOUNCE_MS = 200;

/** Opens tracked artists, and offers to request the rest. */
const ArtistSearch: React.FC<ArtistSearchProps> = (props) => {
    const { color } = props;
    const navigate = useNavigate();
    const [value, setValue] = useState("");
    const [name, setName] = useState("");
    const {
        data: artists = [],
        error,
        isFetching,
    } = useSearchArtistsByName({
        name,
    });
    const query = value.trim();
    const isSettled = query === name && !isFetching;
    const collection = createListCollection({
        isItemDisabled: (artist) => !artist.isTracked,
        items: isEmpty(query) ? [] : artists,
        itemToString: (artist) => artist.name,
        itemToValue: (artist) => artist.id,
    });

    useDebounce(() => setName(query), DEBOUNCE_MS, [query]);

    const handleInputValueChange = (
        details: Combobox.InputValueChangeDetails
    ) => setValue(details.inputValue);

    const handleSelect = (details: Combobox.SelectionDetails) => {
        const { itemValue } = details;

        if (itemValue === undefined) {
            return;
        }

        void navigate({ params: { id: itemValue }, to: "/artists/$id" });
    };

    return (
        <Combobox.Root
            collection={collection}
            inputValue={value}
            onInputValueChange={handleInputValueChange}
            onSelect={handleSelect}
            selectionBehavior="clear"
            value={[]}>
            <Combobox.Label srOnly={true}>Find an artist</Combobox.Label>
            <Combobox.Control>
                <Combobox.Input
                    _focusVisible={{
                        outline: "2px solid",
                        outlineColor: color,
                        outlineOffset: "2px",
                    }}
                    _placeholder={{ color, opacity: 0.8 }}
                    bg="transparent"
                    borderColor={color}
                    borderRadius="full"
                    color={color}
                    fontSize="16px"
                    h="44px"
                    placeholder="Find an artist"
                    px="4"
                />
            </Combobox.Control>
            {!isEmpty(query) && (
                <Combobox.Positioner>
                    <Combobox.Content maxH="80" zIndex="dropdown">
                        {collection.items.map((artist) =>
                            artist.isTracked ? (
                                <Combobox.Item item={artist} key={artist.id}>
                                    <Combobox.ItemText>
                                        {artist.name}
                                    </Combobox.ItemText>
                                </Combobox.Item>
                            ) : (
                                <UntrackedArtist
                                    artist={artist}
                                    key={artist.id}
                                />
                            )
                        )}
                        {isEmpty(collection.items) && (
                            <Text color="fg.muted" p="3" role="status">
                                {getEmptyMessage(isSettled, error)}
                            </Text>
                        )}
                    </Combobox.Content>
                </Combobox.Positioner>
            )}
        </Combobox.Root>
    );
};

const UntrackedArtist: React.FC<UntrackedArtistProps> = (props) => {
    const { artist } = props;
    const { isPending, isSuccess, mutate } = useRequestArtist();

    const handleRequestClick = () => mutate({ id: artist.id });

    return (
        <Box px="2" py="1.5">
            <Text>{artist.name}</Text>
            <Text color="fg.muted" fontSize="sm">
                Not tracked yet.{" "}
                <Button
                    disabled={isPending || isSuccess}
                    h="auto"
                    minW="0"
                    onClick={handleRequestClick}
                    p="0"
                    size="sm"
                    textDecoration="underline"
                    variant="plain">
                    {isSuccess ? "Request sent" : "Request"}
                </Button>
            </Text>
        </Box>
    );
};

const getEmptyMessage = (isSettled: boolean, error: Error | null) => {
    if (error !== null) {
        return "Search isn't working right now";
    }

    return isSettled ? "No artists found" : "Searching…";
};

export { ArtistSearch };
