import { useEffect, useMemo, useState } from "react";
import { HorizontalFleetSelectorWheel } from "./shared_components/HorizontalFleetSelectorWheel";
import { ShipImageContainer } from "./shared_components/ShipImageContainer";
import { usePlayerFleetSlots } from "../hooks/usePlayerFleetSlots";
import { usePlayerFleets } from "../hooks/usePlayerFleets";
import { usePlayerRosterMap } from "../hooks/usePlayerRosterMap";
import { useNormalizedFleetSlots } from "../hooks/useNormalizedFleetSlots";
import { StarRating } from "./shared_components/StarRatingComponent";
import { calculateEffectiveShipStats, hpThresholds, STAT_ABBREVIATIONS, STAT_LABELS, type DisplayStatKey, type FleetConfig } from "@deephorizon/shared";

interface FleetSelectorOverlayProps {
    apiUrl: string;
    onFleetSelect?: () => void;
    onVisibilityChange?: (open: boolean) => void;
    overrideText?: string;
    recommendedTotalStats?: any
}
const MOCK_FLEET_STATS: Partial<Record<DisplayStatKey, number>> = {
    hp: 340,
    armor: 110,
    evasion: 160,
    luck: 68,
    firepower: 185,
    torpedo: 210,
    aa: 120,
    asw: 95,
    los: 75,
    aircraftCount: 48,
    fighterPower: 165,
    aircraftTorpedo: 90,
    aircraftBomb: 60,
    aircraftInterception: 55,
};

const MOCK_RECOMMENDED_TOTAL_STATS: Partial<Record<DisplayStatKey, number>> = {
    hp: 0,
    armor: 170,
    evasion: 140,
    luck: 80,
    firepower: 220,
    torpedo: 190,
    aa: 150,
    asw: 110,
    los: 85,
    aircraftCount: 60,
    fighterPower: 200,
    aircraftTorpedo: 110,
    aircraftBomb: 80,
    aircraftInterception: 70,
};

const SLOT_COUNT = 6

