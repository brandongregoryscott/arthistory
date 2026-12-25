import dotenv from "dotenv";
import { isEmpty } from "lodash-es";

type PocketbaseConfig = {
    email: string;
    password: string;
    url: string;
};

dotenv.config();

const config = {
    METRICS_HOST: process.env.METRICS_HOST ?? "127.0.0.1",
    METRICS_PORT: Number(process.env.METRICS_PORT ?? 9464),
    PORT: process.env.PORT ?? 6768,
    TRUST_PROXY_HOPS: Number(process.env.TRUST_PROXY_HOPS ?? 0),
    /** Where shared links point, and where the web app's page is read from. */
    WEB_URL: process.env.WEB_URL ?? "https://arthistory.brandonscott.me",
};

if (
    !Number.isSafeInteger(config.TRUST_PROXY_HOPS) ||
    config.TRUST_PROXY_HOPS < 0
) {
    throw new Error("Invalid TRUST_PROXY_HOPS.");
}

if (!URL.canParse(config.WEB_URL)) {
    throw new Error("Invalid WEB_URL.");
}

if (isEmpty(config.METRICS_HOST.trim())) {
    throw new Error("Invalid METRICS_HOST.");
}

if (
    !Number.isInteger(config.METRICS_PORT) ||
    config.METRICS_PORT < 1 ||
    config.METRICS_PORT > 65535
) {
    throw new Error("Invalid METRICS_PORT.");
}

// CLI tools and the server load their Pocketbase connection on use.
const loadPocketbaseConfig = (): PocketbaseConfig => {
    const url = process.env.POCKETBASE_URL ?? "";
    const email = process.env.POCKETBASE_SUPERUSER_EMAIL ?? "";
    const password = process.env.POCKETBASE_SUPERUSER_PASSWORD ?? "";
    const parsed = new URL(url);

    if (
        !["http:", "https:"].includes(parsed.protocol) ||
        !isEmpty(parsed.username) ||
        !isEmpty(parsed.password) ||
        parsed.pathname !== "/" ||
        !isEmpty(parsed.search) ||
        !isEmpty(parsed.hash) ||
        isEmpty(email.trim()) ||
        isEmpty(password)
    ) {
        throw new Error("Invalid server-side Pocketbase configuration.");
    }

    return { email, password, url: parsed.origin };
};

export { config, loadPocketbaseConfig };
export type { PocketbaseConfig };
