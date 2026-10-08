import React, { useState, useMemo, } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { FleetConfig,PlayerRoster, PlayerRosterEntry, RosterEquipment } from '@deephorizon/shared';
import { HorizontalFleetSelectorWheel } from '../shared_components/HorizontalFleetSelectorWheel.tsx';
import { useGameInventoryData } from '../../context/InventoryDataContext.tsx';

interface RepairBayProps {
    apiUrl: string;
    onBack: () => void;
}

const SLOT_COUNT = 6;

export const RepairBay: React.FC<RepairBayProps> = ({ apiUrl, onBack }) => {
    const queryClient = useQueryClient();
    const { fetchResources, fetchInventory } = useGameInventoryData();
    
    // --- Local UI State ---
    const [currentFleetIndex, setCurrentFleetIndex] = useState<number>(0);
    const [currentSlotIndex, setCurrentSlotIndex] = useState<number>(0);
    const [activeOverlayRepair, setActiveOverlayRepair] = useState<boolean>(false);

    // Fetch Fleets and Player Roster Data via TanStack Query
    const {
        data: fleetsData,
        isPending: isFleetsLoading,
        isFetching: isFleetsFetching,
        error: fetchError,
    } = useQuery({
        queryKey: ['playerFleetsData', apiUrl],
        queryFn: async () => {
            const response = await fetch(`${apiUrl}/api/player/get-player-allowed-fleets`, {
                method: 'GET',
                credentials: 'include',
            });

            if (!response.ok) {
                throw new Error(`Failed to fetch ships: ${response.statusText}`);
            }

            const data = await response.json();
            console.log('[RepairBay] Response received:', data);

            if (data?.success) {
                // Safely extract fleets and roster from data.data or fallback to top-level/empty array
                const safeFleets: FleetConfig[] = Array.isArray(data.data?.fleets)
                    ? data.data.fleets
                    : Array.isArray(data.fleets)
                        ? data.fleets
                        : [];

                const safeRoster: PlayerRoster = Array.isArray(data.data?.roster)
                    ? data.data.roster
                    : Array.isArray(data.roster)
                        ? data.roster
                        : [];

                return { fleets: safeFleets, roster: safeRoster };
            } else {
                throw new Error(data?.message || 'Invalid API response format');
            }
        },
    });

    // --- Derived State ---
    const fleets = fleetsData?.fleets || [];
    const playerRoster = fleetsData?.roster || [];

    const activeFleet = fleets[currentFleetIndex];
    // 1. Resolve Active Ship from ID
    const handleSelectShip = (ship: PlayerRosterEntry) => {
        setActiveShipId(ship.playerShipId);
    };
    console.log(activeFleet);
    
    const [activeShipId, setActiveShipId] = useState<number | null>(null);

    // Find the fresh ship object directly from query data on every render:
    const activeOverlayShip = useMemo(() => {
        if (!activeShipId || !fleetsData?.roster) return null;
        return fleetsData.roster.find((ship) => ship.playerShipId === activeShipId) ?? null;
    }, [activeShipId, fleetsData]);

    // 1. Create a lookup map of the player roster by playerShipId for fast O(1) resolution
    const rosterMap = useMemo(() => {
        const map = new Map<number, PlayerRosterEntry>();
        playerRoster.forEach((ship) => {
            if (ship?.playerShipId) {
                map.set(ship.playerShipId, ship);
            }
        });
        return map;
    }, [playerRoster]);

    // 3. Normalize slots to length 6, resolving each slot's ID against the authoritative playerRoster
    const normalizedSlots: (PlayerRosterEntry | null)[] = useMemo(() => {
        const rawSlots = activeFleet?.slots || [];
        return Array.from(
            { length: SLOT_COUNT },
            (_, i) => {
                const slotEntry = rawSlots[i];
                if (!slotEntry) return null;

                // Extract the ship ID whether the slot holds a full object or just an object reference containing an ID
                const shipId = typeof slotEntry === 'object' && 'playerShipId' in slotEntry
                    ? slotEntry.playerShipId
                    : (typeof slotEntry === 'number' ? slotEntry : null);

                if (shipId === null) return null;

                // Return the live ship from the roster map, falling back to the slotEntry itself if not found in roster
                return rosterMap.get(shipId) || (slotEntry as PlayerRosterEntry);
            }
        );
    }, [activeFleet, rosterMap]);

    const { data: unlockedFleetCount = 1 } = useQuery({
        queryKey: ['playerFleetSlots', apiUrl],
        queryFn: async () => {
            const response = await fetch(`${apiUrl}/api/player/get-player-fleet-slots`, {
                method: 'GET',
                credentials: 'include',
            });

            if (!response.ok) {
                throw new Error(`Failed to fetch fleet slot data: ${response.statusText}`);
            }

            const data = await response.json();
            console.log('[RepairBay] Response received:', data);

            if (data?.success) {
                return data.data as number;
            } else {
                throw new Error(data?.message || 'Invalid API response format');
            }
        },
    });

    // Auto-selects the first ship when switching fleets
    const handleSelectFleet = (fleetNum: number) => {
        const newFleetIndex = fleetNum - 1;
        setCurrentFleetIndex(newFleetIndex);

        const targetFleet = fleets[newFleetIndex];
        const targetRawSlots = targetFleet?.slots || [];

        let firstShipId: number | null = null;
        for (let i = 0; i < SLOT_COUNT; i++) {
            const slotEntry = targetRawSlots[i];
            if (slotEntry) {
                const shipId = typeof slotEntry === 'object' && 'playerShipId' in slotEntry
                    ? slotEntry.playerShipId
                    : (typeof slotEntry === 'number' ? slotEntry : null);

                if (shipId !== null) {
                    firstShipId = shipId;
                    break;
                }
            }
        }

        setActiveShipId(firstShipId);
    };

    // Click handler to dismiss panels step-by-step
    const handleDismissRightPanels = (e: React.MouseEvent<HTMLDivElement>) => {
        e.stopPropagation();
        // if (activeOverlayEquipment) {
        //     setActiveOverlayEquipment(false);
        // }
    };


    const isActionPending = false; //modifyShipMutation.isPending
    //     modifyFleetMutation.isPending || clearFleetMutation.isPending || renameFleetMutation.isPending;

    if (isFleetsLoading) {
        return <div style={{ padding: '32px', textAlign: 'center', color: '#888' }}>Loading Fleets...</div>;
    }

    return (
        <>
            <div style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                width: '100%',
                height: '100%',
                minHeight: 0,
                overflow: 'hidden',
                boxSizing: 'border-box',
                opacity: isActionPending ? 0.7 : 1,
                pointerEvents: isActionPending ? 'none' : 'auto',
                transition: 'opacity 0.2s ease',
            }}>
                {/* Main content grid split */}
                <div style={{
                    padding: '16px 0 16px 16px', // Removed right padding so the right column hits the edge
                    display: 'flex',
                    flexDirection: 'row',
                    gap: '16px',
                    width: '100%',
                    flex: 1,
                    minHeight: 0,
                    overflow: 'hidden',
                    position: 'relative',
                }}>
                    {/* Left Column: Fleet Selector + Vertical Slots */}
                    <div style={{
                        display: 'flex',
                        flexDirection: 'column',
                        width: '300px',
                        flexShrink: 0,
                        gap: '12px',
                        height: '100%',
                    }}>
                        <h2 style={{
                            fontSize: '1.25rem',
                            fontWeight: '700',
                            padding: '0.5rem 0',
                            flexShrink: 0,
                            color: 'var(--color-text, #0f172a)',
                        }}>
                            Refit
                        </h2>

                        <HorizontalFleetSelectorWheel
                            selectedFleet={currentFleetIndex + 1}
                            unlockedCount={unlockedFleetCount}
                            onSelectFleet={handleSelectFleet}
                        />

                        {/* Dedicated Column for Mapped Slots */}
                        <div style={{
                            display: 'flex',
                            flexDirection: 'column',
                            overflowY: 'auto',
                            flex: 1,
                            paddingRight: '4px',
                        }}>
                            {normalizedSlots.map((shipData, index) => {
                                const isOccupied = shipData != null;
                                const isSelected = activeOverlayShip?.playerShipId === shipData?.playerShipId;

                                return (
                                    <div
                                        key={shipData?.playerShipId ?? `empty-slot-${index}`}
                                        onClick={() => isOccupied && handleSelectShip(shipData)}
                                        style={{
                                            height: '120px',
                                            width: '100%',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            borderRadius: '6px',
                                            overflow: 'hidden',
                                            boxSizing: 'border-box',
                                            cursor: isOccupied ? 'pointer' : 'default',
                                            border: isSelected ? '2px solid #3b82f6' : '2px solid black',
                                            backgroundColor: isOccupied ? 'var(--bg-main)' : 'rgba(203, 213, 225, 0.08)',
                                            transition: 'all 0.15s ease-in-out',
                                        }}
                                    >
                                        {isOccupied ? (
                                            <div style={{ width: '100%', height: '100%', position: 'relative' }}>
                                                {shipData.imageUrl ? (
                                                    <img
                                                        src={shipData.imageUrl}
                                                        alt={shipData.name ?? 'Ship'}
                                                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                                    />
                                                ) : (
                                                    <div style={{
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        height: '100%',
                                                        color: 'var(--color-text)',
                                                        fontSize: '0.875rem',
                                                    }}>
                                                        {shipData.name ?? 'Occupied Ship'}
                                                    </div>
                                                )}
                                            </div>
                                        ) : (
                                            <div style={{
                                                color: 'var(--color-text)',
                                                fontSize: '0.85rem',
                                                fontStyle: 'italic',
                                                border: '1px dashed rgba(255, 255, 255, 0.2)',
                                                width: '100%',
                                                height: '100%',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                borderRadius: '6px',
                                            }}>
                                                Empty Slot
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Outside-Click Dismissal Backdrop */}
                    {activeOverlayRepair && (
                        <div className={'RepairBayDismissalBackdrop'}
                            onClick={handleDismissRightPanels}
                            style={{
                                position: 'absolute',
                                inset: 0,
                                zIndex: 5,
                            }}
                        />
                    )}

                    {/* Right Column: Stacked Overlay Panels */}
                    <div style={{
                        flex: 1,
                        minWidth: 0,
                        height: '100%',
                        position: 'relative',
                        zIndex: 10,
                    }}>
                        {/* Base Layer: Repair Cost Info */}

                        <div style={{
                            position: 'absolute',
                            inset: 0,
                            zIndex: 1,
                            overflowY: 'auto',
                        }}>

                        </div>
                    </div>
                </div>
            </div>
        </>
    );
};

export const formatShipType = (type?: string | null): string => {
    if (!type) return 'Unknown Class';

    return type
        .split('_')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
        .join(' ');
};
interface RepairBayShipListProps{

}

export const RepairBayShipList: React.FC<RepairBayShipListProps>=({})=>{



    return(
        <div>

        </div>
    )
}
interface RepairBayShipListCardProps{

}
export const RepairBayShipListCard: React.FC<RepairBayShipListCardProps>=({})=>{



    return(
        <div>

        </div>
    )
}
