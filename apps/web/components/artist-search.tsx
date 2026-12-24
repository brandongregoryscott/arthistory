import type { ArtistWithTrackingStatus } from "@repo/common";
import { Box, Combobox, createListCollection, Text } from "@chakra-ui/react";
import { useNavigate } from "@tanstack/react-router";
import { isEmpty } from "lodash";
import { useState } from "react";
import { useDebounce } from "react-use";
import { useSearchArtistsByName } from "@/hooks";
import { RequestArtistButton } from "./request-artist-button";

type ArtistSearchProps = {
    color: string;
    /** Shown in the results, but can't be picked. */
    disabledIds?: string[];
    label?: string;
    /** Opens the artist's page unless this is set. */
    onSelect?: (id: string) => void;
    placeholder?: string;
};

type UntrackedArtistProps = {
    artist: ArtistWithTrackingStatus;
};

const DEBOUNCE_MS = 200;

const DEFAULT_LABEL = "Find an artist";

/** Finds tracked artists, and offers to request the rest. */
const ArtistSearch: React.FC<ArtistSearchProps> = (props) => {
    const {
        color,
        disabledIds = [],
        label = DEFAULT_LABEL,
        onSelect,
        placeholder = label,
    } = props;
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
        isItemDisabled: (artist) =>
            !artist.isTracked || disabledIds.includes(artist.id),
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

        if (onSelect !== undefined) {
            onSelect(itemValue);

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
            <Combobox.Label srOnly={true}>{label}</Combobox.Label>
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
                    placeholder={placeholder}
                    px="4"
                />
            </Combobox.Control>
            {!isEmpty(query) && (
                <Combobox.Positioner>
                    <Combobox.Content
                        // The page sets its own text color, which can be white.
                        color="ink"
                        maxH="80"
                        zIndex="dropdown">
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

    return (
        <Box px="2" py="1.5">
            <Text>{artist.name}</Text>
            <Text color="fg.muted" fontSize="sm">
                Not tracked yet.{" "}
                <RequestArtistButton
                    h="auto"
                    id={artist.id}
                    minW="0"
                    p="0"
                    size="sm"
                    textDecoration="underline"
                    variant="plain">
                    Request
                </RequestArtistButton>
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
