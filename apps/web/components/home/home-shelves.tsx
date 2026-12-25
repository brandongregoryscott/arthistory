import type { Shelf } from "@repo/common";
import { Grid } from "@chakra-ui/react";
import { GUTTER } from "@/components/page-layout";
import { ArtistShelf, COLUMN_GAP } from "./artist-shelf";
import { MissingArtist } from "./missing-artist";

type HomeShelvesProps = {
    shelves: Shelf[];
};

const HomeShelves: React.FC<HomeShelvesProps> = (props) => {
    const { shelves } = props;

    return (
        <Grid
            columnGap={COLUMN_GAP}
            px={GUTTER}
            py={{ base: "12", md: "20" }}
            rowGap={{ base: "14", md: "20" }}
            templateColumns={{
                base: "minmax(0,1fr)",
                lg: "repeat(2,minmax(0,1fr))",
            }}>
            {shelves.map((shelf) => (
                <ArtistShelf key={shelf.kind} shelf={shelf} />
            ))}
            <MissingArtist />
        </Grid>
    );
};

export { HomeShelves };
