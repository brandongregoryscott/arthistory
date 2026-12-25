const syncDates = {
    /** PocketBase's own date format. */
    format: (timestamp: number) =>
        new Date(timestamp).toISOString().replace("T", " "),
    /** Midnight UTC on the Monday of the timestamp's week. */
    monday: (timestamp: number) => {
        const value = new Date(timestamp);

        value.setUTCHours(0, 0, 0, 0);
        value.setUTCDate(value.getUTCDate() - ((value.getUTCDay() + 6) % 7));

        return value.getTime();
    },
};

export { syncDates };
