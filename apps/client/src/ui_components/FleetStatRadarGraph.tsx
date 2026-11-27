import { STAT_ABBREVIATIONS, STAT_LABELS, type DisplayStatKey, type StatsMap } from '@deephorizon/shared';
import styles from './FleetSelectorOverlay.module.css';
import { useState, useLayoutEffect, useEffect, useRef, useMemo } from 'react';

type StatMatrixId = 'survivability' | 'combat' | 'aviation';
type RadarScaleMode = 'par' | 'recAvg';

interface StatMatrixTabConfig {
    id: StatMatrixId;
    label: string;
    keys: readonly DisplayStatKey[];
}

// Add or reorder DisplayStatKey entries here—geometry scales automatically with keys.length
const STAT_MATRIX_TABS: readonly StatMatrixTabConfig[] = [
    {
        id: 'survivability',
        label: 'Survivability',
        keys: ['hp', 'armor', 'evasion', 'luck'],
    },
    {
        id: 'combat',
        label: 'Combat',
        keys: ['firepower', 'torpedo', 'aa', 'asw', 'los'],
    },
    {
        id: 'aviation',
        label: 'Aviation',
        keys: [
            'aircraftCount',
            'fighterPower',
            'aircraftTorpedo',
            'aircraftBomb',
            'aircraftInterception',
        ],
    },
] as const;

interface FleetStatRadarGraphProps {
    stats: StatsMap;
    recommendedTotalStats?: StatsMap;
}

const PAR_RING_RATIO = 0.5; // Recommended benchmark sits at par radius; outer ring (100%) allows over-target room
const CURVE_EXPONENT = 0.65; // Power curve lifts mid-range values without flattening high-stat spikes

// Larger viewBox + inner radius leaves room for blocky cards around the perimeter
const RADAR_VIEW_SIZE = 440;
const RADAR_CX = RADAR_VIEW_SIZE / 2;
const RADAR_CY = RADAR_VIEW_SIZE / 2;
const RADAR_MAX_RADIUS = 104;
const RADAR_CARD_RADIUS = RADAR_MAX_RADIUS + 56;
const RADAR_RING_COUNT = 5;

type RgbTuple = readonly [number, number, number];

interface StatusRgbSet {
    red: RgbTuple | null;
    yellow: RgbTuple | null;
    green: RgbTuple | null;
}

interface GradientVisual {
    hasGradient: boolean;
    color: string;
    boxShadow: string;
}

interface RadarAxisGeometry {
    key: DisplayStatKey;
    abbr: string;
    fullLabel: string;
    angleRad: number;
    axisEnd: { x: number; y: number };
    cardPos: { x: number; y: number };
    currentVal: number;
    recVal: number | undefined;
    hasRec: boolean;
    gradient: GradientVisual;
    currentPoint: { x: number; y: number };
    recPoint: { x: number; y: number };
}

interface RadarGeometryResult {
    axesGeometry: RadarAxisGeometry[];
    currentPolygonPoints: string;
    hasAnyRecommended: boolean;
    recommendedPolygonPoints: string;
}

let sharedProbe: HTMLSpanElement | null = null;

const getSharedProbe = (): HTMLSpanElement | null => {
    if (typeof document === 'undefined' || !document.body) return null;
    if (!sharedProbe) {
        sharedProbe = document.createElement('span');
        sharedProbe.style.position = 'fixed';
        sharedProbe.style.visibility = 'hidden';
        sharedProbe.style.pointerEvents = 'none';
    }
    return sharedProbe;
};

const parseColorToRgb = (color: string): RgbTuple | null => {
    const trimmed = color.trim();

    const hexMatch = /^#([0-9a-fA-F]{6})$/.exec(trimmed);
    if (hexMatch) {
        const hex = hexMatch[1];
        return [
            parseInt(hex.slice(0, 2), 16),
            parseInt(hex.slice(2, 4), 16),
            parseInt(hex.slice(4, 6), 16),
        ];
    }

    const rgbMatch = /^rgba?\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)(?:\s*,\s*[0-9.]+\s*)?\)$/i.exec(trimmed);
    if (rgbMatch) {
        return [
            Math.max(0, Math.min(255, Math.round(Number(rgbMatch[1])))),
            Math.max(0, Math.min(255, Math.round(Number(rgbMatch[2])))),
            Math.max(0, Math.min(255, Math.round(Number(rgbMatch[3])))),
        ];
    }

    return null;
};

