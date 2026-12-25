import type { CurveScale } from "@repo/common";
import { Box, Link as ChakraLink, Spinner, Text } from "@chakra-ui/react";
import { getCurve, getCurveScale } from "@repo/common";
import { Link } from "@tanstack/react-router";
import type { ArtistPick } from "@/hooks";
import { Analytics } from "@/utils/analytics";
import { getArtistPalette } from "@/utils/artist-palette";
import { ArtistColumn } from "./artist-column";
import { CoverArt } from "./cover-art";
import { LatestCount } from "./latest-count";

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

const ComparedArtistColumn: React.FC<ComparedArtistColumnProps> = (props) => {
    const {
        growth,
        isDense,
        isScaleShared,
        onRemove: handleRemove,
        pick,
        scale,
    } = props;
    const { artist, id, isError, isLoading } = pick;

    if (isLoading) {
        return (
            <ArtistColumn
                id={id}
                isDense={isDense}
                name="this artist"
                onRemove={handleRemove}>
                <Box aria-label="Loading artist" role="status">
                    <Spinner size="lg" />
                </Box>
            </ArtistColumn>
        );
    }

    if (artist === undefined) {
        return (
            <ArtistColumn
                id={id}
                isDense={isDense}
                name="this artist"
                onRemove={handleRemove}>
                <Text fontWeight="600">
                    {isError
                        ? "This artist didn't load. Reload the page to try again."
                        : "This artist isn't tracked yet."}
                </Text>
            </ArtistColumn>
        );
    }

    const { name, points } = artist;
    const { highest } = isScaleShared ? scale : getCurveScale([points]);

    const handleNameClick = () =>
        Analytics.track("Artist Selected", {
            artistId: id,
            source: "compare page",
        });

    return (
        <ArtistColumn
            id={id}
            isDense={isDense}
            name={name}
            onRemove={handleRemove}>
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
        </ArtistColumn>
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
