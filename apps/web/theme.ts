import { createSystem, defaultConfig, defineConfig } from "@chakra-ui/react";

const config = defineConfig({
    theme: {
        tokens: {
            colors: {
                ink: { value: "#161214" },
                soft: { value: "#6b6266" },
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
