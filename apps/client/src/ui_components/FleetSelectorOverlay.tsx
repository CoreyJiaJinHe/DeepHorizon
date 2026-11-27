import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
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
const SLOT_COUNT = 6

export const FleetSelectorOverlay: React.FC<FleetSelectorOverlayProps> = ({ apiUrl, onVisibilityChange, overrideText }) => {
    useEffect(() => {
        onVisibilityChange?.(true);
        return () => {
            onVisibilityChange?.(false);
        };
    }, [onVisibilityChange]);

    const { data: unlockedFleetCount = 1 } = usePlayerFleetSlots({ apiUrl });

    const [currentFleetIndex, setCurrentFleetIndex] = useState<number>(0);

    const [statUI, setStatUI] = useState<boolean>(false);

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
                <FleetStatRadarGraph
                    stats={MOCK_FLEET_STATS}
                    recommendedTotalStats={MOCK_RECOMMENDED_TOTAL_STATS}
                />

            </div>
        </div>
    );
};

type StatMatrixId = 'survivability' | 'combat' | 'aviation';
type RadarTheme = 'dark' | 'light' | 'beige';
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
    hp: 10,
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

type StatsMap = Partial<Record<DisplayStatKey, number>>;

interface FleetStatRadarGraphProps {
    stats?: StatsMap;
    recommendedTotalStats?: StatsMap;
    theme?: RadarTheme;
}

import styles from './FleetSelectorOverlay.module.css';

// interface ThemePalette {
//     panelBg: string;
//     panelBorder: string;
//     textPrimary: string;
//     textMuted: string;
//     tabBg: string;
//     tabBorder: string;
//     tabActiveBg: string;
//     tabActiveBorder: string;
//     tabActiveText: string;
//     innerRingStroke: string;
//     outerRingStroke: string;
//     parRingStroke: string;
//     spokeStroke: string;
//     cardBg: string;
//     cardBorder: string;
//     currentFill: string;
//     currentStroke: string;
//     recFill: string;
//     recStroke: string;
//     redColor: string;
//     yellowColor: string;
//     greenColor: string;
// }

// const RADAR_THEMES: Record<RadarTheme, ThemePalette> = {
//     dark: {
//         panelBg: 'rgba(15, 23, 42, 0.55)',
//         panelBorder: 'var(--border-color, #334155)',
//         textPrimary: '#f1f5f9',
//         textMuted: '#94a3b8',
//         tabBg: 'rgba(30, 41, 59, 0.75)',
//         tabBorder: '#475569',
//         tabActiveBg: 'rgba(56, 189, 248, 0.22)',
//         tabActiveBorder: '#38bdf8',
//         tabActiveText: '#7dd3fc',
//         innerRingStroke: 'rgba(148, 163, 184, 0.28)',
//         outerRingStroke: '#94a3b8',
//         parRingStroke: 'rgba(251, 191, 36, 0.55)',
//         spokeStroke: 'rgba(148, 163, 184, 0.35)',
//         cardBg: 'rgba(15, 23, 42, 0.92)',
//         cardBorder: '#334155',
//         currentFill: 'rgba(56, 189, 248, 0.28)',
//         currentStroke: '#38bdf8',
//         recFill: 'rgba(251, 191, 36, 0.14)',
//         recStroke: '#f59e0b',
//         redColor: '#f87171',
//         yellowColor: '#facc15',
//         greenColor: '#4ade80',
//     },
//     light: {
//         panelBg: 'rgba(248, 250, 252, 0.9)',
//         panelBorder: 'var(--border-color, #cbd5e1)',
//         textPrimary: '#0f172a',
//         textMuted: '#475569',
//         tabBg: '#ffffff',
//         tabBorder: '#cbd5e1',
//         tabActiveBg: '#e0f2fe',
//         tabActiveBorder: '#0284c7',
//         tabActiveText: '#0369a1',
//         innerRingStroke: 'rgba(71, 85, 105, 0.25)',
//         outerRingStroke: '#334155',
//         parRingStroke: 'rgba(217, 119, 6, 0.55)',
//         spokeStroke: 'rgba(71, 85, 105, 0.35)',
//         cardBg: '#ffffff',
//         cardBorder: '#cbd5e1',
//         currentFill: 'rgba(2, 132, 199, 0.22)',
//         currentStroke: '#0284c7',
//         recFill: 'rgba(217, 119, 6, 0.14)',
//         recStroke: '#d97706',
//         redColor: '#dc2626',
//         yellowColor: '#ca8a04',
//         greenColor: '#16a34a',
//     },
//     beige: {
//         panelBg: 'rgba(245, 239, 224, 0.92)',
//         panelBorder: 'var(--border-color, #c8b99a)',
//         textPrimary: '#292218',
//         textMuted: '#6b5d4b',
//         tabBg: '#fbf7ee',
//         tabBorder: '#c8b99a',
//         tabActiveBg: '#e8dcc2',
//         tabActiveBorder: '#8c5a2b',
//         tabActiveText: '#5c3816',
//         innerRingStroke: 'rgba(107, 93, 75, 0.26)',
//         outerRingStroke: '#4a3b28',
//         parRingStroke: 'rgba(37, 99, 235, 0.5)',
//         spokeStroke: 'rgba(107, 93, 75, 0.36)',
//         cardBg: '#fbf7ee',
//         cardBorder: '#c8b99a',
//         currentFill: 'rgba(140, 90, 43, 0.24)',
//         currentStroke: '#8c5a2b',
//         recFill: 'rgba(37, 99, 235, 0.14)',
//         recStroke: '#2563eb',
//         redColor: '#b91c1c',
//         yellowColor: '#b45309',
//         greenColor: '#15803d',
//     },
// };

