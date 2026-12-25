import { createSystem, defaultConfig, defineConfig } from "@chakra-ui/react";
import { DARK, SOFT } from "@repo/common";

const config = defineConfig({
    theme: {
        /** Looks shared by several components. One-off sizes stay with the component. */
        textStyles: {
            caption: { value: { fontSize: "15px" } },
            /** Poster-like names and titles. Sizes vary, so each component sets its own. */
            display: {
                value: {
                    fontFamily: "heading",
                    fontWeight: "900",
                    lineHeight: "1",
                },
            },
            lead: { value: { fontSize: "19px" } },
            stat: {
                value: {
                    fontWeight: "600",
                    letterSpacing: "-.02em",
                    lineHeight: "1.1",
                },
            },
        },
        tokens: {
            colors: {
                bar: { value: "#d9cfd2" },
                ink: { value: DARK },
                soft: { value: SOFT },
                tint: { value: "#f1ecee" },
            },
            fonts: {
                body: { value: "'Instrument Sans Variable', sans-serif" },
                heading: {
                    value: "'Big Shoulders Display Variable', 'Arial Narrow', sans-serif",
                },
            },
        },
    },
});

const theme = createSystem(defaultConfig, config);

export { theme };
