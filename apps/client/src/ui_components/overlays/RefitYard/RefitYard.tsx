import React, { useState, useMemo, } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { PlayerRosterEntry, RosterEquipment } from '@deephorizon/shared';
import { HorizontalFleetSelectorWheel } from '../../shared_components/HorizontalFleetSelectorWheel.tsx';
import { fetchPlayerEquipmentRoster, } from '../../../hooks/useEquipmentRoster.ts';

import { EquipmentRosterPanel } from './EquipmentRosterPanel.tsx';
import { RefitShipInfoPanel } from './RefitShipInfoPanel.tsx';
import {ModernizeShipInfoPanel} from './ModernizeShipInfoPanel.tsx';
import { ShipHangarExpansionModal } from './ShipHangarExpansionModal.tsx';
import { ShipPlaneAllocationModal } from './ShipPlaneAllocationModal.tsx';
import { useGameInventoryData } from '../../../context/InventoryDataContext.tsx';
import { usePlayerFleets } from '../../../hooks/usePlayerFleets.ts';
import { usePlayerFleetSlots } from '../../../hooks/usePlayerFleetSlots.ts';
import { ShipLimitBreakModal } from './ShipLimitBreakModal.tsx';
import { ShipRosterTable } from '../../shared_components/ShipRosterTable.tsx';
import { ModalBackdrop } from '../../shared_components/ModalBackdrop.tsx';

interface RefitYardProps {
    apiUrl: string;
}

const SLOT_COUNT = 6;

export interface PlayerShipEquipmentRefitRequest {
    targetPlayerShipId: number;
    incomingPlayerEquipmentId?: number | null;
    targetSlotIndex?: number | null;
    isStripShip?: boolean;
}
type ActiveDrawer = 'equipment' | 'modernize' | 'roster' | null;
type ActiveModal = 'hangar' | 'planes' | 'limitbreak' | null;