const resolveCssColorToRgb = (cssColor: string, scopeEl: Element | null): RgbTuple | null => {
    const direct = parseColorToRgb(cssColor);
    if (direct) return direct;

    const probe = getSharedProbe();
    if (!probe) return null;

    probe.style.color = cssColor;
    const parent = scopeEl ?? document.querySelector('[data-theme]') ?? document.body;
    if (probe.parentElement !== parent) {
        parent.appendChild(probe);
    }

    return parseColorToRgb(getComputedStyle(probe).color);
};

const getStatusRgbSet = (scopeEl: Element | null): StatusRgbSet => ({
    red: resolveCssColorToRgb('var(--fleet-stat-matrix-radar-status-red)', scopeEl),
    yellow: resolveCssColorToRgb('var(--fleet-stat-matrix-radar-status-yellow)', scopeEl),
    green: resolveCssColorToRgb('var(--fleet-stat-matrix-radar-status-green)', scopeEl),
});

const mixRgb = (a: RgbTuple, b: RgbTuple, t: number): RgbTuple => {
    const k = Math.max(0, Math.min(1, t));
    return [
        Math.round(a[0] + (b[0] - a[0]) * k),
        Math.round(a[1] + (b[1] - a[1]) * k),
        Math.round(a[2] + (b[2] - a[2]) * k),
    ];
};

// Continuous gradient across ratio = currentVal / recVal:
// - <= 0.50: pure red
// - 0.50 -> 0.75: red -> pure yellow
// - 0.75 -> 1.00: pure yellow -> pure green
// - >= 1.00: pure green
const getGradientVisual = (
    currentVal: number,
    recVal: number | undefined,
    statusRgb: StatusRgbSet
): GradientVisual => {
    if (recVal === undefined || recVal <= 0) {
        return {
            hasGradient: false,
            color: 'var(--fleet-stat-matrix-radar-text-primary)',
            boxShadow: 'none',
        };
    }

    const redVar = 'var(--fleet-stat-matrix-radar-status-red)';
    const yellowVar = 'var(--fleet-stat-matrix-radar-status-yellow)';
    const greenVar = 'var(--fleet-stat-matrix-radar-status-green)';

    const ratio = Math.max(0, currentVal / recVal);
    let rgb: RgbTuple | null = null;
    let fallbackVar = greenVar;
    let glowStrength = 1;

    if (ratio <= 0.5) {
        rgb = statusRgb.red;
        fallbackVar = redVar;
        glowStrength = 1 - Math.min(1, ratio / 0.5) * 0.25;
    } else if (ratio < 0.75) {
        const t = (ratio - 0.5) / 0.25;
        rgb = statusRgb.red && statusRgb.yellow ? mixRgb(statusRgb.red, statusRgb.yellow, t) : null;
        fallbackVar = t < 0.5 ? redVar : yellowVar;
        glowStrength = 0.85;
    } else if (ratio < 1.0) {
        const t = (ratio - 0.75) / 0.25;
        rgb = statusRgb.yellow && statusRgb.green ? mixRgb(statusRgb.yellow, statusRgb.green, t) : null;
        fallbackVar = t < 0.5 ? yellowVar : greenVar;
        glowStrength = 0.9;
    } else {
        rgb = statusRgb.green;
        fallbackVar = greenVar;
    }

    if (!rgb) {
        return {
            hasGradient: true,
            color: fallbackVar,
            boxShadow: `0 0 0 1px ${fallbackVar}, 0 0 11px ${fallbackVar}`,
        };
    }

    const [r, g, b] = rgb;
    const alpha = (0.32 + 0.23 * Math.max(0, Math.min(1, glowStrength))).toFixed(2);
    return {
        hasGradient: true,
        color: `rgb(${r}, ${g}, ${b})`,
        boxShadow: `0 0 0 1px rgba(${r}, ${g}, ${b}, 0.9), 0 0 12px rgba(${r}, ${g}, ${b}, ${alpha})`,
    };
};

// Step rule: base 50; if > 5 rings, step 75; if > 5 rings at 75, step 100 (and multiples of 100 above 500)
const computeStepAndRings = (maxVal: number): { step: number; ringCount: number; ceiling: number } => {
    const safeMax = Math.max(50, maxVal);

    let step = 50;
    let ringCount = Math.ceil(safeMax / step);

    if (ringCount > 5) {
        step = 75;
        ringCount = Math.ceil(safeMax / step);
    }

    if (ringCount > 5) {
        step = 100;
        ringCount = Math.ceil(safeMax / step);
    }

    if (ringCount > 5) {
        step = Math.ceil(safeMax / (5 * 100)) * 100;
        ringCount = Math.max(1, Math.ceil(safeMax / step));
    }

    return {
        step,
        ringCount,
        ceiling: step * ringCount,
    };
};

