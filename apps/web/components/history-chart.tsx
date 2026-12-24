import type { HistoryPoint, Milestone, Story } from "@repo/common";
import type { PointerEvent } from "react";
import { Box } from "@chakra-ui/react";
import { formatNumber, formatShortMonth } from "@repo/common";
import { useState } from "react";
import { useMeasure } from "react-use";
import type { ArtistPalette } from "@/utils/artist-palette";
import type { MilestonePin, Seam } from "@/utils/history-scale";
import { formatCompact, formatDay } from "@/utils/format";
import {
    createHistoryScale,
    formatSeam,
    getBridges,
    getFollowerTicks,
    getMilestonePins,
    getNearestPoint,
    getTimeTicks,
    LONG_SEAM_DAYS,
    splitAtGaps,
} from "@/utils/history-scale";

type HistoryChartProps = {
    milestones: Milestone[];
    name: string;
    palette: ArtistPalette;
    points: HistoryPoint[];
    story: Story;
};

type SeamsProps = {
    bottom: number;
    /** One per seam, in the same order. */
    bridges: HistoryPoint[][];
    isSmall: boolean;
    seams: Seam[];
    top: number;
    toY: (followers: number) => number;
};

type MilestonePinsProps = {
    palette: ArtistPalette;
    pins: MilestonePin[];
    toX: (point: HistoryPoint) => number;
    toY: (followers: number) => number;
    width: number;
};

type ChartTooltipProps = {
    palette: ArtistPalette;
    point: HistoryPoint;
    top: number;
    width: number;
    x: number;
};

const LINE_WIDTH = 3.5;

const SMALL_WIDTH = 600;

/** In pixels. */
const CHART_HEIGHT = { base: 290, md: 420 };

/** For holding the chart's place before it can be drawn. */
const CHART_HEIGHT_PX = {
    base: `${CHART_HEIGHT.base}px`,
    md: `${CHART_HEIGHT.md}px`,
};

const TOOLTIP_WIDTH = 170;

/** Followers over time, with unrecorded stretches folded and drawn as dotted lines. */
const HistoryChart: React.FC<HistoryChartProps> = (props) => {
    const { milestones, name, palette, points, story } = props;
    const { background, foreground } = palette;
    const [ref, { width }] = useMeasure<HTMLDivElement>();
    const [pointerX, setPointerX] = useState<number>();
    const isSmall = width < SMALL_WIDTH;
    const height = isSmall ? CHART_HEIGHT.base : CHART_HEIGHT.md;
    const left = isSmall ? 46 : 54;
    const right = width - 14;
    const top = milestones.length > 0 ? 46 : 16;
    const bottom = height - 30;
    const latest = points.at(-1);

    const handlePointerMove = (event: PointerEvent<SVGSVGElement>) =>
        setPointerX(
            event.clientX - event.currentTarget.getBoundingClientRect().left
        );

    const handlePointerLeave = () => setPointerX(undefined);

    if (width === 0 || latest === undefined) {
        return <Box h={CHART_HEIGHT_PX} ref={ref} />;
    }

    const max = Math.max(1, ...points.map((point) => point.followers)) * 1.06;
    const scale = createHistoryScale({
        left,
        right,
        times: points.map((point) => point.time),
    });

    const toX = (point: HistoryPoint) => scale.toX(point.time);

    const toY = (followers: number) =>
        bottom - (followers / max) * (bottom - top);

    const toLine = (line: HistoryPoint[]) =>
        line
            .map(
                (point) =>
                    `${toX(point).toFixed(1)},${toY(point.followers).toFixed(1)}`
            )
            .join("L");

    const parts = splitAtGaps(points);
    // The straight lines across each unrecorded stretch.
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
                {getFollowerTicks({ count: isSmall ? 3 : 4, max }).map(
                    (followers) => (
                        <g key={followers}>
                            <line
                                stroke={foreground}
                                strokeOpacity={0.18}
                                x1={left}
                                x2={right}
                                y1={toY(followers)}
                                y2={toY(followers)}
                            />
                            <text
                                dy="4"
                                textAnchor="end"
                                x={left - 8}
                                y={toY(followers)}>
                                {formatCompact(followers)}
                            </text>
                        </g>
                    )
                )}
                <Seams
                    bottom={bottom}
                    bridges={bridges}
                    isSmall={isSmall}
                    seams={scale.seams}
                    toY={toY}
                    top={top}
                />
                {getTimeTicks({
                    maxX: width - 62,
                    minDistance: isSmall ? 58 : 70,
                    scale,
                    shortYear: isSmall,
                }).map((tick) => (
                    <text key={tick.x} x={tick.x} y={height - 8}>
                        {tick.label}
                    </text>
                ))}
                {scale.spans.map((span, index) => (
                    <path
                        d={`M${span.from},${bottom}L${toLine(parts[index] ?? [])}L${scale.toX(span.end)},${bottom}Z`}
                        fillOpacity={0.24}
                        key={span.start}
                    />
                ))}
                <g
                    fill="none"
                    stroke={foreground}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={LINE_WIDTH}>
                    {bridges.map((bridge) => (
                        <path
                            d={`M${toLine(bridge)}`}
                            key={bridge[0]?.time}
                            strokeDasharray="2 6"
                            strokeOpacity={0.55}
                        />
                    ))}
                    {parts.map((part) => (
                        <path
                            // A lone capture still needs a visible dot.
                            d={`M${toLine(part.length === 1 ? [...part, ...part] : part)}`}
                            key={part[0]?.time}
                        />
                    ))}
                </g>
                <MilestonePins
                    palette={palette}
                    pins={pins.slice(isSmall ? -1 : 0)}
                    toX={toX}
                    toY={toY}
                    width={width}
                />
                <circle
                    cx={toX(latest)}
                    cy={toY(latest.followers)}
                    r={4.5}
                    stroke={background}
                    strokeWidth={2}
                />
                {active !== undefined && (
                    <g pointerEvents="none">
                        <line
                            stroke={foreground}
                            x1={toX(active)}
                            x2={toX(active)}
                            y1={top}
                            y2={bottom}
                        />
                        <circle
                            cx={toX(active)}
                            cy={toY(active.followers)}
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
                    x={toX(active)}
                />
            )}
        </Box>
    );
};

