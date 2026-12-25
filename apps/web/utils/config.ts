const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:6768";

/** Analytics is off without a key. */
const POSTHOG_KEY = import.meta.env.VITE_POSTHOG_KEY ?? "";

const POSTHOG_HOST =
    import.meta.env.VITE_POSTHOG_HOST ?? "https://us.i.posthog.com";

export { API_URL, POSTHOG_HOST, POSTHOG_KEY };
