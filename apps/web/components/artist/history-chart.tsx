import type {
    HistoryPoint,
    Milestone,
    Story,
    ArtistPalette,
} from "@repo/common";
import type { PointerEvent } from "react";
import { Box } from "@chakra-ui/react";
import { isEmpty } from "lodash-es";
import { useState } from "react";
import { useMeasure } from "react-use";
import { CHART_HEIGHT_PX, ChartGeometry } from "@/utils/chart-geometry";
import {
    getBridges,
    getMilestonePins,
    getNearestPoint,
    splitAtGaps,
} from "@/utils/history-scale";
import { ChartAxes } from "./chart-axes";
import { ChartLine } from "./chart-line";
import { ChartSeams } from "./chart-seams";
import { ChartTooltip } from "./chart-tooltip";
import { MilestonePins } from "./milestone-pins";

type HistoryChartProps = {
    milestones: Milestone[];
    name: string;
    palette: ArtistPalette;
    points: HistoryPoint[];
    story: Story;
};

/** Followers over time, with unrecorded stretches folded and drawn as dotted lines. */
const HistoryChart: React.FC<HistoryChartProps> = (props) => {
    const { milestones, name, palette, points, story } = props;
    const { background, foreground } = palette;
    const [ref, { width }] = useMeasure<HTMLDivElement>();
    const [pointerX, setPointerX] = useState<number>();
    const latest = points.at(-1);

    const handlePointerMove = (event: PointerEvent<SVGSVGElement>) =>
        setPointerX(
            event.clientX - event.currentTarget.getBoundingClientRect().left
        );

    const handlePointerLeave = () => setPointerX(undefined);

    if (width === 0 || latest === undefined) {
        return <Box h={CHART_HEIGHT_PX} ref={ref} />;
    }

    const geometry = new ChartGeometry({
        hasPins: !isEmpty(milestones),
        points,
        width,
    });
    const { bottom, height, isSmall, scale, top } = geometry;
    const parts = splitAtGaps(points);
    const bridges = getBridges(parts);
    const pins = getMilestonePins({ milestones, points });
    const active =
        pointerX === undefined
            ? undefined
            : getNearestPoint({ points, scale, x: pointerX });

    return (
        <Box h={`${height}px`} position="relative" ref={ref}>
            <svg
                aria-label={`${name}'s Spotify followers over time. ${story.detail}`}
                fill={foreground}
                height={height}
                onPointerLeave={handlePointerLeave}
                onPointerMove={handlePointerMove}
                role="img"
                style={{
                    display: "block",
                    fontSize: isSmall ? 12 : 13,
                    touchAction: "pan-y",
                }}
                width={width}>
                <ChartAxes color={foreground} geometry={geometry} />
                <ChartSeams bridges={bridges} geometry={geometry} />
                <ChartLine
                    bridges={bridges}
                    color={foreground}
                    geometry={geometry}
                    parts={parts}
                />
                <MilestonePins
                    geometry={geometry}
                    palette={palette}
                    pins={pins.slice(isSmall ? -1 : 0)}
                />
                <circle
                    cx={geometry.toX(latest)}
                    cy={geometry.toY(latest.followers)}
                    r={4.5}
                    stroke={background}
                    strokeWidth={2}
                />
                {active !== undefined && (
                    <g pointerEvents="none">
                        <line
                            stroke={foreground}
                            x1={geometry.toX(active)}
                            x2={geometry.toX(active)}
                            y1={top}
                            y2={bottom}
                        />
                        <circle
                            cx={geometry.toX(active)}
                            cy={geometry.toY(active.followers)}
                            r={5}
                            stroke={background}
                            strokeWidth={2}
                        />
                    </g>
                )}
            </svg>
            {active !== undefined && (
                <ChartTooltip
                    palette={palette}
                    point={active}
                    top={top}
                    width={width}
                    x={geometry.toX(active)}
                />
            )}
        </Box>
    );
};

export { HistoryChart };
