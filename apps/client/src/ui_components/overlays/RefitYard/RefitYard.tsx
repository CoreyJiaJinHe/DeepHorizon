import React, { useState, useMemo, } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { SHIP_TYPE_MAP, type PlayerRoster, type PlayerRosterEntry, type RosterEquipment } from '@deephorizon/shared';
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
import { ShipImageContainer } from '../../shared_components/ShipImageContainer.tsx';
import { usePlayerRosterMap } from '../../../hooks/usePlayerRosterMap.ts';
import { useNormalizedFleetSlots } from '../../../hooks/useNormalizedFleetSlots.ts';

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
    
    
    const rosterMap = usePlayerRosterMap(playerRoster);
    const normalizedSlots = useNormalizedFleetSlots(activeFleet, rosterMap);

    // Fetch Unlocked Fleet Slot Count via TanStack Query hook
    const { data: unlockedFleetCount = 1 } = usePlayerFleetSlots({ apiUrl });
    // --- Alternate Roster Derived Data ---
    // 1. Gather all ship IDs currently assigned across ALL fleets to exclude them
    const assignedShipIds = useMemo(() => {
        const ids = new Set<number>();
        fleets.forEach((fleet) => {
            fleet?.slots?.forEach((slot) => {
                if (slot?.playerShipId) {
                    ids.add(Number(slot.playerShipId));
                }
            });
        });
        return ids;
    }, [fleets]);

    // 2. Filter roster for alternate view (unassigned ships only)
    const alternateRoster = useMemo(() => {
        if (!Array.isArray(playerRoster)) return [];
        return playerRoster.filter((ship) => !assignedShipIds.has(ship.playerShipId));
    }, [playerRoster, assignedShipIds]);

    // 3. Automatically calculate disabled IDs for ships that are already fully supplied (fuel and ammo full)
    const disabledRosterShipIds = useMemo(() => {
        return alternateRoster
            .filter((ship) => {
                const isFuelFull = (ship.currentFuel ?? 0) >= (ship.totalFuel ?? 100);
                const isAmmoFull = (ship.currentAmmo ?? 0) >= (ship.totalAmmo ?? 100);
                return isFuelFull && isAmmoFull;
            })
            .map((ship) => ship.playerShipId);
    }, [alternateRoster]);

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

        const [showAlternateRosterView, setShowAlternateRosterView] = useState<boolean>(false);
    
    // Auto-selects the first ship when switching fleets
    const handleSelectFleet = (fleetNum: number) => {
        const newFleetIndex = fleetNum - 1;
        // If fleetNum exceeds unlocked fleets, trigger alternate list view stub UI
        if (fleetNum > unlockedFleetCount) {
            const targetShip = alternateRoster[0]
            setShowAlternateRosterView(true);
            setActiveShipId(targetShip.playerShipId);
            return;
        }


        setCurrentFleetIndex(newFleetIndex);
        setShowAlternateRosterView(false);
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

    //Note to self: Aircraft and Aircraft are used interchangeably. I've used Aircraft so much that I cannot change it without having to trog through the whole codebase.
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
                        //minWidth: '400px',
                        width: '25%',
                        flexShrink: 0,
                        gap: '12px',
                        height: '100%',
                    }}
                    onWheel={(e) => {
                        if (e.deltaY === 0) return;

                        const currentSelectedFleetNum = showAlternateRosterView ? unlockedFleetCount + 1 : currentFleetIndex + 1;
                        const maxFleetNum = unlockedFleetCount + 1;

                        const direction = e.deltaY > 0 ? 1 : -1;
                        const nextFleetNum = currentSelectedFleetNum + direction;

                        if (nextFleetNum >= 1 && nextFleetNum <= maxFleetNum) {
                            e.preventDefault();
                            handleSelectFleet(nextFleetNum);
                        }
                    }}
                    >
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
                            selectedFleet={showAlternateRosterView ? unlockedFleetCount + 1 : currentFleetIndex + 1}
                            unlockedCount={unlockedFleetCount}
                            allowAlternateView={true}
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
                            {showAlternateRosterView ? (
                                <div style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    flex: 1,
                                    backgroundColor: 'var(--bg-surface, #ffffff)',
                                    borderRadius: '8px',
                                    border: '1px solid var(--border-color, #cbd5e1)',
                                    overflow: 'hidden',
                                    boxSizing: 'border-box',
                                }}>
                                    <RefitReserveRosterTable
                                        roster={alternateRoster}
                                        onShipClick={handleSelectShip}
                                        selectedShip={activeShipId || null}
                                        ignoreLock={true}
                                    />
                                </div>
                            ):(
                                <div style={{
                            display: 'flex',
                            flexDirection: 'column',
                            overflowY: 'auto',
                            flex: 1,
                            paddingRight: '4px',}}>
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
                                            />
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
                        )}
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
                        //minWidth: '300px',
                        width: '70%',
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



import {  useRef, } from 'react';
import { usePagination } from "../../../hooks/useTablePagination.ts";

// Shared row style to keep the containers identical
const ROW_STYLE: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    height: '100%', // Stretches the card to fill the flex wrapper
    gap: '12px',
    padding: '0 10px', // Horizontal padding; vertical space is filled naturally
    boxSizing: 'border-box',
    width: '100%',
    overflow: 'hidden',
};

