import { Combobox, createListCollection } from "@chakra-ui/react";
import { getArtistName } from "@repo/common";
import { useNavigate } from "@tanstack/react-router";
import { isEmpty } from "lodash-es";
import { useState } from "react";
import { useDebounce } from "react-use";
import { useFindArtists, useTrackSearch } from "@/hooks";
import { Analytics } from "@/utils/analytics";
import { canOpenArtist } from "@/utils/can-open-artist";
import { getArtistLink } from "@/utils/get-artist-link";
import { ArtistSearchResults } from "./artist-search-results";

type ArtistSearchProps = {
    color: string;
    /** Shown in the results, but can't be picked. */
    disabledIds?: string[];
    label?: string;
    /** Opens the artist's page unless this is set. */
    onSelect?: (id: string) => void;
    placeholder?: string;
};

const DEBOUNCE_MS = 200;

const DEFAULT_LABEL = "Find an artist";

/** Finds artists by name or Spotify link, and offers to add the missing ones. */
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
    const [settledQuery, setSettledQuery] = useState("");
    const { artists, error, isFetching, newArtistId } =
        useFindArtists(settledQuery);
    const query = value.trim();
    const isSettled = query === settledQuery && !isFetching;
    const collection = createListCollection({
        isItemDisabled: (artist) =>
            !canOpenArtist(artist) || disabledIds.includes(artist.id),
        items: isEmpty(query) ? [] : artists,
        itemToString: getArtistName,
        itemToValue: (artist) => artist.id,
    });

    useDebounce(() => setSettledQuery(query), DEBOUNCE_MS, [query]);

    const trackSearch = useTrackSearch({
        isReady: isSettled && error === null,
        query,
        totalCount: artists.length,
    });

    const handleInputValueChange = (
        details: Combobox.InputValueChangeDetails
    ) => setValue(details.inputValue);

    const handleSelect = (details: Combobox.SelectionDetails) => {
        const { itemValue } = details;

        if (itemValue === undefined) {
            return;
        }

        // Picking someone ends the search, even if it was quick.
        trackSearch();

        if (onSelect !== undefined) {
            onSelect(itemValue);

            return;
        }

        Analytics.track("Artist Selected", {
            artistId: itemValue,
            source: "search",
        });
        void navigate(
            getArtistLink(collection.find(itemValue) ?? { id: itemValue })
        );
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
            {/* Stays mounted: a new one added to an open dropdown is never positioned. */}
            <Combobox.Positioner>
                {!isEmpty(query) && (
                    <Combobox.Content
                        // The page sets its own text color, which can be white.
                        color="ink"
                        maxH="80"
                        zIndex="dropdown">
                        <ArtistSearchResults
                            artists={collection.items}
                            error={error}
                            isSettled={isSettled}
                            newArtistId={newArtistId}
                        />
                    </Combobox.Content>
                )}
            </Combobox.Positioner>
        </Combobox.Root>
    );
};

export { ArtistSearch };
