import { isString } from "lodash-es";

const isSpotifyId = (value: unknown): value is string =>
    isString(value) && /^[A-Za-z0-9]{22}$/.test(value);

export { isSpotifyId };
