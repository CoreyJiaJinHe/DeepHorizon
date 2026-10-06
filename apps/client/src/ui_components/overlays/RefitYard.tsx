import React, { useState, useMemo, } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { FleetConfig, PlayerRoster, PlayerRosterEntry, RosterEquipment } from '@deephorizon/shared';
import { HorizontalFleetSelectorWheel } from './components/HorizontalFleetSelectorWheel';
import { fetchPlayerEquipmentRoster, } from '../../hooks/useEquipmentRoster.ts';

import { EquipmentRosterPanel } from './RefitYard/EquipmentRosterPanel.tsx';
import { ModernizeShipInfoPanel, RefitShipInfoPanel } from './RefitYard/RefitShipInfoPanel.tsx';
import { ShipHangarExpansionModal } from './RefitYard/ShipHangarExpansionModal.tsx';
import { ShipPlaneAllocationModal } from './RefitYard/ShipPlaneAllocationModal.tsx';
import { useGameInventoryData } from '../../context/InventoryDataContext.tsx';

interface RefitYardProps {
    apiUrl: string;
    onBack: () => void;
}

const SLOT_COUNT = 6;

export interface PlayerShipEquipmentRefitRequest {
    targetPlayerShipId: number;
    incomingPlayerEquipmentId?: number | null;
    targetSlotIndex?: number | null;
    isStripShip?: boolean;
}
type ActivePanel = 'equipment' | 'hangar' | 'planes' | 'modernize' | null;