export const FleetSelectorOverlay: React.FC<FleetSelectorOverlayProps> = ({ apiUrl, onVisibilityChange, overrideText}) => {
    useEffect(() => {
        onVisibilityChange?.(true);
        return () => {
            onVisibilityChange?.(false);
        };
    }, [onVisibilityChange]);

    const { data: unlockedFleetCount = 1 } = usePlayerFleetSlots({ apiUrl });

    const [currentFleetIndex, setCurrentFleetIndex] = useState<number>(0);

    const [statUI, setStatUI]= useState<boolean>(false);

    // Fetch Fleets and Player Roster Data via TanStack Query hook
    const {
        data: fleetsData,
        isFetching: isFleetsFetching,
    } = usePlayerFleets({ apiUrl });

    // --- Derived State ---
    const fleets = useMemo(
        () => (Array.isArray(fleetsData?.fleets) ? fleetsData.fleets : []),
        [fleetsData?.fleets]
    );
    const playerRoster = useMemo(
        () => (Array.isArray(fleetsData?.roster) ? fleetsData.roster : []),
        [fleetsData?.roster]
    );

    const safeFleetIndex = Math.min(currentFleetIndex, Math.max(0, fleets.length - 1));
    const activeFleet = fleets[safeFleetIndex];

    // Auto-selects the first ship when switching fleets
    const handleSelectFleet = (fleetNum: number) => {
        const newFleetIndex = fleetNum - 1;
        // If fleetNum exceeds unlocked fleets, trigger alternate list view stub UI
        if (fleetNum > unlockedFleetCount) {
            return;
        }

        setCurrentFleetIndex(newFleetIndex);
    };

    const rosterMap = usePlayerRosterMap(playerRoster);
    const normalizedSlots = useNormalizedFleetSlots(activeFleet, rosterMap);

    // Compute effective stats for all 6 slots in one memoized pass instead of calling a hook inside the loop
    const slotStatsList = useMemo(() => {
        return Array.from({ length: SLOT_COUNT }, (_, index) => {
            const shipData = normalizedSlots[index];
            return shipData ? calculateEffectiveShipStats(shipData) : null;
        });
    }, [normalizedSlots]);

    const isFleetAvailable = (
        fleet: FleetConfig | undefined,
        slots: Array<any>,
        rosterLookup: Map<number, any> | Array<any>,
        statsBySlotIndex: Array<ReturnType<typeof calculateEffectiveShipStats> | null> = []
    ): boolean => {
        if (!fleet) {
            return false;
        }

        // If an explicit fleet status is present, block non-ready states (e.g., on sortie/expedition/locked)
        if (
            typeof fleet.status === 'string' &&
            !['available', 'ready', 'idle', 'active'].includes(fleet.status.toLowerCase())
        ) {
            return false;
        }

        const occupiedEntries = slots
            .map((ship, index) => ({ ship, index }))
            .filter(({ ship }) => ship != null);

        if (occupiedEntries.length === 0) {
            return false;
        }

        const rosterByShipId = rosterLookup instanceof Map
            ? rosterLookup
            : (() => {
                  const map = new Map<number, any>();
                  for (const entry of rosterLookup ?? []) {
                      const shipId = entry?.playerShipId ?? entry?.id;
                      if (shipId != null) {
                          map.set(shipId, entry);
                      }
                  }
                  return map;
              })();

        const hasRepairingShip = occupiedEntries.some(({ ship }) => {
            if (Boolean(ship?.isRepairing)) {
                return true;
            }
            const shipId = ship?.playerShipId ?? ship?.id;
            const rosterEntry = shipId != null ? rosterByShipId.get(shipId) : undefined;
            return Boolean(rosterEntry?.isRepairing);
        });

        if (hasRepairingShip) {
            return false;
        }

        // Flagship is the first occupied ship in the fleet
        const flagshipEntry = occupiedEntries[0];
        const flagshipStats = statsBySlotIndex[flagshipEntry.index]?.effectiveStats;
        const flagshipMaxHp =
            flagshipStats?.effectiveMaxHp ?? flagshipEntry.ship?.maxHp ?? 0;
        const flagshipCurrentHp =
            flagshipStats?.currentHp ?? flagshipEntry.ship?.currentHp ?? 0;

        if (flagshipMaxHp <= 0 || flagshipCurrentHp <= 0) {
            return false;
        }

        const flagshipHpPercent = (flagshipCurrentHp / flagshipMaxHp) * 100;
        if (flagshipHpPercent <= hpThresholds.critical) {
            return false;
        }

        return true;
    };

    const canStartExercise = useMemo(
        () => !isFleetsFetching && isFleetAvailable(activeFleet, normalizedSlots, rosterMap, slotStatsList),
        [isFleetsFetching, activeFleet, normalizedSlots, rosterMap, slotStatsList]
    );

    return (
        <div
            style={{
                width: '100%',
                height: '100%',
                backgroundColor: 'var(--bg-main, #1e293b)',
                border: '1px solid var(--border-color, #334155)',
                borderRadius: '8px',
                padding: '16px',
                boxSizing: 'border-box',
                display: 'grid',
                gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
                gap: '20px',
                overflow: 'hidden',
            }}
        >
            {/* Left Half: Fleet Selector + All 6 Ship Slot Cards (No Scroll) */}
            <div
                style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                    height: '100%',
                    minHeight: 0,
                    overflow: 'hidden',
                }}
            >
                <div style={{ flexShrink: 0 }}>
                    <HorizontalFleetSelectorWheel
                        selectedFleet={currentFleetIndex + 1}
                        unlockedCount={unlockedFleetCount}
                        onSelectFleet={handleSelectFleet}
                    />
                </div>

                <div
                    style={{
                        flex: 1,
                        minHeight: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px',
                        overflow: 'hidden',
                    }}
                >
                    {isFleetsFetching ? (
                        <div
                            style={{
                                flex: 1,
                                minHeight: 0,
                                width: '100%',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                borderRadius: '10px',
                                border: '1px dashed var(--border-color, #334155)',
                                backgroundColor: 'rgba(15, 23, 42, 0.35)',
                                color: 'var(--color-text, #cbd5e1)',
                                fontSize: '0.95rem',
                                fontWeight: 500,
                                boxSizing: 'border-box',
                            }}
                        >
                            Loading fleet data...
                        </div>
                    ) : (
                        Array.from({ length: SLOT_COUNT }, (_, index) => {
                            const shipData = normalizedSlots[index];
                            const isOccupied = shipData != null;
                            const effectiveStats = slotStatsList[index]?.effectiveStats ?? {};

                            return (
                                <div
                                    key={shipData?.playerShipId ?? `empty-slot-${index}`}
                                    style={{
                                        flex: 1,
                                        minHeight: 0,
                                        width: '100%',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        borderRadius: '10px',
                                        overflow: 'hidden',
                                        boxSizing: 'border-box',
                                        cursor: isOccupied ? 'pointer' : 'default',
                                        border: '2px solid var(--border-color, #334155)',
                                        backgroundColor: isOccupied
                                            ? 'var(--bg-main, #0f172a)'
                                            : 'rgba(203, 213, 225, 0.08)',
                                        transition: 'all 0.15s ease-in-out',
                                    }}
                                >
                                    {isOccupied ? (
                                        <div
                                            style={{
                                                position: 'relative',
                                                width: '100%',
                                                height: '100%',
                                            }}
                                        >
                                            <ShipImageContainer
                                                imageUrl={shipData.imageUrl}
                                                alt={shipData.name ?? 'Ship'}
                                                fallbackText={shipData.name ?? 'Occupied Ship'}
                                                fallbackStyle={{
                                                    backgroundSize: '16px 16px',
                                                }}
                                                fallbackTextStyle={{
                                                    fontSize: '0.875rem',
                                                    textTransform: 'none',
                                                }}
                                                style={{ width: '100%', height: '100%' }}
                                                morale={shipData.currentMorale}
                                                currentHp={effectiveStats.currentHp ?? shipData.currentHp ?? 0}
                                                maxHp={effectiveStats.effectiveMaxHp ?? shipData.maxHp ?? 0}
                                            />

                                            {shipData.level != null && (
                                                <span
                                                    style={{
                                                        position: 'absolute',
                                                        top: '6px',
                                                        left: '8px',
                                                        padding: '2px 7px',
                                                        borderRadius: '6px',
                                                        backgroundColor: 'rgba(15, 23, 42, 0.82)',
                                                        border: '1px solid rgba(255, 255, 255, 0.18)',
                                                        color: '#f8fafc',
                                                        fontSize: '12px',
                                                        fontWeight: 'bold',
                                                        lineHeight: 1.2,
                                                        pointerEvents: 'none',
                                                        zIndex: 2,
                                                    }}
                                                >
                                                    Lv. {shipData.level}
                                                </span>
                                            )}
                                            {shipData.limitBreakCount != null && (
                                                <div
                                                    style={{
                                                        position: 'absolute',
                                                        top: '6px',
                                                        right: '8px',
                                                        padding: '2px 6px',
                                                        borderRadius: '6px',
                                                        backgroundColor: 'rgba(15, 23, 42, 0.82)',
                                                        border: '1px solid rgba(255, 255, 255, 0.18)',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        pointerEvents: 'none',
                                                        zIndex: 2,
                                                    }}
                                                >
                                                    <StarRating rating={shipData.limitBreakCount} size={14} />
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <div
                                            style={{
                                                color: 'var(--color-text, #94a3b8)',
                                                fontSize: '0.85rem',
                                                fontStyle: 'italic',
                                                border: '1px dashed rgba(255, 255, 255, 0.2)',
                                                width: '100%',
                                                height: '100%',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                borderRadius: '6px',
                                            }}
                                        />
                                    )}
                                </div>
                            );
                        })
                    )}

                    <button
                        type="button"
                        disabled={!canStartExercise}
                        style={{
                            width: '30%',
                            height: '10%',
                            minHeight: '36px',
                            flexShrink: 0,
                            borderRadius: '10px',
                            marginLeft: 'auto',
                            marginRight: 'auto',
                            cursor: canStartExercise ? 'pointer' : 'not-allowed',
                            opacity: canStartExercise ? 1 : 0.5,
                        }}
                    >
                        {overrideText ?? "Start Exercise"}
                    </button>
                </div>
            </div>

            {/* Right Half: Reserved / Empty for Future Content */}
            {/* AKA, A STAT MATRIX */}
            <div
                style={{
                    border: '1px dashed var(--border-color, #334155)',
                    borderRadius: '8px',
                    backgroundColor: 'rgba(15, 23, 42, 0.25)',
                    boxSizing: 'border-box',
                    minHeight: 0,
                }}>
                    <FleetRadarMatrix
        stats={MOCK_FLEET_STATS}
        recommendedTotalStats={MOCK_RECOMMENDED_TOTAL_STATS}
    />

            </div>
        </div>
    );
};

