import { createSystem, defaultConfig, defineConfig } from "@chakra-ui/react";
import { DARK, SOFT } from "@/utils/artist-palette";

const config = defineConfig({
    theme: {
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

const system = createSystem(defaultConfig, config);

export { system };