export const RefitYard: React.FC<RefitYardProps> = ({ apiUrl}) => {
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

    const [activeDrawer, setActiveDrawer] = useState<ActiveDrawer>(null);
    const [activeModal, setActiveModal] = useState<ActiveModal>(null);
    const [selectedSacrificeShipId, setSelectedSacrificeShipId] = useState<number | null>(null);

    const closeAll = () => {
        setActiveDrawer(null);
        setActiveModal(null);
        setSelectedSacrificeShipId(null);
    };

    const infoPanelEquipmentSlotCallback = (slotIndex: number) => {
        setCurrentSlotIndex(slotIndex);
        // setActiveOverlayEquipment(true);
        setActiveDrawer('equipment');
    };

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

    const selectedSacrificeShip = useMemo(() => {
        if (!selectedSacrificeShipId || !playerRoster) return null;
        return playerRoster.find((ship) => ship.playerShipId === selectedSacrificeShipId) ?? null;
    }, [selectedSacrificeShipId, playerRoster]);
    // 1. Compute disabledShipIds so non-duplicate ships (and the active ship itself) cannot be selected as sacrifice
    const disabledShipIds = useMemo(() => {
        if (!activeOverlayShip) return [];
        return playerRoster
            .filter(
                (ship) =>
                    ship.playerShipId === activeOverlayShip.playerShipId ||
                    ship.originalShipCode !== activeOverlayShip.originalShipCode
            )
            .map((ship) => ship.playerShipId);
    }, [playerRoster, activeOverlayShip]);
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
    // Fetch Unlocked Fleet Slot Count via TanStack Query hook
    const { data: unlockedFleetCount = 1 } = usePlayerFleetSlots({ apiUrl });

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
            closeAll();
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
        closeAll();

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
            closeAll();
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
            closeAll();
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

    const limitBreakMutation = useMutation({
        mutationFn: async (payload: { targetPlayerShipId: number; fodderPlayerShipId: number }) => {
            const response = await fetch(`${apiUrl}/api/player/ship-limit-break-request`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify(payload),
            });
            if (!response.ok) {
                throw new Error('Failed to execute limit break');
            }
            return response.json();
        },
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({
                    queryKey: ['playerFleetsData'],
                }),
            ]);
            closeAll();
        },
        onError: (error) => {
            console.error('Failed to execute limit break:', error);
        },
    });

    const handleLimitBreak = () => {
        if (!activeOverlayShip || !selectedSacrificeShipId) return;
        console.log("Attempt Limit Break")
        limitBreakMutation.mutate({
            targetPlayerShipId: activeOverlayShip.playerShipId,
            fodderPlayerShipId: selectedSacrificeShipId,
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
        limitBreakMutation.isPending ||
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
                                            marginBottom: '2px',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            borderRadius: '12px',
                                            overflow: 'hidden',
                                            boxSizing: 'border-box',
                                            cursor: isOccupied ? 'pointer' : 'default',
                                            border: isSelected ? '2px solid #3b82f6' : '2px solid var(--color-text,black)',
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
                                                        backgroundImage: 'radial-gradient(var(--modal-dialog-text, rgba(255, 255, 255, 0.08)) 1px, transparent 1px)',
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
                    {(activeDrawer !== null || activeModal !== null) && (
                        <div className={'RefitYardDismissalBackdrop'}
                            onClick={closeAll}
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
                            zIndex: 10,
                            overflowY: 'auto',
                        }}>
                            <RefitShipInfoPanel
                                shipData={activeOverlayShip}
                                onSlotClickCallback={infoPanelEquipmentSlotCallback}
                                onSwapEquipmentCallback={handleSwapSlots}
                                isUpdating={isRefitUpdating}
                                onUnequipSlotCallback={handleUnequipSlot}
                                onUnequipAllCallback={handleUnequipAll}
                                onOpenPlaneAllocationModal={() => setActiveModal('planes')}
                                onOpenHangarExpansionModal={() => setActiveModal('hangar')}
                                onModernizeCallback={() => setActiveDrawer('modernize')}
                                onLimitBreakCallback={()=> setActiveModal('limitbreak')}
                            />
                        </div>

                        {/* Top Layer: Equipment Roster (Only accessible when RefitShipInfoPanel is active) */}
                        {activeOverlayShip != null && activeDrawer === 'equipment' && (
                            <div style={{
                                position: 'absolute',
                                inset: 0,
                                zIndex: 11,
                                overflowY: 'auto',
                            }}>
                                <EquipmentRosterPanel
                                    playerEquipmentRoster={playerEquipmentRoster}
                                    closeModal={() => setActiveDrawer(null)}
                                    allowedEquipmentTypes={activeOverlayShip.allowedEquipmentTypes}
                                    SwapFunctionCallback={handleEquipmentChange}
                                    handleEquipmentLockCallback={handleEquipmentLockCallback}
                                />
                            </div>
                        )}

                        {/* Drawer Layer: Modernize Panel */}
                        {activeOverlayShip != null && activeDrawer === 'modernize' && (
                            <div style={{
                                position: 'absolute',
                                inset: 0,
                                zIndex: 12,
                                overflowY: 'auto',
                            }}>
                                <ModernizeShipInfoPanel
                                    apiUrl={apiUrl}
                                    shipRoster={playerRoster}
                                    shipData={activeOverlayShip}
                                    closeModal={() => setActiveDrawer(null)}
                                    isSubmitting={isAnyMutationPending}
                                />
                            </div>
                        )}

                        
                    </div>
                    {/* Modal Layer */}
                    {activeOverlayShip != null && activeModal === 'hangar' && (
                        <ShipHangarExpansionModal
                            shipData={activeOverlayShip}
                            isSubmitting={hangarExpansionMutation.isPending}
                            closeModal={() => setActiveModal(null)}
                            onSave={handleHangarModification}
                        />
                    )}

                    {activeOverlayShip != null && activeModal === 'planes' && (
                        <ShipPlaneAllocationModal
                            shipData={activeOverlayShip}
                            isSubmitting={aircraftAllocationMutation.isPending}
                            closeModal={() => setActiveModal(null)}
                            onSave={handleAircraftAllocation}
                        />
                    )}
                    {/* Root-Level Drawer Layer: Ship Roster Table (Escapes Right Column stacking context) */}
                    {activeOverlayShip != null && activeDrawer === 'roster' && (
                        <ModalBackdrop
                            onClose={() => setActiveDrawer(null)}
                            style={{ zIndex: 10000 }} // Ensures it sits cleanly above modals and right-column contexts
                        >
                            <div
                                onClick={(e) => e.stopPropagation()}
                                style={{
                                    position: 'fixed',
                                    top: '0',
                                    right: '0',
                                    width: 'max-content',
                                    height: '100%',
                                    display: 'flex',
                                    background: 'var(--bg-overlay, #1e293b)',
                                    boxSizing: 'border-box',
                                    borderLeft: '1px solid var(--border-color, rgba(255, 255, 255, 0.15))',
                                    boxShadow: '-10px 0 40px rgba(0, 0, 0, 0.35)',
                                    zIndex: 10001,
                                }}
                            >
                                <ShipRosterTable
                                    roster={playerRoster}
                                    onShipClick={(duplicateShip) => {
                                        setSelectedSacrificeShipId(duplicateShip.playerShipId);
                                        setActiveDrawer(null); // Closes roster, leaving ShipLimitBreakModal active underneath
                                    }}
                                    enableSelection={true}
                                    disabledShipIds={disabledShipIds}
                                />
                            </div>
                        </ModalBackdrop>
                    )}
                    {activeOverlayShip != null && activeModal === 'limitbreak' && (
                        <ShipLimitBreakModal
                            shipData={activeOverlayShip}
                            sacrificeShip={selectedSacrificeShip}
                            isSubmitting={limitBreakMutation.isPending}
                            canLimitBreak={true}
                            closeModal={() => {
                                setActiveModal(null);
                                setSelectedSacrificeShipId(null);
                            }}
                            onOpenRoster={() => setActiveDrawer('roster')}
                            onClearSacrifice={()=>setSelectedSacrificeShipId(null)}
                            onSave={handleLimitBreak}
                        />
                    )}

                </div>
            </div>
    );
};