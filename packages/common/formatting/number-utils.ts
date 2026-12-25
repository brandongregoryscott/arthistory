const MILLION = 1_000_000;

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

class NumberUtils {
    /** 2.9 million, 416,000, 291 */
    static formatApproximate(value: number): string {
        if (value >= MILLION) {
            return `${(value / MILLION).toFixed(1)} million`;
        }

        return NumberUtils.formatNumber(
            value >= 10_000 ? Math.round(value / 1000) * 1000 : value
        );
    }

    /** +22,054, -12, 0 */
    static formatChange(value: number): string {
        return signedFormat.format(value);
    }

    /** 2.5M, 500K, 291 */
    static formatCompact(value: number): string {
        return compactFormat.format(value);
    }

    /** 4,708,571 */
    static formatNumber(value: number): string {
        return numberFormat.format(value);
    }

    /** 3.6, 51, more than 100 */
    static formatRatio(ratio: number): string {
        if (ratio > 100) {
            return "more than 100";
        }

        return ratio >= 10 ? NumberUtils.formatNumber(ratio) : ratio.toFixed(1);
    }
}

export { NumberUtils };