const DEFAULT_STAT_MAX: Partial<Record<DisplayStatKey, number>> = {
    hp: 500,
    armor: 250,
    evasion: 250,
    luck: 100,
    firepower: 250,
    torpedo: 250,
    aa: 250,
    asw: 200,
    los: 150,
    accuracy: 150,
    aircraftCount: 100,
    fighterPower: 300,
    aircraftTorpedo: 200,
    aircraftBomb: 200,
    aircraftInterception: 200,
};
type StatMatrixId = 'survivability' | 'combat' | 'aviation';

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

type StatsMap = Partial<Record<DisplayStatKey, number>>;

interface FleetRadarMatrixProps {
    stats?: StatsMap;
    recommendedTotalStats?: StatsMap;
    theme?: RadarTheme;
}

interface ThemePalette {
    panelBg: string;
    panelBorder: string;
    textPrimary: string;
    textMuted: string;
    tabBg: string;
    tabBorder: string;
    tabActiveBg: string;
    tabActiveBorder: string;
    tabActiveText: string;
    innerRingStroke: string;
    outerRingStroke: string;
    parRingStroke: string;
    spokeStroke: string;
    ringTickBg: string;
    ringTickText: string;
    cardBg: string;
    cardBorder: string;
    currentFill: string;
    currentStroke: string;
    recFill: string;
    recStroke: string;
    metColor: string;
    belowColor: string;
}
type RadarTheme = 'dark' | 'light' | 'beige';

