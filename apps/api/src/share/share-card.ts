import type { ArtistPalette, CurvePoint } from "@repo/common";
import headingExtraBold from "@fontsource/big-shoulders-display/files/big-shoulders-display-latin-800-normal.woff";
import headingBlack from "@fontsource/big-shoulders-display/files/big-shoulders-display-latin-900-normal.woff";
import headingExtraBoldLatinExt from "@fontsource/big-shoulders-display/files/big-shoulders-display-latin-ext-800-normal.woff";
import headingBlackLatinExt from "@fontsource/big-shoulders-display/files/big-shoulders-display-latin-ext-900-normal.woff";
import bodySemiBold from "@fontsource/instrument-sans/files/instrument-sans-latin-600-normal.woff";
import bodySemiBoldLatinExt from "@fontsource/instrument-sans/files/instrument-sans-latin-ext-600-normal.woff";
import { getRidges } from "@repo/common";
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import resvgWasm from "@resvg/resvg-wasm/index_bg.wasm";
import satori from "satori";

type ShareCard = {
    curve: CurvePoint[];
    headline: string;
    name: string;
    palette: ArtistPalette;
};

type Element = {
    props: Record<string, unknown>;
    type: string;
};

type Child = Element | string;

/** The size link previews expect, at a 1.91:1 ratio. */
const CARD = { height: 630, width: 1200 } as const;

/** A strip along the bottom: most curves flatten into wide bands that text can't sit on. */
const RIDGE_HEIGHT = 150;

const PADDING = 64;

const HEADING = "Big Shoulders Display";

const BODY = "Instrument Sans";

const FONTS = [
    { data: headingBlack, name: HEADING, weight: 900 },
    { data: headingBlackLatinExt, name: HEADING, weight: 900 },
    { data: headingExtraBold, name: HEADING, weight: 800 },
    { data: headingExtraBoldLatinExt, name: HEADING, weight: 800 },
    { data: bodySemiBold, name: BODY, weight: 600 },
    { data: bodySemiBoldLatinExt, name: BODY, weight: 600 },
] as const;

let ready: Promise<void> | undefined;

/** A 1200×630 PNG in the artist's colors: their name, their story and their follower curve. */
const renderShareCard = async (card: ShareCard): Promise<Uint8Array> => {
    ready ??= initWasm(resvgWasm);
    await ready;

    const svg = await satori(
        getCardElement(card) as unknown as Parameters<typeof satori>[0],
        {
            ...CARD,
            fonts: FONTS.map((font) => ({
                ...font,
                data: Buffer.from(font.data),
                style: "normal",
            })),
        }
    );

    return new Resvg(svg).render().asPng();
};

const getCardElement = (card: ShareCard): Element => {
    const { curve, headline, name, palette } = card;
    const ridges = getRidges(curve, {
        height: RIDGE_HEIGHT,
        width: CARD.width,
    });

    return element(
        "div",
        {
            style: {
                backgroundColor: palette.background,
                boxSizing: "border-box",
                color: palette.foreground,
                display: "flex",
                flexDirection: "column",
                fontFamily: HEADING,
                height: CARD.height,
                justifyContent: "space-between",
                padding: PADDING,
                paddingBottom: RIDGE_HEIGHT + 40,
                position: "relative",
                width: CARD.width,
            },
        },
        element(
            "svg",
            {
                height: RIDGE_HEIGHT,
                style: { bottom: 0, left: 0, position: "absolute" },
                viewBox: `0 0 ${CARD.width} ${RIDGE_HEIGHT}`,
                width: CARD.width,
            },
            ...ridges.map((ridge) =>
                element("path", {
                    d: ridge.path,
                    fill: palette.tone,
                    opacity: ridge.opacity,
                })
            )
        ),
        element(
            "div",
            {
                style: {
                    fontFamily: BODY,
                    fontSize: 30,
                    fontWeight: 600,
                    letterSpacing: "-0.01em",
                },
            },
            "arthistory"
        ),
        element(
            "div",
            { style: { display: "flex", flexDirection: "column" } },
            element(
                "div",
                {
                    style: {
                        fontSize: getNameSize(name),
                        fontWeight: 900,
                        letterSpacing: "-0.02em",
                        lineHeight: 0.95,
                    },
                },
                name
            ),
            element(
                "div",
                {
                    style: {
                        fontSize: 56,
                        fontWeight: 800,
                        lineHeight: 1.05,
                        marginTop: 20,
                    },
                },
                headline
            )
        )
    );
};

const getNameSize = (name: string) => {
    if (name.length > 28) {
        return 76;
    }

    if (name.length > 16) {
        return 110;
    }

    return name.length > 9 ? 150 : 190;
};

const element = (
    type: string,
    props: Record<string, unknown>,
    ...children: Child[]
): Element => ({ props: { ...props, children }, type });

export { renderShareCard };
export type { ShareCard };
