import type { HTMLChakraProps } from "@chakra-ui/react";
import type { CurvePoint } from "@repo/common";
import { chakra } from "@chakra-ui/react";
import { getRidges } from "@repo/common";
import { isEmpty } from "lodash-es";

type CoverArtProps = {
    color: string;
    curve: CurvePoint[];
    height: HTMLChakraProps<"svg">["height"];
};

const SIZE = 100;

/** The artist's own follower curve, printed as overlapping ridges. */
const CoverArt: React.FC<CoverArtProps> = (props) => {
    const { color, curve, height } = props;

    if (isEmpty(curve)) {
        return null;
    }

    return (
        <chakra.svg
            aria-hidden={true}
            display="block"
            flexShrink="0"
            h={height}
            preserveAspectRatio="none"
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            w="full">
            {getRidges(curve, { height: SIZE, width: SIZE }).map((ridge) => (
                <path
                    d={ridge.path}
                    fill={color}
                    key={ridge.path}
                    opacity={ridge.opacity}
                />
            ))}
        </chakra.svg>
    );
};

export { CoverArt };
