const config = {
    API_URL: import.meta.env.VITE_API_URL ?? "http://localhost:6768",
    POSTHOG_HOST:
        import.meta.env.VITE_POSTHOG_HOST ?? "https://us.i.posthog.com",
    /** Analytics is off without a key. */
    POSTHOG_KEY: import.meta.env.VITE_POSTHOG_KEY ?? "",
};

export { config };