export const RefitYard: React.FC<RefitYardProps> = ({ apiUrl, onBack }) => {
    const queryClient = useQueryClient();
    const { fetchResources, fetchInventory } = useGameInventoryData();
    // TanStack Query Implementation
    const {
        data: playerEquipmentRoster = [],
        isLoading: isQueryLoading,
        error: queryError,
    } = useQuery({
        queryKey: ['playerEquipmentRoster'],
        queryFn: () => fetchPlayerEquipmentRoster(apiUrl, true),
    });
    // --- Local UI State ---
    const [currentFleetIndex, setCurrentFleetIndex] = useState<number>(0);
    const [currentSlotIndex, setCurrentSlotIndex] = useState<number>(0);
    // const [activeOverlayEquipment, setActiveOverlayEquipment] = useState<boolean>(false);

    const [activePanel, setActivePanel] = useState<ActivePanel>(null);
    const closeActivePanel = () => setActivePanel(null);

    // const [isHangarModalOpen, setIsHangarModalOpen] = useState<boolean>(false);
    // const [isPlaneAllocationModalOpen, setIsPlaneAllocationModalOpen] = useState<boolean>(false)
    // const [isModernizationModalOpen, setIsModernizationModalOpen] = useState<boolean>(false)

    const infoPanelEquipmentSlotCallback = (slotIndex: number) => {
        setCurrentSlotIndex(slotIndex);
        // setActiveOverlayEquipment(true);
        setActivePanel('equipment');
    };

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
            console.log('[RefitYard] Response received:', data);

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

    //const [activeOverlayShip, setActiveOverlayShip] = useState<PlayerRosterEntry | null>(null);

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
            console.log('[RefitYard] Response received:', data);

            if (data?.success) {
                return data.data as number;
            } else {
                throw new Error(data?.message || 'Invalid API response format');
            }
        },
    });

    // Single mutation for all refit operations (equip, swap, unequip, strip)
    const refitMutation = useMutation({
        mutationFn: async (payload: {
            targetPlayerShipId: number;
            incomingPlayerEquipmentId?: number | null;
            targetSlotIndex?: number | null;
            isStripShip?: boolean;
        }) => {
            console.log(payload);
            const response = await fetch(`${apiUrl}/api/player/ship-refit-request`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify(payload),
            });

            if (!response.ok) {
                throw new Error('Failed to refit ship equipment');
            }

            return response.json();
        },
        onSuccess: async () => {

            // Await query invalidation so refitMutation.isPending remains true until fresh data arrives
            await Promise.all([
                queryClient.invalidateQueries({
                    queryKey: ['playerFleetsData'],
                }),
                queryClient.invalidateQueries({
                    queryKey: ['playerEquipmentRoster'],
                }),
            ]);
            closeActivePanel();
        },
        onError: (error) => {
            console.error('Failed to perform refit action:', error);
        },
    });

    // Event Handler:
    // 1. Equip from roster
    const handleEquipmentChange = (equipment: RosterEquipment) => {
        if (!activeOverlayShip || currentSlotIndex === null) return;
        console.log("equipment", equipment);
        refitMutation.mutate({
            targetPlayerShipId: activeOverlayShip.playerShipId,
            incomingPlayerEquipmentId: equipment.id,
            targetSlotIndex: currentSlotIndex,
        });
    };

    // Backend handler when a swap is valid
    // 2. Drag-and-drop swap
    const handleSwapSlots = (fromIndex: number, toIndex: number) => {
        if (!activeOverlayShip) return;

        const sourceSlot = activeOverlayShip.equipment?.find(
            (s: any) => s.slotIndex === fromIndex
        );

        if (!sourceSlot) return;

        refitMutation.mutate({
            targetPlayerShipId: activeOverlayShip.playerShipId,
            incomingPlayerEquipmentId: sourceSlot.equipmentId,
            targetSlotIndex: toIndex,
        });
    };


    const handleUnequipAll = () => {
        if (!activeOverlayShip) return;
        console.log("Attempting unequip all")
        refitMutation.mutate({
            targetPlayerShipId: activeOverlayShip.playerShipId,
            isStripShip: true
        });
    }
    const handleUnequipSlot = (slotIndex: number) => {
        if (!activeOverlayShip) return;

        refitMutation.mutate({
            targetPlayerShipId: activeOverlayShip.playerShipId,
            targetSlotIndex: slotIndex,
        });
    }


    // Auto-selects the first ship when switching fleets
    const handleSelectFleet = (fleetNum: number) => {
        const newFleetIndex = fleetNum - 1;
        setCurrentFleetIndex(newFleetIndex);
        // setActiveOverlayEquipment(false);
        setActivePanel(null);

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

    const hangarExpansionMutation = useMutation({
        mutationFn: async (payload: {
            targetPlayerShipId: number;
        }) => {
            const response = await fetch(`${apiUrl}/api/player/ship-hangar-expansion-request`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify(payload),
            });

            if (!response.ok) {
                throw new Error('Failed to expand ship hangar');
            }

            return response.json();
        },
        onSuccess: async () => {
            // Re-fetch resources & inventory in your global context
            fetchResources();
            fetchInventory();

            // Await query invalidation so refitMutation.isPending remains true until fresh data arrives
            await Promise.all([
                queryClient.invalidateQueries({
                    queryKey: ['playerFleetsData'],
                })
            ]);
            closeActivePanel();
        },
        onError: (error) => {
            console.error('Failed to expand ship hangar:', error);
        },
    });

    const handleHangarModification = () => {
        if (!activeOverlayShip || currentSlotIndex === null) return;
        hangarExpansionMutation.mutate({
            targetPlayerShipId: activeOverlayShip.playerShipId
        });
    }

    const aircraftAllocationMutation = useMutation({
        mutationFn: async (payload: {
            targetPlayerShipId: number;
            slotAllocations: Record<number, number>;
        }) => {
            const response = await fetch(`${apiUrl}/api/player/ship-plane-reallocation-request`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify(payload),
            });

            if (!response.ok) {
                throw new Error('Failed to reallocate aircraft on ship');
            }
            return response.json();
        },
        onSuccess: async () => {
            // Await query invalidation so refitMutation.isPending remains true until fresh data arrives
            await Promise.all([
                queryClient.invalidateQueries({
                    queryKey: ['playerFleetsData'],
                })
            ]);
            closeActivePanel();
        },
        onError: (error) => {
            console.error('Failed to reallocate aircraft on ship:', error);
        },
    })

    //Note to self: Aircraft and Airplane are used interchangeably. I've used Airplane so much that I cannot change it without having to trog through the whole codebase.
    // Though I should really be using Aircraft.
    const handleAircraftAllocation = (allocations: Record<number, number>) => {
        console.log("Attempting allocation redistribution")
        if (!activeOverlayShip || currentSlotIndex === null) return;
        aircraftAllocationMutation.mutate({
            targetPlayerShipId: activeOverlayShip.playerShipId,
            slotAllocations: allocations
        });
    }

    const equipmentLockMutation = useMutation({
        mutationFn: async (payload: { targetEquipmentId: number }) => {
            // 1. Inject targetEquipmentId directly into the URL string
            const response = await fetch(
                `${apiUrl}/api/player/lock-equipment-request/`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body: JSON.stringify(payload)
                    // No body required for server toggle endpoint
                }
            );

            if (!response.ok) {
                throw new Error('Failed to toggle equipment lock state');
            }
            return response.json();
        },
        onSuccess: async () => {
            // 2. Invalidate playerEquipmentRoster so padlocks re-render immediately
            await Promise.all([
                queryClient.invalidateQueries({
                    queryKey: ['playerEquipmentRoster'],
                }),
                queryClient.invalidateQueries({
                    queryKey: ['playerFleetsData'],
                }),
            ]);
        },
        onError: (error) => {
            console.error('Failed to toggle equipment lock status:', error);
        },
    });

    // 3. Connect the callback handler
    const handleEquipmentLockCallback = (equipmentId: number) => {
        equipmentLockMutation.mutate({ targetEquipmentId: equipmentId });
    };



    // --- Combined Pending States ---
    const isAnyMutationPending =
        refitMutation.isPending ||
        hangarExpansionMutation.isPending ||
        aircraftAllocationMutation.isPending ||
        equipmentLockMutation.isPending;

    const isRefitUpdating = isAnyMutationPending || isFleetsFetching;

    if (isFleetsLoading) {
        return <div style={{ padding: '32px', textAlign: 'center', color: '#888' }}>Loading Fleets...</div>;
    }

    return (
            <div style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                width: '100%',
                height: '100%',
                minHeight: 0,
                overflow: 'hidden',
                boxSizing: 'border-box',
                opacity: isAnyMutationPending ? 0.7 : 1,
                pointerEvents: isAnyMutationPending ? 'none' : 'auto',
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
                                                    /* Fallback styled with the radial grid pattern */
                                                    <div style={{
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        height: '100%',
                                                        backgroundColor: 'rgba(15, 23, 42, 0.6)',
                                                        backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.08) 1px, transparent 1px)',
                                                        backgroundSize: '16px 16px',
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
                    {/* //TODO: FIX THIS */}
                    {activePanel !==null && (
                        <div className={'RefitYardDismissalBackdrop'}
                            onClick={closeActivePanel}
                            style={{
                                position: 'absolute',
                                inset: 0,
                                zIndex: 5,
                            }}
                        />
                    )
                    }

                    {/* Right Column: Stacked Overlay Panels */}
                    <div style={{
                        flex: 1,
                        minWidth: 0,
                        height: '100%',
                        position: 'relative',
                        zIndex: 10,
                    }}>
                        {/* Base Layer: Ship Extended Info */}

                        <div style={{
                            position: 'absolute',
                            inset: 0,
                            zIndex: 1,
                            overflowY: 'auto',
                        }}>
                            <RefitShipInfoPanel
                                shipData={activeOverlayShip}
                                onSlotClickCallback={infoPanelEquipmentSlotCallback}
                                onSwapEquipmentCallback={handleSwapSlots}
                                isUpdating={isRefitUpdating}
                                onUnequipSlotCallback={handleUnequipSlot}
                                onUnequipAllCallback={handleUnequipAll}
                                onOpenPlaneAllocationModal={() => setActivePanel('planes')}
                                onOpenHangarExpansionModal={() => setActivePanel('hangar')}
                                onModernizeCallback={() => setActivePanel('modernize')}
                            />
                        </div>

                        {/* Top Layer: Equipment Roster (Only accessible when RefitShipInfoPanel is active) */}
                        {activeOverlayShip != null && activePanel === 'equipment' && (
                            <div style={{
                                position: 'absolute',
                                inset: 0,
                                zIndex: 2,
                                overflowY: 'auto',
                            }}>
                                <EquipmentRosterPanel
                                    playerEquipmentRoster={playerEquipmentRoster}
                                    closeModal={closeActivePanel}
                                    allowedEquipmentTypes={activeOverlayShip.allowedEquipmentTypes}
                                    SwapFunctionCallback={handleEquipmentChange}
                                    handleEquipmentLockCallback={handleEquipmentLockCallback}
                                />
                            </div>
                        )}
                    </div>
                    {/* Modal Layer */}
                    {activeOverlayShip != null && activePanel === 'hangar' && (
                        <ShipHangarExpansionModal
                            shipData={activeOverlayShip}
                            isSubmitting={hangarExpansionMutation.isPending}
                            closeModal={closeActivePanel}
                            onSave={handleHangarModification}
                        />
                    )}

                    {activeOverlayShip != null && activePanel === 'planes' && (
                        <ShipPlaneAllocationModal
                            shipData={activeOverlayShip}
                            isSubmitting={aircraftAllocationMutation.isPending}
                            closeModal={closeActivePanel}
                            onSave={handleAircraftAllocation}
                        />
                    )}

                    {activeOverlayShip != null && activePanel === 'modernize' && (
                        <ModernizeShipInfoPanel
                            apiUrl={apiUrl}
                            shipRoster={playerRoster}
                            shipData={activeOverlayShip}
                            closeModal={closeActivePanel}
                            isSubmitting={isAnyMutationPending}
                        />
                    )}
                </div>
            </div>
    );
};

export const formatShipType = (type?: string | null): string => {
    if (!type) return 'Unknown Class';

    return type
        .split('_')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
        .join(' ');
};