// Column width specifications
const COL_WIDTHS = {
    select: {minWidth: '0px', flexShrink: 0 },
    type: { width: '50px', minWidth: '50px', flexShrink: 0 },
    name: { width: '180px', minWidth: '180px', flexShrink: 0 },
    lvl: { width: '40px', minWidth: '40px', flexShrink: 0 },
    ammo: { width: '120px', minWidth: '40px', flexShrink: 0 },
    fuel: { width: '120px', minWidth: '40px', flexShrink: 0 },
};

interface RefitReserveRosterTableProps {
    roster: PlayerRoster;
    onShipClick: (ship: PlayerRosterEntry) => void;
    enableSelection?: boolean;
    ignoreLock?: boolean;
    selectedShip?: number | null;
}

export const RefitReserveRosterTable: React.FC<RefitReserveRosterTableProps> = ({
    roster,
    onShipClick,
    ignoreLock = false,
    selectedShip=0,
}) => {
    // Sorted strictly by level, highest to lowest
    const sortedRoster = useMemo(() => {
        if (!Array.isArray(roster)) return [];
        return [...roster].sort((a, b) => (b.level ?? 0) - (a.level ?? 0));
    }, [roster]);

    const { currentPage, totalPages, paddedItems: paddedRoster, handleWheelPagination } = usePagination({
        items: sortedRoster,
    });

    const tableContainerRef = useRef<HTMLDivElement>(null);

    return (
        <div
            ref={tableContainerRef}
            className="reserve-roster-container"
            onWheel={(e) => {
                // If on page 0 and trying to scroll UP, let it bubble up to parent 
                // to switch back to the previous fleet/view.
                if (currentPage === 0 && e.deltaY < 0) {
                    return;
                }
                // Otherwise, let usePagination handle turning the page and stop propagation.
                handleWheelPagination(e);
                // Kill propagation so that scroll from page 1 to page 0 does not jump to parent scroll
                e.stopPropagation();
            }}
            style={{
                display: 'flex',
                flexDirection: 'column',
                height: '100%',
                boxSizing: 'border-box',
            }}
        >
            {/* CSS Rules for Scrollbar Hiding */}
            <style>{`
                .reserve-roster-container div::-webkit-scrollbar {
                    display: none;
                }
            `}</style>


            {/* Table Section */}
            {sortedRoster.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '30px', color: 'var(--color-text-muted, #888)' }}>
                    No ships found in roster.
                </div>
            ) : (
                <div 
                    style={{ display: 'flex', height: '100%', flexDirection: 'column', overflow: 'auto' }}
                >
                    {paddedRoster.slice(0, 10).map((ship, idx) =>
                        ship ? (
                            <div key={ship.playerShipId} style={{ flex: 1, display: 'flex', }}>
                                <ReserveShipCardRow
                                    shipData={ship}
                                    isSelected={(selectedShip==ship.playerShipId)}
                                    onClick={onShipClick}
                                />
                            </div>
                        ) : (
                            <div key={`empty-${idx}`} style={{ flex: 1, display: 'flex', alignItems: 'center' }} />
                        )
                    )}
                </div>
            )}

            {/* Pagination Footer */}
            <div style={{ fontSize: '1rem', marginTop: 'auto', paddingTop: '8px', color: 'var(--color-text-muted, #666)' }}>
                Page {sortedRoster.length === 0 ? 0 : currentPage + 1} of {totalPages} (Scroll to page)
            </div>
        </div>
    );
};

interface ReserveShipCardRowProps {
    shipData: PlayerRosterEntry;
    onClick: (shipData: PlayerRosterEntry) => void;
    // Selection mode flags
    isSelected?: boolean;
    isDisabled?: boolean;
}


export const ReserveShipCardRow: React.FC<ReserveShipCardRowProps> = ({
    shipData,
    onClick,
    isSelected = false,
    isDisabled = false,
}) => {
    const handleClick = () => {
        if (!isDisabled) {
            onClick(shipData);
        }
    };
    return (
        <div
            role="button"
            tabIndex={isDisabled ? -1 : 0}
            className={`reserve-ship-card-row ${isSelected ? 'selected' : ''} ${isDisabled ? 'disabled' : ''}`}
            onClick={handleClick}
            onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !isDisabled) {
                    e.preventDefault();
                    onClick(shipData);
                }
            }}
            style={{
                ...ROW_STYLE,
                cursor: 'pointer',
                border: isSelected ? '2px solid #3b82f6' : '1px solid var(--color-text,black)',
                backgroundColor: isSelected ? 'var(--bg-main, #e6f7ff)' : 'var(--bg-overlay, #fff)',
                color: 'var(--color-text, #0f172a)',
                userSelect: 'none',
            }}
        >

            {/* Type */}
            <div className="badge" style={{ ...COL_WIDTHS.type, textAlign: 'center', fontSize: '0.9em', color: 'var(--color-text-muted, inherit)' }}>
                {SHIP_TYPE_MAP[shipData.shipType] || shipData.shipType || '??'}
            </div>

            {/* Name */}
            <h4 style={{
                ...COL_WIDTHS.name,
                margin: 0,
                fontSize: '1em',
                fontWeight: 'bold',
                textAlign: 'left',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                color: 'var(--color-text, inherit)',
            }}>
                {shipData.name}
            </h4>
            <div style={{...COL_WIDTHS.lvl}}>
                Lvl {shipData.level} 
            </div>
        </div>
    );
};