const RADAR_THEMES: Record<RadarTheme, ThemePalette> = {
    dark: {
        panelBg: 'rgba(15, 23, 42, 0.55)',
        panelBorder: 'var(--border-color, #334155)',
        textPrimary: '#f1f5f9',
        textMuted: '#94a3b8',
        tabBg: 'rgba(30, 41, 59, 0.75)',
        tabBorder: '#475569',
        tabActiveBg: 'rgba(56, 189, 248, 0.22)',
        tabActiveBorder: '#38bdf8',
        tabActiveText: '#7dd3fc',
        innerRingStroke: 'rgba(148, 163, 184, 0.28)',
        outerRingStroke: '#94a3b8',
        parRingStroke: 'rgba(251, 191, 36, 0.55)',
        spokeStroke: 'rgba(148, 163, 184, 0.35)',
        ringTickBg: 'rgba(15, 23, 42, 0.85)',
        ringTickText: '#cbd5e1',
        cardBg: 'rgba(15, 23, 42, 0.85)',
        cardBorder: '#334155',
        currentFill: 'rgba(56, 189, 248, 0.28)',
        currentStroke: '#38bdf8',
        recFill: 'rgba(251, 191, 36, 0.14)',
        recStroke: '#f59e0b',
        metColor: '#4ade80',
        belowColor: '#38bdf8',
    },
    light: {
        panelBg: 'rgba(248, 250, 252, 0.9)',
        panelBorder: 'var(--border-color, #cbd5e1)',
        textPrimary: '#0f172a',
        textMuted: '#475569',
        tabBg: '#ffffff',
        tabBorder: '#cbd5e1',
        tabActiveBg: '#e0f2fe',
        tabActiveBorder: '#0284c7',
        tabActiveText: '#0369a1',
        innerRingStroke: 'rgba(71, 85, 105, 0.25)',
        outerRingStroke: '#334155',
        parRingStroke: 'rgba(217, 119, 6, 0.55)',
        spokeStroke: 'rgba(71, 85, 105, 0.35)',
        ringTickBg: 'rgba(255, 255, 255, 0.9)',
        ringTickText: '#1e293b',
        cardBg: '#ffffff',
        cardBorder: '#cbd5e1',
        currentFill: 'rgba(2, 132, 199, 0.22)',
        currentStroke: '#0284c7',
        recFill: 'rgba(217, 119, 6, 0.14)',
        recStroke: '#d97706',
        metColor: '#15803d',
        belowColor: '#0284c7',
    },
    beige: {
        panelBg: 'rgba(245, 239, 224, 0.92)',
        panelBorder: 'var(--border-color, #c8b99a)',
        textPrimary: '#292218',
        textMuted: '#6b5d4b',
        tabBg: '#fbf7ee',
        tabBorder: '#c8b99a',
        tabActiveBg: '#e8dcc2',
        tabActiveBorder: '#8c5a2b',
        tabActiveText: '#5c3816',
        innerRingStroke: 'rgba(107, 93, 75, 0.26)',
        outerRingStroke: '#4a3b28',
        parRingStroke: 'rgba(37, 99, 235, 0.5)',
        spokeStroke: 'rgba(107, 93, 75, 0.36)',
        ringTickBg: 'rgba(251, 247, 238, 0.92)',
        ringTickText: '#3d3020',
        cardBg: '#fbf7ee',
        cardBorder: '#c8b99a',
        currentFill: 'rgba(140, 90, 43, 0.24)',
        currentStroke: '#8c5a2b',
        recFill: 'rgba(37, 99, 235, 0.14)',
        recStroke: '#2563eb',
        metColor: '#166534',
        belowColor: '#8c5a2b',
    },
};

