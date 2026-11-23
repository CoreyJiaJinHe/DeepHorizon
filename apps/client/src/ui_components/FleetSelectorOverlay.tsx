import { useMemo, useState } from "react";
import { HorizontalFleetSelectorWheel } from "./shared_components/HorizontalFleetSelectorWheel";
import { ShipImageContainer } from "./shared_components/ShipImageContainer";
import { usePlayerFleetSlots } from "../hooks/usePlayerFleetSlots";
import { usePlayerFleets } from "../hooks/usePlayerFleets";
import { usePlayerRosterMap } from "../hooks/usePlayerRosterMap";
import { useNormalizedFleetSlots } from "../hooks/useNormalizedFleetSlots";
import { StarRating } from "./shared_components/StarRatingComponent";
import { calculateEffectiveShipStats, hpThresholds, type FleetConfig } from "@deephorizon/shared";

interface FleetSelectorOverlayProps {
    apiUrl: string;
    onFleetSelect?: () => void;
    onClose: () => void;
}

const SLOT_COUNT = 6

export const FleetSelectorOverlay: React.FC<FleetSelectorOverlayProps> = ({ apiUrl, onClose }) => {
    const { data: unlockedFleetCount = 1 } = usePlayerFleetSlots({ apiUrl });

    const [currentFleetIndex, setCurrentFleetIndex] = useState<number>(0);
    // Fetch Fleets and Player Roster Data via TanStack Query hook
    const {
        data: fleetsData,
        isFetching: isFleetsFetching,
    } = usePlayerFleets({ apiUrl });

    // --- Derived State ---
    const fleets = fleetsData?.fleets || [];
    const playerRoster = fleetsData?.roster || [];

    const activeFleet = fleets[currentFleetIndex];

    // Auto-selects the first ship when switching fleets
    const handleSelectFleet = (fleetNum: number) => {
        const newFleetIndex = fleetNum - 1;
        // If fleetNum exceeds unlocked fleets, trigger alternate list view stub UI
        if (fleetNum > unlockedFleetCount) {
            return;
        }

        setCurrentFleetIndex(newFleetIndex);

        const targetFleet = fleets[newFleetIndex];
        const targetRawSlots = targetFleet?.slots || [];
        for (let i = 0; i < SLOT_COUNT; i++) {
            const slotEntry = targetRawSlots[i];
            if (slotEntry) {
                const shipId = typeof slotEntry === 'object' && 'playerShipId' in slotEntry
                    ? slotEntry.playerShipId
                    : (typeof slotEntry === 'number' ? slotEntry : null);

                if (shipId !== null) {
                    break;
                }
            }
        }
    };

    const isFleetAvailable = (
        fleet: FleetConfig | undefined,
        slots: Array<any>,
        roster: Array<any>,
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

        const rosterByShipId = new Map<number, any>();
        for (const entry of roster ?? []) {
            const shipId = entry?.playerShipId ?? entry?.id;
            if (shipId != null) {
                rosterByShipId.set(shipId, entry);
            }
        }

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

    const rosterMap = usePlayerRosterMap(playerRoster);
    const normalizedSlots = useNormalizedFleetSlots(activeFleet, rosterMap);

    // Compute effective stats for all 6 slots in one memoized pass instead of calling a hook inside the loop
    const slotStatsList = useMemo(() => {
        return Array.from({ length: SLOT_COUNT }, (_, index) => {
            const shipData = normalizedSlots[index];
            return shipData ? calculateEffectiveShipStats(shipData) : null;
        });
    }, [normalizedSlots]);

    const canStartExercise =
        !isFleetsFetching && isFleetAvailable(activeFleet, normalizedSlots, playerRoster, slotStatsList);

    return (
        <div
            onClick={() => onClose()}
            style={{
                position: 'fixed',
                inset: 0,
                backgroundColor: 'rgba(2, 6, 23, 0.72)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '20px',
                zIndex: 1000,
                boxSizing: 'border-box',
                overflow: 'hidden',
            }}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                style={{
                    width: 'min(1100px, 92vw)',
                    height: 'min(860px, 90vh)',
                    maxHeight: '100%',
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
                            Start Exercise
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
                    }}
                />
            </div>
        </div>
    );
};