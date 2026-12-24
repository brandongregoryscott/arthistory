import type { SetStateAction } from "react";
import { Flex, IconButton, Text } from "@chakra-ui/react";
import { isUndefined } from "lodash";
import { Moon, Sun } from "lucide-react";
import { FooterLinks } from "./footer-links";

type FooterProps = {
    breakpoint: "desktop" | "mobile";
    darkMode: boolean;
    lastUpdated?: string;
    onThemeChange: (darkMode: boolean | SetStateAction<boolean>) => void;
};

const Footer: React.FC<FooterProps> = (props) => {
    const { breakpoint, darkMode, lastUpdated, onThemeChange } = props;

    const handleThemeClick = () => onThemeChange((value) => !value);

    return (
        <Flex
            align="center"
            as="footer"
            bg="bg.subtle"
            borderTopWidth="1px"
            flexWrap="wrap"
            gap="3"
            justify="space-between"
            px={{ base: "3", md: "6" }}
            py="3">
            <IconButton
                aria-label={
                    darkMode ? "Switch to light theme" : "Switch to dark theme"
                }
                onClick={handleThemeClick}
                size="sm"
                variant="ghost">
                {darkMode ? <Sun /> : <Moon />}
            </IconButton>
            {!isUndefined(lastUpdated) && (
                <Text color="fg.muted" fontSize="sm">
                    {breakpoint === "mobile" ? "Updated " : "Last updated "}
                    {new Date(lastUpdated).toLocaleDateString(undefined, {
                        dateStyle:
                            breakpoint === "mobile" ? "short" : undefined,
                    })}
                </Text>
            )}
            <Flex flexWrap="wrap" fontSize="sm" gap="3">
                <FooterLinks />
            </Flex>
        </Flex>
    );
};

export { Footer };
