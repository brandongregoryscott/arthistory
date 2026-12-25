import type { PropsWithChildren } from "react";
import { Flex, IconButton } from "@chakra-ui/react";
import { X } from "lucide-react";
import { getArtistPalette } from "@/utils/artist-palette";

type ArtistColumnProps = {
    id: string;
    isDense: boolean;
    name: string;
    onRemove: (id: string) => void;
} & PropsWithChildren;

const ArtistColumn: React.FC<ArtistColumnProps> = (props) => {
    const { children, id, isDense, name, onRemove } = props;
    const { background, foreground } = getArtistPalette(id);

    const handleRemoveClick = () => onRemove(id);

    return (
        <Flex
            bg={background}
            color={foreground}
            direction="column"
            minH={{ base: "200px", lg: "420px" }}
            minW="0"
            overflow="hidden"
            position="relative"
            pt={{ base: "4", md: "6" }}
            px={{ base: "5", lg: isDense ? "6" : "10" }}>
            {children}
            <IconButton
                _hover={{ bg: "blackAlpha.300" }}
                aria-label={`Remove ${name}`}
                borderRadius="full"
                color="inherit"
                onClick={handleRemoveClick}
                position="absolute"
                right="2"
                top="3"
                variant="ghost">
                <X />
            </IconButton>
        </Flex>
    );
};

export { ArtistColumn };
