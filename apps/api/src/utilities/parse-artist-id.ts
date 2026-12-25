import { SpotifyUtils, ValidationError } from "@repo/common";

const parseArtistId = (value: unknown): string => {
    if (!SpotifyUtils.isId(value)) {
        throw new ValidationError("Provide a Spotify artist ID.");
    }

    return value;
};

export { parseArtistId };