const PAR_RING_RATIO = 0.5; // Recommended benchmark sits at par radius; outer ring (100%) allows over-target room
const CURVE_EXPONENT = 0.65; // Power curve lifts mid-range values without flattening high-stat spikes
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

export const FleetStatRadarGraph: React.FC<FleetStatRadarGraphProps> = ({
    stats = {},
    recommendedTotalStats,
    theme,
}) => {
    const [statUI, setStatUI] = useState<string>('survivability');
    const [scaleMode, setScaleMode] = useState<RadarScaleMode>('par');
    const [detectedTheme, setDetectedTheme] = useState<RadarTheme>(() => theme ?? resolveDomTheme());
    const [hoveredStatKey, setHoveredStatKey] = useState<DisplayStatKey | null>(null);
    const [tooltipPos, setTooltipPos] = useState<{
        left: number;
        top: number;
        placement: 'above' | 'below';
    } | null>(null);
    const [mountedScope, setMountedScope] = useState<Element | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);

    useLayoutEffect(() => {
        if (containerRef.current && mountedScope !== containerRef.current) {
            setMountedScope(containerRef.current);
        }
    }, [mountedScope]);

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

    const activeTheme = theme ?? detectedTheme;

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

    const computeScaledRadialRatio = (value: number, recVal: number | undefined): number => {
        if (useRecAvgScale && avgRecommendedStat) {
            // Middle ring (0.50 radius) = 1x avgRecommendedStat; outer ring (1.00 radius) = 2x avgRecommendedStat
            return applyCurveRatio(value, avgRecommendedStat * 2);
        }
        return computeAxisRadialRatio(value, recVal);
    };

    const axisCount = activeTab.keys.length;
    // Larger viewBox + inner radius leaves room for blocky cards around the perimeter
    const viewSize = 440;
    const cx = viewSize / 2;
    const cy = viewSize / 2;
    const maxRadius = 104;
    const cardRadius = maxRadius + 56;
    const ringCount = 5;

    const axesGeometry = useMemo(() => {
        const statusRgb = getStatusRgbSet(mountedScope);

        return activeTab.keys.map((key, index) => {
            const angleRad = -Math.PI / 2 + (2 * Math.PI * index) / Math.max(1, axisCount);
            const axisEnd = polarToCartesian(cx, cy, maxRadius, angleRad);
            const cardPos = polarToCartesian(cx, cy, cardRadius, angleRad);

            const currentVal = stats[key] ?? 0;
            const recVal = recommendedTotalStats?.[key];
            const hasRec = recVal !== undefined && recVal > 0;
            const gradient = getGradientVisual(currentVal, recVal, statusRgb);

            const currentRatio = computeScaledRadialRatio(currentVal, recVal);
            const recRatio = hasRec ? computeScaledRadialRatio(recVal, recVal) : 0;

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
                currentPoint: polarToCartesian(cx, cy, maxRadius * currentRatio, angleRad),
                recPoint: polarToCartesian(cx, cy, maxRadius * recRatio, angleRad),
            };
        });
    }, [
        activeTab.keys,
        activeTheme,
        avgRecommendedStat,
        axisCount,
        cardRadius,
        cx,
        cy,
        maxRadius,
        mountedScope,
        recommendedTotalStats,
        stats,
        useRecAvgScale,
    ]);

    const currentPolygonPoints = useMemo(
        () => pointsToSvgString(axesGeometry.map((a) => a.currentPoint)),
        [axesGeometry]
    );

    const hasAnyRecommended = useMemo(
        () =>
            Boolean(
                recommendedTotalStats &&
                activeTab.keys.some((key) => (recommendedTotalStats[key] ?? 0) > 0)
            ),
        [activeTab.keys, recommendedTotalStats]
    );

    const recommendedPolygonPoints = useMemo(() => {
        if (!hasAnyRecommended) return '';
        return pointsToSvgString(axesGeometry.map((a) => a.recPoint));
    }, [axesGeometry, hasAnyRecommended]);

    const showCustomTooltip = (key: DisplayStatKey, el: Element) => {
        const container = containerRef.current;
        if (!container) {
            setHoveredStatKey(key);
            return;
        }

        const containerRect = container.getBoundingClientRect();
        const targetRect = el.getBoundingClientRect();

        const centerX = targetRect.left - containerRect.left + targetRect.width / 2;
        const clampedLeft = Math.max(82, Math.min(containerRect.width - 82, centerX));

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
    }, [activeTheme, axesGeometry, hoveredStatKey, mountedScope, recommendedTotalStats, stats]);

    return (
        <div
            ref={containerRef}
            className={styles.root}
            data-radar-theme={activeTheme}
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
                    viewBox={`0 0 ${viewSize} ${viewSize}`}
                    style={{
                        width: '100%',
                        height: '100%',
                        maxWidth: '460px',
                        maxHeight: '460px',
                        overflow: 'visible',
                    }}
                    role="img"
                    aria-label={`${activeTab.label} radar matrix`}
                >
                    {/* Concentric polygon grid rings (outermost ring always solid and prominent) */}
                    {Array.from({ length: ringCount }, (_, idx) => {
                        const ringNumber = idx + 1;
                        const ringRatio = ringNumber / ringCount;
                        const isOuterRing = ringNumber === ringCount;
                        const isParRing = useRecAvgScale
                            ? ringNumber === 2
                            : hasAnyRecommended && Math.abs(ringRatio - PAR_RING_RATIO) < 0.01;
                        const ringRadius = maxRadius * ringRatio;
                        const ringPoints = pointsToSvgString(
                            axesGeometry.map((axis) =>
                                polarToCartesian(cx, cy, ringRadius, axis.angleRad)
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
                                x1={cx}
                                y1={cy}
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