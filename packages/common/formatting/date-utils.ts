class DateUtils {
    /** Dec 21, 2026 */
    static formatDay(time: number): string {
        return new Date(time).toLocaleDateString("en-US", {
            day: "numeric",
            month: "short",
            timeZone: "UTC",
            year: "numeric",
        });
    }

    /** December 2026 */
    static formatLongMonth(time: number): string {
        return new Date(time).toLocaleDateString("en-US", {
            month: "long",
            timeZone: "UTC",
            year: "numeric",
        });
    }

    /** Dec 2026 */
    static formatShortMonth(time: number): string {
        return new Date(time).toLocaleDateString("en-US", {
            month: "short",
            timeZone: "UTC",
            year: "numeric",
        });
    }

    /** Midnight UTC on the Monday of the week that includes `time`. */
    static getWeekStart(time: number): number {
        const date = new Date(time);

        date.setUTCHours(0, 0, 0, 0);
        date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));

        return date.getTime();
    }
}

export { DateUtils };
