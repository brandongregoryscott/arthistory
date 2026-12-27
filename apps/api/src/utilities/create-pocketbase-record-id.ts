import { times } from "lodash-es";
import { randomInt } from "node:crypto";

const ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

const ID_LENGTH = 15;

/** For a new record that others in the same batch have to refer to. */
const createPocketbaseRecordId = (): string =>
    times(ID_LENGTH, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

export { createPocketbaseRecordId };