const applyCurveRatio = (value: number, ceiling: number): number => {
    if (ceiling <= 0) return 0;
    const linearRatio = Math.max(0, Math.min(1, Math.max(0, value) / ceiling));
    return Math.pow(linearRatio, CURVE_EXPONENT);
};

// Maps a raw value onto a [0, 1] radial ratio:
// - When a positive recommended benchmark exists, recVal maps to PAR_RING_RATIO linearly,
//   and then CURVE_EXPONENT shapes the ratio cleanly.
// - When recVal is missing or <= 0, falls back to the step-quantized ceiling for that stat.
const computeAxisRadialRatio = (value: number, recVal: number | undefined): number => {
    const safeVal = Math.max(0, value);
    const ceiling =
        recVal !== undefined && recVal > 0
            ? recVal / PAR_RING_RATIO
            : computeStepAndRings(safeVal).ceiling;
    return applyCurveRatio(safeVal, ceiling);
};

const polarToCartesian = (cx: number, cy: number, radius: number, angleRad: number) => ({
    x: cx + radius * Math.cos(angleRad),
    y: cy + radius * Math.sin(angleRad),
});

const pointsToSvgString = (pts: ReadonlyArray<{ x: number; y: number }>) =>
    pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

const computeRadarGeometry = ({
    keys,
    stats,
    recommendedTotalStats,
    useRecAvgScale,
    avgRecommendedStat,
    scopeEl,
}: {
    keys: ReadonlyArray<DisplayStatKey>;
    stats: StatsMap;
    recommendedTotalStats: StatsMap | undefined;
    useRecAvgScale: boolean;
    avgRecommendedStat: number | null;
    scopeEl: Element | null;
}): RadarGeometryResult => {
    const axisCount = keys.length;

    const getRatio = (value: number, recVal: number | undefined): number => {
        if (useRecAvgScale && avgRecommendedStat) {
            // Middle ring (0.50 radius) = 1x avgRecommendedStat; outer ring (1.00 radius) = 2x avgRecommendedStat
            return applyCurveRatio(value, avgRecommendedStat * 2);
        }
        return computeAxisRadialRatio(value, recVal);
    };

    const statusRgb = getStatusRgbSet(scopeEl);

    const axesGeometry = keys.map((key, index) => {
        const angleRad = -Math.PI / 2 + (2 * Math.PI * index) / Math.max(1, axisCount);
        const axisEnd = polarToCartesian(RADAR_CX, RADAR_CY, RADAR_MAX_RADIUS, angleRad);
        const cardPos = polarToCartesian(RADAR_CX, RADAR_CY, RADAR_CARD_RADIUS, angleRad);

        const currentVal = stats[key] ?? 0;
        const recVal = recommendedTotalStats?.[key];
        const hasRec = recVal !== undefined && recVal > 0;
        const gradient = getGradientVisual(currentVal, recVal, statusRgb);

        const currentRatio = getRatio(currentVal, recVal);
        const recRatio = hasRec ? getRatio(recVal, recVal) : 0;

        return {
            key,
            abbr: STAT_ABBREVIATIONS[key],
            fullLabel: STAT_LABELS[key],
            angleRad,
            axisEnd,
            cardPos,
            currentVal,
            recVal,
            hasRec,
            gradient,
            currentPoint: polarToCartesian(
                RADAR_CX,
                RADAR_CY,
                RADAR_MAX_RADIUS * currentRatio,
                angleRad
            ),
            recPoint: polarToCartesian(RADAR_CX, RADAR_CY, RADAR_MAX_RADIUS * recRatio, angleRad),
        };
    });

    const hasAnyRecommended = Boolean(
        recommendedTotalStats && keys.some((key) => (recommendedTotalStats[key] ?? 0) > 0)
    );

    return {
        axesGeometry,
        currentPolygonPoints: pointsToSvgString(axesGeometry.map((a) => a.currentPoint)),
        hasAnyRecommended,
        recommendedPolygonPoints: hasAnyRecommended
            ? pointsToSvgString(axesGeometry.map((a) => a.recPoint))
            : '',
    };
};

