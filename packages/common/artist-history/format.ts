const MILLION = 1_000_000;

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

/** 2.9 million, 416,000, 291 */
const formatApproximate = (value: number): string => {
    if (value >= MILLION) {
        return `${(value / MILLION).toFixed(1)} million`;
    }

    return formatNumber(
        value >= 10_000 ? Math.round(value / 1000) * 1000 : value
    );
};

/** 3.6, 51, more than 100 */
const formatRatio = (ratio: number): string => {
    if (ratio > 100) {
        return "more than 100";
    }

    return ratio >= 10 ? formatNumber(ratio) : ratio.toFixed(1);
};

export {
    formatApproximate,
    formatLongMonth,
    formatNumber,
    formatRatio,
    formatShortMonth,
};
