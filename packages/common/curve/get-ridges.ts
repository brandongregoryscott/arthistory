import { isEmpty } from "lodash-es";
import type { CurvePoint } from "./get-curve.js";

type RidgeBox = {
    height: number;
    width: number;
};

type Ridge = {
    opacity: number;
    path: string;
};

/** Each ridge is the same curve, squashed to this share of the height. */
const RIDGE_SCALES = [1, 0.8, 0.61, 0.43, 0.27, 0.13];

/** The artist's own follower curve as overlapping ridges, back to front, filling `box` from the bottom. */
const getRidges = (curve: CurvePoint[], box: RidgeBox): Ridge[] => {
    if (isEmpty(curve)) {
        return [];
    }

    const { height, width } = box;
    const start = (curve[0]?.x ?? 0) * width;
    const end = (curve.at(-1)?.x ?? 1) * width;

    return RIDGE_SCALES.map((scale, index) => {
        const line = curve
            .map(
                (point) =>
                    `${point.x * width},${height - point.y * height * scale}`
            )
            .join("L");

        return {
            opacity: 0.2 + index * 0.05,
            path: `M${start},${height}L${line}L${end},${height}Z`,
        };
    });
};

export { getRidges };
export type { Ridge, RidgeBox };
