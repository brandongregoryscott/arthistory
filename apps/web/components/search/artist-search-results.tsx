import type { Artist } from "@repo/common";
import { Combobox, Text } from "@chakra-ui/react";
import { getArtistName } from "@repo/common";
import { canOpenArtist } from "@/utils/can-open-artist";
import { UntrackedArtist } from "./untracked-artist";

type ArtistSearchResultsProps = {
    artists: Artist[];
    error: Error | null;
    /** Whether these are the results for what's typed now. */
    isSettled: boolean;
    /** Set when a pasted link's artist hasn't been added yet. */
    newArtistId: string | undefined;
};

const ArtistSearchResults: React.FC<ArtistSearchResultsProps> = (props) => {
    const { artists, error, isSettled, newArtistId } = props;

    return (
        <>
            {artists.map((artist) =>
                canOpenArtist(artist) ? (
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
        </>
    );
};

const getEmptyMessage = (isSettled: boolean, error: Error | null) => {
    if (error !== null) {
        return "Search isn't working right now";
    }

    return isSettled
        ? "No artists found. Paste their Spotify link to add them."
        : "Searching…";
};

export { ArtistSearchResults };