const useThemeScope = (containerRef: React.RefObject<HTMLDivElement | null>) => {
    const [themeTick, setThemeTick] = useState(0);
    const [mountedScope, setMountedScope] = useState<Element | null>(null);

    useLayoutEffect(() => {
        if (containerRef.current && mountedScope !== containerRef.current) {
            setMountedScope(containerRef.current);
        }
    }, [containerRef, mountedScope]);

    useEffect(() => {
        if (typeof MutationObserver === 'undefined' || typeof document === 'undefined') return;
        const target = document.querySelector('[data-theme]') ?? document.documentElement;
        const observer = new MutationObserver(() => {
            setThemeTick((prev) => prev + 1);
        });
        observer.observe(target, { attributes: true, attributeFilter: ['data-theme'] });
        return () => observer.disconnect();
    }, []);

    return {
        mountedScope,
        themeTick,
    };
};

export const FleetStatRadarGraph: React.FC<FleetStatRadarGraphProps> = ({
    stats = {},
    recommendedTotalStats,
}) => {
    const [statUI, setStatUI] = useState<string>('survivability');
    const [scaleMode, setScaleMode] = useState<RadarScaleMode>('par');
    const [hoveredStatKey, setHoveredStatKey] = useState<DisplayStatKey | null>(null);
    const [tooltipPos, setTooltipPos] = useState<{
        left: number;
        top: number;
        placement: 'above' | 'below';
    } | null>(null);

    const containerRef = useRef<HTMLDivElement | null>(null);
    const { mountedScope, themeTick } = useThemeScope(containerRef);

    const activeTab = useMemo(
        () => STAT_MATRIX_TABS.find((tab) => tab.id === statUI) ?? STAT_MATRIX_TABS[0],
        [statUI]
    );

    const avgRecommendedStat = useMemo(() => {
        if (!recommendedTotalStats) return null;
        const positiveRecs = activeTab.keys
            .map((key) => recommendedTotalStats[key])
            .filter((val): val is number => val !== undefined && val > 0);

        if (positiveRecs.length === 0) return null;
        const sum = positiveRecs.reduce((acc, val) => acc + val, 0);
        return sum / positiveRecs.length;
    }, [activeTab.keys, recommendedTotalStats]);

    const useRecAvgScale =
        scaleMode === 'recAvg' && avgRecommendedStat !== null && avgRecommendedStat > 0;

    const {
        axesGeometry,
        currentPolygonPoints,
        hasAnyRecommended,
        recommendedPolygonPoints,
    } = useMemo(
        () =>
            computeRadarGeometry({
                keys: activeTab.keys,
                stats,
                recommendedTotalStats,
                useRecAvgScale,
                avgRecommendedStat,
                scopeEl: mountedScope,
            }),
        [
            activeTab.keys,
            avgRecommendedStat,
            mountedScope,
            recommendedTotalStats,
            stats,
            themeTick,
            useRecAvgScale,
        ]
    );

    const showCustomTooltip = (key: DisplayStatKey, el: Element) => {
        const container = containerRef.current;
        if (!container) {
            setHoveredStatKey(key);
            return;
        }

        const containerRect = container.getBoundingClientRect();
        const targetRect = el.getBoundingClientRect();

        const centerX = targetRect.left - containerRect.left + targetRect.width / 2;
        const minHorizontalInset = 82;
        const clampedLeft =
            containerRect.width <= minHorizontalInset * 2
                ? containerRect.width / 2
                : Math.max(
                      minHorizontalInset,
                      Math.min(containerRect.width - minHorizontalInset, centerX)
                  );

        const spaceAbove = targetRect.top - containerRect.top;
        const placement: 'above' | 'below' = spaceAbove >= 56 ? 'above' : 'below';
        const top =
            placement === 'above'
                ? targetRect.top - containerRect.top - 6
                : targetRect.bottom - containerRect.top + 6;

        setHoveredStatKey(key);
        setTooltipPos({ left: clampedLeft, top, placement });
    };

    const hideCustomTooltip = () => {
        setHoveredStatKey(null);
        setTooltipPos(null);
    };

    const hoveredAxis = useMemo(() => {
        if (!hoveredStatKey) return null;
        const fromActive = axesGeometry.find((a) => a.key === hoveredStatKey);
        if (fromActive) return fromActive;

        const currentVal = stats[hoveredStatKey] ?? 0;
        const recVal = recommendedTotalStats?.[hoveredStatKey];
        return {
            key: hoveredStatKey,
            abbr: STAT_ABBREVIATIONS[hoveredStatKey],
            fullLabel: STAT_LABELS[hoveredStatKey],
            currentVal,
            recVal,
            hasRec: recVal !== undefined && recVal > 0,
            gradient: getGradientVisual(currentVal, recVal, getStatusRgbSet(mountedScope)),
        };
    }, [axesGeometry, hoveredStatKey, mountedScope, recommendedTotalStats, stats, themeTick]);

    return (
        <div
            ref={containerRef}
            className={styles.root}
            style={{
                position: 'relative',
                height: '100%',
                minHeight: 0,
                padding: '10px',
                boxSizing: 'border-box',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
                backgroundColor: 'var(--fleet-stat-matrix-radar-panel-bg)',
                color: 'var(--fleet-stat-matrix-radar-text-primary)',
            }}
        >
            {/* Top Row: Matrix Tabs + Scale Toggle + Grouped Legend */}
            <div
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '8px',
                }}
            >
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                    {STAT_MATRIX_TABS.map((tab) => {
                        const isSelected = tab.id === activeTab.id;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setStatUI(tab.id)}
                                style={{
                                    padding: '5px 10px',
                                    borderRadius: '4px',
                                    border: `1px solid ${
                                        isSelected
                                            ? 'var(--fleet-stat-matrix-radar-tab-active-border)'
                                            : 'var(--fleet-stat-matrix-radar-tab-border)'
                                    }`,
                                    backgroundColor: isSelected
                                        ? 'var(--fleet-stat-matrix-radar-tab-active-bg)'
                                        : 'var(--fleet-stat-matrix-radar-tab-bg)',
                                    color: isSelected
                                        ? 'var(--fleet-stat-matrix-radar-tab-active-text)'
                                        : 'var(--fleet-stat-matrix-radar-text-primary)',
                                    fontSize: '12px',
                                    fontWeight: isSelected ? 700 : 500,
                                    cursor: 'pointer',
                                }}
                            >
                                {tab.label}
                            </button>
                        );
                    })}

                    <button
                        type="button"
                        onClick={() => setScaleMode((prev) => (prev === 'par' ? 'recAvg' : 'par'))}
                        style={{
                            padding: '5px 10px',
                            borderRadius: '4px',
                            border: `1px solid ${
                                useRecAvgScale
                                    ? 'var(--fleet-stat-matrix-radar-tab-active-border)'
                                    : 'var(--fleet-stat-matrix-radar-tab-border)'
                            }`,
                            backgroundColor: useRecAvgScale
                                ? 'var(--fleet-stat-matrix-radar-tab-active-bg)'
                                : 'var(--fleet-stat-matrix-radar-tab-bg)',
                            color: useRecAvgScale
                                ? 'var(--fleet-stat-matrix-radar-tab-active-text)'
                                : 'var(--fleet-stat-matrix-radar-text-primary)',
                            fontSize: '12px',
                            fontWeight: 700,
                            cursor: 'pointer',
                        }}
                    >
                        Scale: {scaleMode === 'par' ? 'Par Ring' : 'Rec Avg'}
                    </button>
                </div>

                {/* Grouped Legend */}
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        padding: '4px 8px',
                        borderRadius: '4px',
                        backgroundColor: 'var(--fleet-stat-matrix-radar-card-bg)',
                        border: '1px solid var(--fleet-stat-matrix-radar-card-border)',
                        fontSize: '12px',
                        fontWeight: 600,
                    }}
                >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                        <span
                            style={{
                                width: '10px',
                                height: '10px',
                                borderRadius: '2px',
                                backgroundColor: 'var(--fleet-stat-matrix-radar-current-stroke)',
                                display: 'inline-block',
                            }}
                        />
                        Current
                    </span>
                    {hasAnyRecommended && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                            <span
                                style={{
                                    width: '12px',
                                    height: '0px',
                                    borderTop: '2px dashed var(--fleet-stat-matrix-radar-rec-stroke)',
                                    display: 'inline-block',
                                }}
                            />
                            Recommended
                        </span>
                    )}
                </div>
            </div>

            {/* Radar Chart with Blocky Stat Cards Placed at Axis Tips */}
            <div
                style={{
                    flex: 1,
                    minHeight: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                }}
            >
                <svg
                    viewBox={`0 0 ${RADAR_VIEW_SIZE} ${RADAR_VIEW_SIZE}`}
                    style={{
                        width: '100%',
                        height: '100%',
                        maxWidth: '500px',
                        maxHeight: '500px',
                        overflow: 'visible',
                    }}
                    role="img"
                    aria-label={`${activeTab.label} radar matrix`}
                >
                    {/* Concentric polygon grid rings (outermost ring always solid and prominent) */}
                    {Array.from({ length: RADAR_RING_COUNT }, (_, idx) => {
                        const ringNumber = idx + 1;
                        const ringRatio = ringNumber / RADAR_RING_COUNT;
                        const isOuterRing = ringNumber === RADAR_RING_COUNT;
                        const isParRing = useRecAvgScale
                            ? ringNumber === 2
                            : hasAnyRecommended && Math.abs(ringRatio - PAR_RING_RATIO) < 0.01;
                        const ringRadius = RADAR_MAX_RADIUS * ringRatio;
                        const ringPoints = pointsToSvgString(
                            axesGeometry.map((axis) =>
                                polarToCartesian(RADAR_CX, RADAR_CY, ringRadius, axis.angleRad)
                            )
                        );

                        return (
                            <polygon
                                key={ringNumber}
                                points={ringPoints}
                                fill="none"
                                stroke={
                                    isOuterRing
                                        ? 'var(--fleet-stat-matrix-radar-ring-outer-stroke)'
                                        : isParRing
                                          ? 'var(--fleet-stat-matrix-radar-ring-par-stroke)'
                                          : 'var(--fleet-stat-matrix-radar-ring-inner-stroke)'
                                }
                                strokeWidth={isOuterRing ? '2' : isParRing ? '1.25' : '1'}
                                strokeDasharray={isParRing ? '3 3' : undefined}
                            />
                        );
                    })}

                    {/* Spokes */}
                    {axesGeometry.map((axis) => {
                        const isHovered = hoveredStatKey === axis.key;
                        return (
                            <line
                                key={`${axis.key}-spoke`}
                                x1={RADAR_CX}
                                y1={RADAR_CY}
                                x2={axis.axisEnd.x}
                                y2={axis.axisEnd.y}
                                stroke={
                                    isHovered
                                        ? 'var(--fleet-stat-matrix-radar-current-stroke)'
                                        : 'var(--fleet-stat-matrix-radar-spoke-stroke)'
                                }
                                strokeWidth={isHovered ? '1.75' : '1'}
                            />
                        );
                    })}

                    {/* Recommended polygon */}
                    {recommendedPolygonPoints && (
                        <polygon
                            points={recommendedPolygonPoints}
                            fill="var(--fleet-stat-matrix-radar-rec-fill)"
                            stroke="var(--fleet-stat-matrix-radar-rec-stroke)"
                            strokeWidth="1.75"
                            strokeDasharray="5 3"
                        />
                    )}

                    {/* Current stats polygon */}
                    <polygon
                        points={currentPolygonPoints}
                        fill="var(--fleet-stat-matrix-radar-current-fill)"
                        stroke="var(--fleet-stat-matrix-radar-current-stroke)"
                        strokeWidth="2"
                    />

                    {/* Current stat vertex markers */}
                    {axesGeometry.map((axis) => (
                        <circle
                            key={`${axis.key}-pt`}
                            cx={axis.currentPoint.x}
                            cy={axis.currentPoint.y}
                            r="3.5"
                            fill="var(--fleet-stat-matrix-radar-current-stroke)"
                            stroke="var(--fleet-stat-matrix-radar-card-bg)"
                            strokeWidth="1.5"
                        />
                    ))}

                    {/* Blocky Stat Cards Positioned at Each Axis Tip */}
                    {axesGeometry.map((axis) => {
                        const cardWidth = axis.hasRec ? 98 : 76;
                        const cardHeight = 42;
                        const isHovered = hoveredStatKey === axis.key;
                        const borderColor = axis.gradient.hasGradient
                            ? axis.gradient.color
                            : 'var(--fleet-stat-matrix-radar-card-border)';

                        return (
                            <foreignObject
                                key={`${axis.key}-tip-card`}
                                x={axis.cardPos.x - cardWidth / 2}
                                y={axis.cardPos.y - cardHeight / 2}
                                width={cardWidth}
                                height={cardHeight}
                                style={{ overflow: 'visible' }}
                            >
                                <div
                                    onMouseEnter={(e) => showCustomTooltip(axis.key, e.currentTarget)}
                                    onMouseLeave={hideCustomTooltip}
                                    style={{
                                        width: '100%',
                                        height: '100%',
                                        padding: '4px 6px',
                                        boxSizing: 'border-box',
                                        borderRadius: '4px',
                                        backgroundColor: 'var(--fleet-stat-matrix-radar-card-bg)',
                                        border: `1px solid ${
                                            isHovered
                                                ? 'var(--fleet-stat-matrix-radar-tab-active-border)'
                                                : borderColor
                                        }`,
                                        boxShadow: isHovered
                                            ? `${
                                                  axis.gradient.hasGradient
                                                      ? `${axis.gradient.boxShadow}, `
                                                      : ''
                                              }0 0 0 1px var(--fleet-stat-matrix-radar-tab-active-border)`
                                            : axis.gradient.boxShadow,
                                        transition: 'border-color 120ms ease, box-shadow 120ms ease',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        textAlign: 'center',
                                        gap: '3px',
                                        cursor: 'pointer',
                                    }}
                                >
                                    <span
                                        style={{
                                            fontSize: '10px',
                                            fontWeight: 700,
                                            letterSpacing: '0.04em',
                                            lineHeight: '10px',
                                            color: isHovered
                                                ? 'var(--fleet-stat-matrix-radar-tab-active-text)'
                                                : 'var(--fleet-stat-matrix-radar-text-muted)',
                                        }}
                                    >
                                        {axis.abbr}
                                    </span>
                                    <div
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '4px',
                                            fontSize: '12px',
                                            lineHeight: '12px',
                                        }}
                                    >
                                        <span
                                            style={{
                                                fontSize: '12px',
                                                fontWeight: 800,
                                                lineHeight: '12px',
                                                verticalAlign: 'middle',
                                                color: axis.gradient.color,
                                            }}
                                        >
                                            {axis.currentVal}
                                        </span>
                                        {axis.hasRec && (
                                            <span
                                                style={{
                                                    fontSize: '12px',
                                                    fontWeight: 700,
                                                    lineHeight: '12px',
                                                    verticalAlign: 'middle',
                                                    color: 'var(--fleet-stat-matrix-radar-text-primary)',
                                                    padding: '1px 3px',
                                                    borderRadius: '3px',
                                                    border: '1px solid var(--fleet-stat-matrix-radar-rec-stroke)',
                                                    backgroundColor: 'var(--fleet-stat-matrix-radar-rec-fill)',
                                                }}
                                            >
                                                {axis.recVal}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </foreignObject>
                        );
                    })}
                </svg>
            </div>

            {/* Custom Styled Hover Tooltip */}
            {hoveredAxis && tooltipPos && (
                <div
                    style={{
                        position: 'absolute',
                        left: `${tooltipPos.left}px`,
                        top: `${tooltipPos.top}px`,
                        transform:
                            tooltipPos.placement === 'above'
                                ? 'translate(-50%, -100%)'
                                : 'translate(-50%, 0)',
                        zIndex: 20,
                        pointerEvents: 'none',
                        padding: '7px 10px',
                        borderRadius: '4px',
                        backgroundColor: 'var(--fleet-stat-matrix-radar-card-bg)',
                        border: '1px solid var(--fleet-stat-matrix-radar-tab-active-border)',
                        boxShadow:
                            '0 0 0 1px var(--fleet-stat-matrix-radar-tab-active-border), 0 6px 14px rgba(0, 0, 0, 0.28)',
                        color: 'var(--fleet-stat-matrix-radar-text-primary)',
                        whiteSpace: 'nowrap',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '2px',
                    }}
                >
                    <span
                        style={{
                            fontSize: '10px',
                            fontWeight: 800,
                            letterSpacing: '0.05em',
                            textTransform: 'uppercase',
                            color: 'var(--fleet-stat-matrix-radar-tab-active-text)',
                        }}
                    >
                        {hoveredAxis.fullLabel} ({hoveredAxis.abbr})
                    </span>
                    <span
                        style={{
                            fontSize: '12px',
                            fontWeight: 700,
                            color: 'var(--fleet-stat-matrix-radar-text-primary)',
                        }}
                    >
                        {hoveredAxis.hasRec
                            ? `${hoveredAxis.currentVal} / ${hoveredAxis.recVal} Recommended`
                            : `Current: ${hoveredAxis.currentVal}`}
                    </span>
                </div>
            )}
        </div>
    );
};