const Seams: React.FC<SeamsProps> = (props) => {
    const { bottom, bridges, isSmall, seams, top, toY } = props;

    return seams.map((seam, index) => {
        const ends = bridges[index] ?? [];
        const middle =
            ends.reduce((total, point) => total + toY(point.followers), 0) / 2;
        // Keep the label in whichever half the dotted line isn't crossing.
        const position = middle > (top + bottom) / 2 ? 0.3 : 0.72;
        const x = (seam.from + seam.to) / 2 + 4;
        const y = top + (bottom - top) * position;

        return (
            <g key={seam.from}>
                <rect
                    fill="#000000"
                    fillOpacity={0.12}
                    height={bottom - top}
                    width={seam.to - seam.from}
                    x={seam.from}
                    y={top}
                />
                {seam.days > LONG_SEAM_DAYS && !isSmall && (
                    <text
                        textAnchor="middle"
                        transform={`translate(${x},${y}) rotate(-90)`}>
                        {formatSeam(seam.days)}
                    </text>
                )}
            </g>
        );
    });
};

const MilestonePins: React.FC<MilestonePinsProps> = (props) => {
    const { palette, pins, toX, toY, width } = props;
    const { background, foreground } = palette;

    return pins.map((pin) => {
        const { milestone, point } = pin;
        const x = toX(point);
        const y = toY(point.followers);

        return (
            <g key={milestone.followers}>
                <line
                    stroke={foreground}
                    x1={x}
                    x2={x}
                    y1={y - 8}
                    y2={y - 26}
                />
                <circle
                    cx={x}
                    cy={y}
                    fill={background}
                    r={4.5}
                    stroke={foreground}
                    strokeWidth={2.5}
                />
                <text
                    fontWeight={600}
                    textAnchor={getPinAnchor(x, width)}
                    x={x}
                    y={y - 32}>
                    {formatCompact(milestone.followers)},{" "}
                    {formatShortMonth(milestone.after)}
                </text>
            </g>
        );
    });
};

const ChartTooltip: React.FC<ChartTooltipProps> = (props) => {
    const { palette, point, top, width, x } = props;
    const { background, foreground } = palette;

    return (
        <Box
            bg={foreground}
            borderRadius="4px"
            color={background}
            fontSize="13px"
            left={`${Math.max(0, Math.min(x + 12, width - TOOLTIP_WIDTH))}px`}
            lineHeight="1.6"
            pointerEvents="none"
            position="absolute"
            px="3"
            py="2"
            top={`${top}px`}>
            <Box fontWeight="600">{formatDay(point.time)}</Box>
            {formatNumber(point.followers)} followers
        </Box>
    );
};

/** Labels near an edge grow inwards instead of running off the chart. */
const getPinAnchor = (x: number, width: number) => {
    if (x > width - 90) {
        return "end";
    }

    return x < 50 ? "start" : "middle";
};

export { CHART_HEIGHT_PX, HistoryChart };
