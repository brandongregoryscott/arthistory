import { isSpotifyId, ValidationError } from "@repo/common";

const parseArtistId = (value: unknown): string => {
    if (!isSpotifyId(value)) {
        throw new ValidationError("Provide a Spotify artist ID.");
    }

    return value;
};

export { parseArtistId };
