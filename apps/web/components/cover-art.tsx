import type { HTMLChakraProps } from "@chakra-ui/react";
import type { CurvePoint } from "@repo/common";
import { chakra } from "@chakra-ui/react";
import { isEmpty } from "lodash-es";

type CoverArtProps = {
    color: string;
    curve: CurvePoint[];
    height: HTMLChakraProps<"svg">["height"];
};

/** Each ridge is the same curve, squashed to this share of the height. */
const RIDGES = [1, 0.8, 0.61, 0.43, 0.27, 0.13];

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
            {RIDGES.map((scale, index) => (
                <path
                    d={getRidgePath(curve, scale)}
                    fill={color}
                    key={scale}
                    opacity={0.2 + index * 0.05}
                />
            ))}
        </chakra.svg>
    );
};

const getRidgePath = (curve: CurvePoint[], scale: number) => {
    const start = (curve[0]?.x ?? 0) * SIZE;
    const end = (curve.at(-1)?.x ?? 1) * SIZE;
    const line = curve
        .map((point) => `${point.x * SIZE},${SIZE - point.y * SIZE * scale}`)
        .join("L");

    return `M${start},${SIZE}L${line}L${end},${SIZE}Z`;
};

export { CoverArt };
