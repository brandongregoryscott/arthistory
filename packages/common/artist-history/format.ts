const numberFormat = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
});

/** 4,708,571 */
const formatNumber = (value: number): string => numberFormat.format(value);

/** December 2026 */
const formatLongMonth = (time: number): string =>
    new Date(time).toLocaleDateString("en-US", {
        month: "long",
        timeZone: "UTC",
        year: "numeric",
    });

/** Dec 2026 */
const formatShortMonth = (time: number): string =>
    new Date(time).toLocaleDateString("en-US", {
        month: "short",
        timeZone: "UTC",
        year: "numeric",
    });

export { formatLongMonth, formatNumber, formatShortMonth };
