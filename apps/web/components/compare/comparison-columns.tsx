import type { Comparison, CurveScale } from "@repo/common";
import { Grid } from "@chakra-ui/react";
import { formatGrowth } from "@repo/common";
import { isEmpty } from "lodash-es";
import type { ArtistPick } from "@/hooks";
import { MAX_COMPARED_ARTISTS } from "@/utils/parse-compared-ids";
import { AddArtistColumn } from "./add-artist-column";
import { ComparedArtistColumn } from "./compared-artist-column";

type ComparisonColumnsProps = {
    growth: Comparison["growth"];
    isScaleShared: boolean;
    onAdd: (id: string) => void;
    onRemove: (id: string) => void;
    picks: ArtistPick[];
    scale: CurveScale;
};

/** More than this wrap onto a second row. */
const MAX_COLUMNS = 6;

/** More than this are drawn compactly, and only fit side by side on the widest screens. */
const MAX_ROOMY_COLUMNS = 3;

const ComparisonColumns: React.FC<ComparisonColumnsProps> = (props) => {
    const {
        growth,
        isScaleShared,
        onAdd: handleAdd,
        onRemove: handleRemove,
        picks,
        scale,
    } = props;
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
                    onRemove={handleRemove}
                    pick={pick}
                    scale={scale}
                />
            ))}
            {!isFull && <AddArtistColumn onAdd={handleAdd} picks={picks} />}
        </Grid>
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
