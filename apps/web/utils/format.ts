const compactFormat = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2,
    notation: "compact",
});

const numberFormat = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
});

const signedFormat = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
    signDisplay: "exceptZero",
});

/** 2.5M, 500K, 291 */
const formatCompact = (value: number): string => compactFormat.format(value);

/** 4,708,571 */
const formatNumber = (value: number): string => numberFormat.format(value);

/** +22,054, -12, 0 */
const formatChange = (value: number): string => signedFormat.format(value);

/** Dec 21, 2026 */
const formatDay = (time: number): string =>
    new Date(time).toLocaleDateString("en-US", {
        day: "numeric",
        month: "short",
        timeZone: "UTC",
        year: "numeric",
    });

/** Dec 2026 */
const formatMonth = (time: number): string =>
    new Date(time).toLocaleDateString("en-US", {
        month: "short",
        timeZone: "UTC",
        year: "numeric",
    });

export { formatChange, formatCompact, formatDay, formatMonth, formatNumber };
