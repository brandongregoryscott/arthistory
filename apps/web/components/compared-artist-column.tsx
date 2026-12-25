import type { ComparedArtist, CurveScale } from "@repo/common";
import type { PropsWithChildren } from "react";
import {
    Box,
    Link as ChakraLink,
    Flex,
    IconButton,
    Spinner,
    Text,
} from "@chakra-ui/react";
import {
    formatLongMonth,
    formatNumber,
    getCurve,
    getCurveScale,
    isRecent,
} from "@repo/common";
import { Link } from "@tanstack/react-router";
import { X } from "lucide-react";
import type { ArtistPick } from "@/hooks";
import { trackEvent } from "@/utils/analytics";
import { getArtistPalette } from "@/utils/artist-palette";
import { formatCompact } from "@/utils/format";
import { CoverArt } from "./cover-art";

type ComparedArtistColumnProps = {
    /** Undefined when there's nobody to compare with. */
    growth: string | undefined;
    /** Smaller text, for when several columns share a row. */
    isDense: boolean;
    /** Whether heights can be compared with the other columns. */
    isScaleShared: boolean;
    onRemove: (id: string) => void;
    pick: ArtistPick;
    /** Fits every compared artist. */
    scale: CurveScale;
};

type ColumnProps = {
    id: string;
    isDense: boolean;
    name: string;
    onRemove: (id: string) => void;
} & PropsWithChildren;

type LatestCountProps = {
    artist: ComparedArtist;
    isDense: boolean;
};

const ComparedArtistColumn: React.FC<ComparedArtistColumnProps> = (props) => {
    const { growth, isDense, isScaleShared, pick, scale } = props;
    const { artist, id, isError, isLoading } = pick;

    if (isLoading) {
        return (
            <Column
                id={id}
                isDense={isDense}
                name="this artist"
                onRemove={props.onRemove}>
                <Box aria-label="Loading artist" role="status">
                    <Spinner size="lg" />
                </Box>
            </Column>
        );
    }

    if (artist === undefined) {
        return (
            <Column
                id={id}
                isDense={isDense}
                name="this artist"
                onRemove={props.onRemove}>
                <Text fontWeight="600">
                    {isError
                        ? "This artist didn't load. Reload the page to try again."
                        : "This artist isn't tracked yet."}
                </Text>
            </Column>
        );
    }

    const { name, points } = artist;
    const { highest } = isScaleShared ? scale : getCurveScale([points]);

    const handleNameClick = () =>
        trackEvent("Artist Selected", {
            artistId: id,
            source: "compare page",
        });

    return (
        <Column id={id} isDense={isDense} name={name} onRemove={props.onRemove}>
            <ChakraLink
                _hover={{ textDecoration: "none" }}
                asChild={true}
                color="inherit"
                display="block"
                fontFamily="heading"
                fontSize={getNameSize(name, isDense)}
                fontWeight="900"
                letterSpacing="-.01em"
                lineHeight="1"
                // Room for two lines, so the counts line up across a row.
                minH={{ lg: isDense ? "2em" : "auto" }}
                // Clears the remove button.
                mr="8"
                overflowWrap="anywhere">
                <Link
                    onClick={handleNameClick}
                    params={{ id }}
                    to="/artists/$id">
                    {name}
                </Link>
            </ChakraLink>
            <LatestCount artist={artist} isDense={isDense} />
            {growth !== undefined && (
                <Text fontWeight="600" mt="3">
                    {growth}
                </Text>
            )}
            <Box mt="auto" mx={{ base: "-5", lg: isDense ? "-6" : "-10" }}>
                <CoverArt
                    color={getArtistPalette(id).tone}
                    curve={getCurve(points, { ...scale, highest })}
                    height={{ base: "130px", lg: isDense ? "240px" : "330px" }}
                />
            </Box>
        </Column>
    );
};

const Column: React.FC<ColumnProps> = (props) => {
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

const LatestCount: React.FC<LatestCountProps> = (props) => {
    const { artist, isDense } = props;
    const latest = artist.points.at(-1);

    if (latest === undefined) {
        return <Text mt="4">No readings yet</Text>;
    }

    const { followers, time } = latest;

    return (
        <>
            <Text
                fontSize={{ base: "28px", lg: isDense ? "28px" : "40px" }}
                fontWeight="600"
                letterSpacing="-.02em"
                lineHeight="1.1"
                mt={{ base: "3", md: "5" }}>
                {isDense ? formatCompact(followers) : formatNumber(followers)}
            </Text>
            <Text>
                {isRecent(time)
                    ? "followers"
                    : `followers in ${formatLongMonth(time)}`}
            </Text>
        </>
    );
};

/** Sized by the longest word, so names wrap between words instead of inside them. */
const getNameSize = (name: string, isDense: boolean) => {
    const longest = Math.max(...name.split(" ").map((word) => word.length));

    if (isDense) {
        return {
            base: "48px",
            lg:
                longest > 9
                    ? "clamp(22px,1.9vw,36px)"
                    : "clamp(28px,2.9vw,46px)",
        };
    }

    return {
        base: "48px",
        lg:
            longest > 9 || name.length > 14
                ? "clamp(40px,4.6vw,72px)"
                : "clamp(64px,7.2vw,104px)",
    };
};

export { ComparedArtistColumn };
