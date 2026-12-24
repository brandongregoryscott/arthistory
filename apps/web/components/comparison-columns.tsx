import type { Comparison, CurveScale } from "@repo/common";
import { Box, Flex, Grid, Text } from "@chakra-ui/react";
import { formatGrowth } from "@repo/common";
import { isEmpty } from "lodash";
import type { ArtistPick } from "@/hooks";
import { MAX_COMPARED_ARTISTS } from "@/utils/compared-ids";
import { ArtistSearch } from "./artist-search";
import { ComparedArtistColumn } from "./compared-artist-column";

type ComparisonColumnsProps = {
    growth: Comparison["growth"];
    isScaleShared: boolean;
    onAdd: (id: string) => void;
    onRemove: (id: string) => void;
    picks: ArtistPick[];
    scale: CurveScale;
};

type AddArtistColumnProps = Pick<ComparisonColumnsProps, "onAdd" | "picks">;

/** More than this wrap onto a second row. */
const MAX_COLUMNS = 6;

/** More than this are drawn compactly, and only fit side by side on the widest screens. */
const MAX_ROOMY_COLUMNS = 3;

const ComparisonColumns: React.FC<ComparisonColumnsProps> = (props) => {
    const { growth, isScaleShared, picks, scale } = props;
    const isFull = picks.length >= MAX_COMPARED_ARTISTS;
    const slots = picks.length + (isFull ? 0 : 1);
    const columns = slots > MAX_COLUMNS ? Math.ceil(slots / 2) : slots;

    const isComparable =
        picks.every((pick) => !pick.isLoading) &&
        picks.filter((pick) => !isEmpty(pick.artist?.points)).length > 1;

    const getGrowthLabel = (id: string) => {
        if (!isComparable) {
            return undefined;
        }

        const shared = growth.find((other) => other.artist.id === id);

        return shared === undefined
            ? "Not enough shared dates"
            : formatGrowth(shared.percent);
    };

    return (
        <Grid templateColumns={getTemplateColumns(picks.length, columns)}>
            {picks.map((pick) => (
                <ComparedArtistColumn
                    growth={getGrowthLabel(pick.id)}
                    isDense={columns > MAX_ROOMY_COLUMNS}
                    isScaleShared={isScaleShared}
                    key={pick.id}
                    onRemove={props.onRemove}
                    pick={pick}
                    scale={scale}
                />
            ))}
            {!isFull && <AddArtistColumn onAdd={props.onAdd} picks={picks} />}
        </Grid>
    );
};

const AddArtistColumn: React.FC<AddArtistColumnProps> = (props) => {
    const { picks } = props;

    return (
        <Flex
            bg="tint"
            color="ink"
            direction="column"
            justify="center"
            minH="200px"
            minW="0"
            px={{ base: "5", lg: "6" }}
            py="8">
            <Text
                fontFamily="heading"
                fontSize="40px"
                fontWeight="900"
                lineHeight="1"
                mb="4">
                {isEmpty(picks) ? "Pick an artist" : "Who else?"}
            </Text>
            <Box maxW="460px">
                <ArtistSearch
                    color="ink"
                    disabledIds={picks.map((pick) => pick.id)}
                    label="Add an artist"
                    onSelect={props.onAdd}
                />
            </Box>
        </Flex>
    );
};

const getTemplateColumns = (artists: number, columns: number) => {
    if (artists > 0 && columns <= MAX_ROOMY_COLUMNS) {
        return {
            base: "minmax(0,1fr)",
            lg: `repeat(${artists},minmax(0,1fr)) minmax(240px,.5fr)`,
        };
    }

    return {
        base: "minmax(0,1fr)",
        lg: `repeat(${Math.min(columns, MAX_ROOMY_COLUMNS)},minmax(0,1fr))`,
        xl: `repeat(${columns},minmax(0,1fr))`,
    };
};

export { ComparisonColumns };
