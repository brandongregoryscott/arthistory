// esbuild's binary loader, and the matching Vitest plugin, inline these files as bytes.
declare module "*.wasm" {
    const bytes: Uint8Array;

    // eslint-disable-next-line collation/no-default-export -- The binary loader only provides a default export.
    export default bytes;
}

declare module "*.woff" {
    const bytes: Uint8Array;

    // eslint-disable-next-line collation/no-default-export -- The binary loader only provides a default export.
    export default bytes;
}
