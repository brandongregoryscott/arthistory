/** FNV-1a: small, stable, and spreads similar IDs well. */
const hash = (value: string): number => {
    let result = 0x811c9dc5;

    for (let index = 0; index < value.length; index++) {
        result = Math.imul(result ^ value.charCodeAt(index), 0x01000193) >>> 0;
    }

    return (result ^ (result >>> 16)) >>> 0;
};

export { hash };
