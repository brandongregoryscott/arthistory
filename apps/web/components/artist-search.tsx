import type { ArtistWithTrackingStatus } from "@repo/common";
import { Box, Combobox, createListCollection, Text } from "@chakra-ui/react";
import { parseSpotifyArtistLink } from "@repo/common";
import { useNavigate } from "@tanstack/react-router";
import { isEmpty } from "lodash";
import { useRef, useState } from "react";
import { useDebounce } from "react-use";
import { useFindArtists } from "@/hooks";
import { trackEvent } from "@/utils/analytics";
import { getArtistName } from "@/utils/artist-name";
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
    id: string;
    name: string;
};

const DEBOUNCE_MS = 200;

/** Long enough that a search isn't recorded while it's still being typed. */
const TRACKING_DEBOUNCE_MS = 1500;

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
    const trackedQuery = useRef("");
    const query = value.trim();
    const isSettled = query === settledQuery && !isFetching;
    const collection = createListCollection({
        isItemDisabled: (artist) =>
            !canOpen(artist) || disabledIds.includes(artist.id),
        items: isEmpty(query) ? [] : artists,
        itemToString: getArtistName,
        itemToValue: (artist) => artist.id,
    });

    useDebounce(() => setSettledQuery(query), DEBOUNCE_MS, [query]);

    const trackSearch = () => {
        if (isEmpty(query) || query === trackedQuery.current) {
            return;
        }

        // Spotify's share links end with a code that identifies who shared them.
        const [queryWithoutCode = ""] = query.split("?");

        trackedQuery.current = query;
        trackEvent("Artist Searched", {
            isLink: parseSpotifyArtistLink(query) !== undefined,
            query: queryWithoutCode,
            totalCount: artists.length,
        });
    };

    useDebounce(
        () => {
            if (isSettled && error === null) {
                trackSearch();
            }
        },
        TRACKING_DEBOUNCE_MS,
        [query, isSettled]
    );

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

        trackEvent("Artist Selected", {
            artistId: itemValue,
            source: "search",
        });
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
                            canOpen(artist) ? (
                                <Combobox.Item item={artist} key={artist.id}>
                                    <Combobox.ItemText>
                                        {getArtistName(artist)}
                                    </Combobox.ItemText>
                                    {!artist.isTracked && (
                                        <Text color="fg.muted" fontSize="sm">
                                            Just added
                                        </Text>
                                    )}
                                </Combobox.Item>
                            ) : (
                                <UntrackedArtist
                                    id={artist.id}
                                    key={artist.id}
                                    name={getArtistName(artist)}
                                />
                            )
                        )}
                        {/* Without this part, Chakra hides a dropdown that has no items. */}
                        <Combobox.Empty p="0" textAlign="start">
                            {newArtistId !== undefined && isSettled ? (
                                <UntrackedArtist
                                    id={newArtistId}
                                    key={newArtistId}
                                    name="New to arthistory"
                                />
                            ) : (
                                <Text color="fg.muted" p="3" role="status">
                                    {getEmptyMessage(isSettled, error)}
                                </Text>
                            )}
                        </Combobox.Empty>
                    </Combobox.Content>
                </Combobox.Positioner>
            )}
        </Combobox.Root>
    );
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

/** Artists who were just added have a page before their first numbers arrive. */
const canOpen = (artist: ArtistWithTrackingStatus) =>
    artist.isTracked || artist.syncEnabled === true;

const getEmptyMessage = (isSettled: boolean, error: Error | null) => {
    if (error !== null) {
        return "Search isn't working right now";
    }

    return isSettled
        ? "No artists found. Paste their Spotify link to add them."
        : "Searching…";
};

export { ArtistSearch };
