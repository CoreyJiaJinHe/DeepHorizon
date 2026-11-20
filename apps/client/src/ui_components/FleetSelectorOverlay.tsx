import { useState } from "react";
import { HorizontalFleetSelectorWheel } from "./shared_components/HorizontalFleetSelectorWheel";
import { ShipImageContainer } from "./shared_components/ShipImageContainer";
import { usePlayerFleetSlots } from "../hooks/usePlayerFleetSlots";
import { usePlayerFleets } from "../hooks/usePlayerFleets";
import { usePlayerRosterMap } from "../hooks/usePlayerRosterMap";
import { useNormalizedFleetSlots } from "../hooks/useNormalizedFleetSlots";
import { StarRating } from "./shared_components/StarRatingComponent";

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
        isPending: isFleetsLoading,
        isFetching: isFleetsFetching,
        error: fetchError,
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

    const rosterMap = usePlayerRosterMap(playerRoster);
    const normalizedSlots = useNormalizedFleetSlots(activeFleet, rosterMap);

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
                        {Array.from({ length: 6 }, (_, index) => {
                            const shipData = normalizedSlots[index];
                            const isOccupied = shipData != null;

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
                        })}
                    </div>
                </div>

                {/* Right Half: Reserved / Empty for Future Content */}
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

}
