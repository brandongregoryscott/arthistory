import { isString } from "lodash-es";

const isPocketbaseRecordId = (value: unknown): value is string =>
    isString(value) && /^[a-z0-9]{15}$/.test(value);

export { isPocketbaseRecordId };