const PAR_RING_RATIO = 0.55; // Recommended benchmark sits at 75% radius; outer ring (100%) allows 1/0.75x over-target room
const CURVE_EXPONENT = 0.65; // Power curve lifts mid-range values without flattening high-stat spikes

const resolveDomTheme = (): RadarTheme => {
    if (typeof document === 'undefined') return 'dark';
    const themedEl = document.querySelector('[data-theme]');
    const attr = themedEl?.getAttribute('data-theme');
    if (attr === 'light' || attr === 'beige' || attr === 'dark') {
        return attr;
    }
    return 'dark';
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

// Maps a raw value onto a [0, 1] radial ratio:
// - When a positive recommended benchmark exists, recVal maps to PAR_RING_RATIO (0.75) linearly,
//   and then CURVE_EXPONENT shapes the ratio cleanly.
// - When recVal is missing or <= 0, falls back to the step-quantized ceiling for that stat.
const computeAxisRadialRatio = (value: number, recVal: number | undefined): number => {
    const safeVal = Math.max(0, value);
    if (recVal !== undefined && recVal > 0) {
        const impliedCeiling = recVal / PAR_RING_RATIO;
        const linearRatio = Math.max(0, Math.min(1, safeVal / impliedCeiling));
        return Math.pow(linearRatio, CURVE_EXPONENT);
    }

    const { ceiling } = computeStepAndRings(safeVal);
    const linearRatio = Math.max(0, Math.min(1, safeVal / ceiling));
    return Math.pow(linearRatio, CURVE_EXPONENT);
};

const polarToCartesian = (cx: number, cy: number, radius: number, angleRad: number) => ({
    x: cx + radius * Math.cos(angleRad),
    y: cy + radius * Math.sin(angleRad),
});

const pointsToSvgString = (pts: ReadonlyArray<{ x: number; y: number }>) =>
    pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

export const FleetRadarMatrix: React.FC<FleetRadarMatrixProps> = ({
    stats = {},
    recommendedTotalStats,
    theme,
}) => {
    const [statUI, setStatUI] = useState<string>('survivability');
    const [detectedTheme, setDetectedTheme] = useState<RadarTheme>(() => theme ?? resolveDomTheme());

    useEffect(() => {
        if (theme) {
            setDetectedTheme(theme);
            return;
        }
        setDetectedTheme(resolveDomTheme());

        if (typeof MutationObserver === 'undefined' || typeof document === 'undefined') return;
        const target = document.querySelector('[data-theme]') ?? document.documentElement;
        const observer = new MutationObserver(() => {
            setDetectedTheme(resolveDomTheme());
        });
        observer.observe(target, { attributes: true, attributeFilter: ['data-theme'] });
        return () => observer.disconnect();
    }, [theme]);

    const palette = RADAR_THEMES[theme ?? detectedTheme];

    const activeTab = useMemo(
        () => STAT_MATRIX_TABS.find((tab) => tab.id === statUI) ?? STAT_MATRIX_TABS[0],
        [statUI]
    );

    const axisCount = activeTab.keys.length;
    const viewSize = 300;
    const cx = viewSize / 2;
    const cy = viewSize / 2;
    const maxRadius = 112;
    const labelRadius = maxRadius + 16;
    const ringCount = 4;

    const axesGeometry = useMemo(() => {
        return activeTab.keys.map((key, index) => {
            const angleRad = -Math.PI / 2 + (2 * Math.PI * index) / Math.max(1, axisCount);
            const axisEnd = polarToCartesian(cx, cy, maxRadius, angleRad);
            const labelPos = polarToCartesian(cx, cy, labelRadius, angleRad);

            const currentVal = stats[key] ?? 0;
            const recVal = recommendedTotalStats?.[key];

            const currentRatio = computeAxisRadialRatio(currentVal, recVal);
            const recRatio =
                recVal !== undefined && recVal > 0
                    ? computeAxisRadialRatio(recVal, recVal)
                    : null;

            return {
                key,
                abbr: STAT_ABBREVIATIONS[key],
                fullLabel: STAT_LABELS[key],
                angleRad,
                axisEnd,
                labelPos,
                currentVal,
                recVal,
                currentPoint: polarToCartesian(cx, cy, maxRadius * currentRatio, angleRad),
                recPoint:
                    recRatio !== null
                        ? polarToCartesian(cx, cy, maxRadius * recRatio, angleRad)
                        : null,
            };
        });
    }, [activeTab.keys, axisCount, cx, cy, labelRadius, maxRadius, recommendedTotalStats, stats]);

    const currentPolygonPoints = useMemo(
        () => pointsToSvgString(axesGeometry.map((a) => a.currentPoint)),
        [axesGeometry]
    );

    const recommendedPolygonPoints = useMemo(() => {
        if (!recommendedTotalStats) return '';
        const pts = axesGeometry
            .map((a) => a.recPoint)
            .filter((p): p is { x: number; y: number } => p !== null);
        return pts.length === axesGeometry.length ? pointsToSvgString(pts) : '';
    }, [axesGeometry, recommendedTotalStats]);

    const hasAnyRecommended = useMemo(
        () =>
            Boolean(
                recommendedTotalStats &&
                    activeTab.keys.some((key) => (recommendedTotalStats[key] ?? 0) > 0)
            ),
        [activeTab.keys, recommendedTotalStats]
    );

    return (
        <div
            style={{
                height: '100%',
                minHeight: 0,
                padding: '10px',
                boxSizing: 'border-box',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
                backgroundColor: palette.panelBg,
                color: palette.textPrimary,
            }}
        >
            {/* Top Row: Matrix Tabs + Grouped Legend */}
            <div
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '8px',
                }}
            >
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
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
                                    border: `1px solid ${isSelected ? palette.tabActiveBorder : palette.tabBorder}`,
                                    backgroundColor: isSelected ? palette.tabActiveBg : palette.tabBg,
                                    color: isSelected ? palette.tabActiveText : palette.textPrimary,
                                    fontSize: '12px',
                                    fontWeight: isSelected ? 700 : 500,
                                    cursor: 'pointer',
                                }}
                            >
                                {tab.label}
                            </button>
                        );
                    })}
                </div>

                {/* Grouped Legend */}
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        padding: '4px 8px',
                        borderRadius: '4px',
                        backgroundColor: palette.cardBg,
                        border: `1px solid ${palette.cardBorder}`,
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
                                backgroundColor: palette.currentStroke,
                                display: 'inline-block',
                            }}
                        />
                        Current
                    </span>
                    {hasAnyRecommended && (
                        <>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                                <span
                                    style={{
                                        width: '12px',
                                        height: '0px',
                                        borderTop: `2px dashed ${palette.recStroke}`,
                                        display: 'inline-block',
                                    }}
                                />
                                Recommended
                            </span>
                        </>
                    )}
                </div>
            </div>

            {/* Radar Chart */}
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
                    viewBox={`0 0 ${viewSize} ${viewSize}`}
                    style={{
                        width: '100%',
                        height: '100%',
                        maxWidth: '340px',
                        maxHeight: '340px',
                        overflow: 'visible',
                    }}
                    role="img"
                    aria-label={`${activeTab.label} radar matrix`}
                >
                    {/* Concentric polygon grid rings (outermost ring always solid and prominent; 3rd ring marks 75% par) */}
                    {Array.from({ length: ringCount }, (_, idx) => {
                        const ringNumber = idx + 1;
                        const ringRatio = ringNumber / ringCount;
                        const isOuterRing = ringNumber === ringCount;
                        const isParRing = hasAnyRecommended && Math.abs(ringRatio - PAR_RING_RATIO) < 0.01;
                        const ringRadius = maxRadius * ringRatio;
                        const ringPoints = pointsToSvgString(
                            axesGeometry.map((axis) =>
                                polarToCartesian(cx, cy, ringRadius, axis.angleRad)
                            )
                        );
                        const tickY = cy - ringRadius;

                        return (
                            <g key={ringNumber}>
                                <polygon
                                    points={ringPoints}
                                    fill="none"
                                    stroke={
                                        isOuterRing
                                            ? palette.outerRingStroke
                                            : isParRing
                                              ? palette.parRingStroke
                                              : palette.innerRingStroke
                                    }
                                    strokeWidth={isOuterRing ? '2' : isParRing ? '1.25' : '1'}
                                    strokeDasharray={isParRing ? '3 3' : undefined}
                                />
                                {/* <rect
                                    x={cx + 3}
                                    y={tickY - 6}
                                    width="30"
                                    height="12"
                                    rx="2"
                                    fill={palette.ringTickBg}
                                />
                                <text
                                    x={cx + 18}
                                    y={tickY}
                                    textAnchor="middle"
                                    dominantBaseline="central"
                                    fill={palette.ringTickText}
                                    fontSize="9"
                                    fontWeight={isOuterRing || isParRing ? '700' : '600'}
                                >
                                    {isParRing ? 'PAR' : `${Math.round(ringRatio * 100)}%`}
                                </text> */}
                            </g>
                        );
                    })}

                    {/* Spokes and axis abbreviation markers */}
                    {axesGeometry.map((axis) => {
                        const cos = Math.cos(axis.angleRad);
                        const anchor = Math.abs(cos) < 0.15 ? 'middle' : cos > 0 ? 'start' : 'end';
                        const hoverLabel = `${axis.fullLabel}`;

                        return (
                            <g key={axis.key} style={{ cursor: 'help' }}>
                                <title>{hoverLabel}</title>
                                <line
                                    x1={cx}
                                    y1={cy}
                                    x2={axis.axisEnd.x}
                                    y2={axis.axisEnd.y}
                                    stroke={palette.spokeStroke}
                                    strokeWidth="1"
                                />
                                <text
                                    x={axis.labelPos.x}
                                    y={axis.labelPos.y}
                                    textAnchor={anchor}
                                    dominantBaseline="central"
                                    fill={palette.textPrimary}
                                    fontSize="11"
                                    fontWeight="700"
                                >
                                    {axis.abbr}
                                </text>
                            </g>
                        );
                    })}

                    {/* Recommended polygon */}
                    {recommendedPolygonPoints && (
                        <polygon
                            points={recommendedPolygonPoints}
                            fill={palette.recFill}
                            stroke={palette.recStroke}
                            strokeWidth="1.75"
                            strokeDasharray="5 3"
                        />
                    )}

                    {/* Current stats polygon */}
                    <polygon
                        points={currentPolygonPoints}
                        fill={palette.currentFill}
                        stroke={palette.currentStroke}
                        strokeWidth="2"
                    />

                    {/* Current stat vertex markers */}
                    {axesGeometry.map((axis) => (
                        <circle
                            key={`${axis.key}-pt`}
                            cx={axis.currentPoint.x}
                            cy={axis.currentPoint.y}
                            r="3.5"
                            fill={palette.currentStroke}
                            stroke={palette.cardBg}
                            strokeWidth="1.5"
                        />
                    ))}
                </svg>
            </div>

            {/* Blocky Stat & Recommended Readout Grid */}
            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(84px, 1fr))',
                    gap: '6px',
                }}
            >
                {axesGeometry.map((axis) => {
                    const hasRec = axis.recVal !== undefined && axis.recVal > 0;
                    const valueColor = hasRec
                        ? axis.currentVal >= axis.recVal!
                            ? palette.metColor
                            : palette.belowColor
                        : palette.textPrimary;

                    return (
                        <div
                            key={`${axis.key}-block`}
                            title={axis.fullLabel}
                            style={{
                                padding: '6px 8px',
                                borderRadius: '4px',
                                backgroundColor: palette.cardBg,
                                border: `1px solid ${palette.cardBorder}`,
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '2px',
                            }}
                        >
                            <span
                                style={{
                                    fontSize: '10px',
                                    fontWeight: 700,
                                    letterSpacing: '0.04em',
                                    color: palette.textMuted,
                                }}
                            >
                                {axis.abbr}
                            </span>
                            <div
                                style={{
                                    fontSize: '14px',
                                    fontWeight: 800,
                                    lineHeight: 1.15,
                                    color: valueColor,
                                }}
                            >
                                {axis.currentVal}
                                {hasRec && (
                                    <span
                                        style={{
                                            fontSize: '11px',
                                            fontWeight: 600,
                                            color: palette.textMuted,
                                        }}
                                    >
                                        {' '}
                                        / {axis.recVal}
                                    </span>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};