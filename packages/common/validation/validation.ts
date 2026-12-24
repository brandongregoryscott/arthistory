const isSpotifyId = (value: unknown): value is string =>
    typeof value === "string" && /^[A-Za-z0-9]{22}$/.test(value);

export { isSpotifyId };