//Color Gradient
 <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontFamily: 'monospace', fontSize: '12px' }}>
    {[
        { ratio: '0.50', dark: 'rgb(248, 113, 113)', light: 'rgb(220, 38, 38)', beige: 'rgb(185, 28, 28)' },
        { ratio: '0.51', dark: 'rgb(248, 117, 109)', light: 'rgb(219, 42, 37)', beige: 'rgb(185, 30, 27)' },
        { ratio: '0.52', dark: 'rgb(248, 120, 106)', light: 'rgb(219, 46, 35)', beige: 'rgb(185, 32, 26)' },
        { ratio: '0.53', dark: 'rgb(248, 124, 102)', light: 'rgb(218, 50, 34)', beige: 'rgb(184, 35, 26)' },
        { ratio: '0.54', dark: 'rgb(248, 128, 98)', light: 'rgb(217, 54, 33)', beige: 'rgb(184, 37, 25)' },
        { ratio: '0.55', dark: 'rgb(248, 131, 94)', light: 'rgb(216, 58, 31)', beige: 'rgb(184, 39, 24)' },
        { ratio: '0.56', dark: 'rgb(248, 135, 91)', light: 'rgb(216, 62, 30)', beige: 'rgb(184, 41, 23)' },
        { ratio: '0.57', dark: 'rgb(249, 139, 87)', light: 'rgb(215, 66, 29)', beige: 'rgb(184, 43, 23)' },
        { ratio: '0.58', dark: 'rgb(249, 142, 83)', light: 'rgb(214, 70, 27)', beige: 'rgb(183, 46, 22)' },
        { ratio: '0.59', dark: 'rgb(249, 146, 80)', light: 'rgb(214, 74, 26)', beige: 'rgb(183, 48, 21)' },
        { ratio: '0.60', dark: 'rgb(249, 150, 76)', light: 'rgb(213, 78, 24)', beige: 'rgb(183, 50, 20)' },
        { ratio: '0.61', dark: 'rgb(249, 153, 72)', light: 'rgb(212, 82, 23)', beige: 'rgb(183, 52, 20)' },
        { ratio: '0.62', dark: 'rgb(249, 157, 68)', light: 'rgb(211, 86, 22)', beige: 'rgb(183, 54, 19)' },
        { ratio: '0.63', dark: 'rgb(249, 160, 65)', light: 'rgb(211, 90, 20)', beige: 'rgb(182, 57, 18)' },
        { ratio: '0.64', dark: 'rgb(249, 164, 61)', light: 'rgb(210, 94, 19)', beige: 'rgb(182, 59, 17)' },
        { ratio: '0.65', dark: 'rgb(249, 168, 57)', light: 'rgb(209, 98, 18)', beige: 'rgb(182, 61, 17)' },
        { ratio: '0.66', dark: 'rgb(249, 171, 54)', light: 'rgb(208, 102, 16)', beige: 'rgb(182, 63, 16)' },
        { ratio: '0.67', dark: 'rgb(249, 175, 50)', light: 'rgb(208, 106, 15)', beige: 'rgb(182, 65, 15)' },
        { ratio: '0.68', dark: 'rgb(249, 179, 46)', light: 'rgb(207, 110, 14)', beige: 'rgb(181, 68, 14)' },
        { ratio: '0.69', dark: 'rgb(250, 182, 42)', light: 'rgb(206, 114, 12)', beige: 'rgb(181, 70, 14)' },
        { ratio: '0.70', dark: 'rgb(250, 186, 39)', light: 'rgb(206, 118, 11)', beige: 'rgb(181, 72, 13)' },
        { ratio: '0.71', dark: 'rgb(250, 190, 35)', light: 'rgb(205, 122, 9)', beige: 'rgb(181, 74, 12)' },
        { ratio: '0.72', dark: 'rgb(250, 193, 31)', light: 'rgb(204, 126, 8)', beige: 'rgb(181, 76, 11)' },
        { ratio: '0.73', dark: 'rgb(250, 197, 28)', light: 'rgb(203, 130, 7)', beige: 'rgb(180, 79, 11)' },
        { ratio: '0.74', dark: 'rgb(250, 201, 24)', light: 'rgb(203, 134, 5)', beige: 'rgb(180, 81, 10)' },
        { ratio: '0.75', dark: 'rgb(250, 204, 21)', light: 'rgb(202, 138, 4)', beige: 'rgb(180, 83, 9)' },
    ].map((row) => (
        <div
            key={row.ratio}
            style={{
                display: 'grid',
                gridTemplateColumns: '48px 1fr 1fr 1fr',
                gap: '6px',
                alignItems: 'center',
            }}
        >
            <span style={{ fontWeight: 700 }}>{row.ratio}</span>
            <span style={{ padding: '4px 8px', backgroundColor: row.dark, color: '#000' }}>
                dark: {row.dark}
            </span>
            <span style={{ padding: '4px 8px', backgroundColor: row.light, color: '#fff' }}>
                light: {row.light}
            </span>
            <span style={{ padding: '4px 8px', backgroundColor: row.beige, color: '#fff' }}>
                beige: {row.beige}
            </span>
        </div>
    ))}
</div>