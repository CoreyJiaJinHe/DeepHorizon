import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { FleetConfig, Nationality, PlayerRoster, PlayerRosterEntry, RosterEquipment } from '@deephorizon/shared';
import { HorizontalFleetSelectorWheel } from './components/HorizontalFleetSelectorWheel';
import { fetchPlayerEquipmentRoster, filterAndSortEquipmentRoster } from './AssemblyGantry/hooks/useEquipmentRoster';

import { EquipmentRosterPanel } from './RefitYard/EquipmentRosterPanel.tsx';
import { RefitShipInfoPanel } from './RefitYard/RefitShipInfoPanel.tsx';
import { ShipHangarExpansionModal } from './RefitYard/ShipHangarExpansionModal.tsx';
import { ShipPlaneAllocationModal } from './RefitYard/ShipPlaneAllocationModal.tsx';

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

export const RefitYard: React.FC<RefitYardProps> = ({ apiUrl, onBack }) => {
    const queryClient = useQueryClient();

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
    const [activeOverlayEquipment, setActiveOverlayEquipment] = useState<boolean>(false);
    const [isHangarModalOpen, setIsHangarModalOpen] = useState<boolean>(false);
    const [isPlaneAllocationModalOpen, setIsPlaneAllocationModalOpen] = useState<boolean>(false)

    const infoPanelEquipmentSlotCallback = (slotIndex: number) => {
        setCurrentSlotIndex(slotIndex);
        setActiveOverlayEquipment(true);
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
            setActiveOverlayEquipment(false);

            // Await query invalidation so refitMutation.isPending remains true until fresh data arrives
            await Promise.all([
                queryClient.invalidateQueries({
                    queryKey: ['playerFleetsData'],
                }),
                queryClient.invalidateQueries({
                    queryKey: ['playerEquipmentRoster'],
                }),
            ]);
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

    const handleUnequipSlot = (slotIndex: number) => {
        console.log("Attempting unequip of slotIndex:", slotIndex)
        if (!activeOverlayShip) return;

        console.log("Attempting unequip of slotIndex:", slotIndex)

        refitMutation.mutate({
            targetPlayerShipId: activeOverlayShip.playerShipId,
            targetSlotIndex: slotIndex,
        });
    }


    // Auto-selects the first ship when switching fleets
    const handleSelectFleet = (fleetNum: number) => {
        const newFleetIndex = fleetNum - 1;
        setCurrentFleetIndex(newFleetIndex);
        setActiveOverlayEquipment(false);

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
        if (activeOverlayEquipment) {
            setActiveOverlayEquipment(false);
        }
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
            // Await query invalidation so refitMutation.isPending remains true until fresh data arrives
            await Promise.all([
                queryClient.invalidateQueries({
                    queryKey: ['playerFleetsData'],
                })
            ]);
        },
        onError: (error) => {
            console.error('Failed to expand ship hangar:', error);
        },
    });
    const { isPending: isExpandingHangar } = hangarExpansionMutation;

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
        },
        onError: (error) => {
            console.error('Failed to reallocate aircraft on ship:', error);
        },
    })

    //Note to self: Aircraft and Airplane are used interchangeably. I've used Airplane so much that I cannot change it without having to trog through the whole codebase.
    // Though I should really be using Aircraft.
    const handleAircraftAllocation = (allocations: Record<number, number>) => {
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



    const isActionPending = false; //modifyShipMutation.isPending
    //     modifyFleetMutation.isPending || clearFleetMutation.isPending || renameFleetMutation.isPending;

    const isRefitUpdating = refitMutation.isPending || isFleetsFetching || isExpandingHangar;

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
                    {activeOverlayEquipment && (
                        <div className={'RefitYardDismissalBackdrop'}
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
                            />
                        </div>

                        {/* Top Layer: Equipment Roster (Only accessible when RefitShipInfoPanel is active) */}
                        {activeOverlayShip != null && activeOverlayEquipment && (
                            <div style={{
                                position: 'absolute',
                                inset: 0,
                                zIndex: 2,
                                overflowY: 'auto',
                            }}>
                                <EquipmentRosterPanel
                                    playerEquipmentRoster={playerEquipmentRoster}
                                    allowedEquipmentTypes={activeOverlayShip.allowedEquipmentTypes}
                                    SwapFunctionCallback={handleEquipmentChange}
                                    handleEquipmentLockCallback={handleEquipmentLockCallback}
                                />
                            </div>
                        )}
                    </div>
                    {activeOverlayShip != null && isHangarModalOpen && (
                        <div>
                            <ShipHangarExpansionModal
                                shipData={activeOverlayShip}
                                isSubmitting={isExpandingHangar}
                                onClose={() => setIsHangarModalOpen(false)}
                                onSave={handleHangarModification}
                            />
                        </div>
                    )
                    }
                    {activeOverlayShip != null && isPlaneAllocationModalOpen && (
                        <div>
                            <ShipPlaneAllocationModal
                                shipData={activeOverlayShip}
                                onClose={() => setIsPlaneAllocationModalOpen(false)}
                                onSave={handleAircraftAllocation}
                            />
                        </div>
                    )
                    }
                </div>
            </div>
        </>
    );
};


// import { useDrag, useDrop } from 'react-dnd';
// import { DndProvider } from 'react-dnd';
// import { HTML5Backend } from 'react-dnd-html5-backend';

// // Unique item type identifier for React DnD
// export const ItemTypes = {
//     EQUIPMENT_SLOT: 'EQUIPMENT_SLOT',
// };

// interface DragItem {
//     slotIndex: number;
//     equipmentData: any;
// }

// interface DraggableEquipmentSlotProps {
//     index: number;
//     equipmentData: any;
//     isSlotUsable: boolean;
//     isClickable: boolean;
//     showPlaneAllocation: boolean;
//     onSlotClick: (index: number) => void;
//     onSwapSlots: (fromIndex: number, toIndex: number) => void;
//     onUnequipSlot: (slotIndex: number) => void;
//     onModifyPlaneAllocation?: () => void;
// }

// const DraggableEquipmentSlot: React.FC<DraggableEquipmentSlotProps> = ({
//     index,
//     equipmentData,
//     isSlotUsable,
//     isClickable,
//     showPlaneAllocation,
//     onSlotClick,
//     onSwapSlots,
//     onUnequipSlot,
//     onModifyPlaneAllocation
// }) => {
//     const ref = useRef<HTMLDivElement>(null);

//     // Check for a property that ONLY exists if an item is actually equipped.
//     const isOccupied = Boolean(equipmentData && equipmentData.equipmentId);

//     // 1. Drop Hook
//     const [{ isOver }, drop] = useDrop<DragItem, { handled: boolean }, { isOver: boolean }>({
//         accept: ItemTypes.EQUIPMENT_SLOT,
//         canDrop: () => isSlotUsable, 
//         drop: (draggedItem) => {
//             const sourceIndex = draggedItem.slotIndex;
//             const targetIndex = index;

//             if (sourceIndex === targetIndex) {
//                 return { handled: true };
//             }

//             // Now correctly checks if the TARGET actually has an item inside the object
//             if (isOccupied) {
//                 onSwapSlots(sourceIndex, targetIndex);
//             }

//             return { handled: true };
//         },
//         collect: (monitor) => ({
//             isOver: monitor.isOver(),
//         }),
//     });

//     // 2. Drag Hook
//     const [{ isDragging }, drag] = useDrag({
//         type: ItemTypes.EQUIPMENT_SLOT,
//         item: (): DragItem => ({
//             slotIndex: index,
//             equipmentData,
//         }),
//         // Now correctly prevents dragging if the slot object doesn't contain an item
//         canDrag: () => isSlotUsable && isOccupied,
//         end: (item, monitor) => {
//             const dropResult = monitor.getDropResult<{ handled: boolean }>();

//             if (!monitor.didDrop() || !dropResult?.handled) {
//                 onUnequipSlot(item.slotIndex);
//             }
//         },
//         collect: (monitor) => ({
//             isDragging: monitor.isDragging(),
//         }),
//     });

//     // Connect drag and drop handlers to the outer container
//     drag(drop(ref));

//     return (
//         <div
//             ref={ref}
//             style={{
//                 opacity: isDragging ? 0.35 : 1,
//                 outline: isOver ? '2px dashed var(--accent-color, #3b82f6)' : 'none',
//                 borderRadius: '4px',
//                 transition: 'opacity 0.15s ease, outline 0.15s ease',
//                 cursor: isSlotUsable && equipmentData ? 'grab' : 'default',
//             }}
//         >
//             <EquipmentSlot
//                 equipmentData={equipmentData}
//                 isSlotUsable={isSlotUsable}
//                 isClickable={isClickable}
//                 showPlaneAllocation={showPlaneAllocation}
//                 onSlotClick={() => onSlotClick(index)}
//                 modifyPlaneAllocationCallback={onModifyPlaneAllocation}
//             />
//         </div>
//     );
// };


// // --- Subcomponent: Individual Equipment Row ---
// interface EquipmentCardProps {
//     equipment: RosterEquipment | null;
//     isCompatible?: boolean; // <-- Added compatibility prop
//     handleSelect: any;
//     handleLock: (equipmentId: number) => void;
// }



// export const EquipmentCard = ({
//     equipment,
//     isCompatible = true,
//     handleSelect,
//     handleLock,
// }: EquipmentCardProps) => {
//     const [isLockHovered, setIsLockHovered] = useState(false);
//     const isInteractive = equipment && isCompatible;

//     const handleRowClick = () => {
//         if (equipment) {
//             handleSelect(equipment);
//         }
//     };

//     const handleLockClick = async (e: React.MouseEvent) => {
//         e.stopPropagation(); // Prevents row selection from firing when clicking the lock
//         if (!equipment) return;

//         try {
//             await handleLock(equipment.id);
//         } catch (err) {
//             console.error('Failed to toggle lock:', err);
//         }
//     };

//     const cellStyle: React.CSSProperties = {
//         verticalAlign: 'middle',
//         fontSize: '1rem',
//         fontWeight: 500,
//         lineHeight: 1.5,
//         opacity: isCompatible ? 1 : 0.45, // Dim content if incompatible
//     };

//     const sectionStyle: React.CSSProperties = {
//         display: 'flex',
//         flexDirection: 'column',
//         alignItems: 'flex-start',
//         textAlign: 'left',
//         justifyContent: 'center',
//         minWidth: 0,
//         width: '100%',
//     };

//     const truncateStyle: React.CSSProperties = {
//         whiteSpace: 'nowrap',
//         overflow: 'hidden',
//         textOverflow: 'ellipsis',
//         color: isCompatible ? 'var(--color-text)' : 'var(--color-text)',
//         width: '100%',
//         textAlign: 'left',
//     };

//     return (
//         <tr
//             onClick={handleRowClick}
//             style={{
//                 height: '10%',
//                 cursor: isInteractive ? 'pointer' : isCompatible ? 'default' : 'not-allowed',
//                 transition: 'background 0.15s ease, opacity 0.15s ease',
//                 filter: isCompatible ? 'none' : 'grayscale(0.6)', // Visual dimming effect
//                 borderTop: equipment ? '1px solid black' : '1px solid transparent',
//                 borderBottom: '1px solid black'
//             }}
//         >
//             {/* 2. Name & Upgrade Level */}
//             <td style={{ ...cellStyle, paddingLeft: '10px' }}>
//                 <div style={sectionStyle}>
//                     <span style={truncateStyle}>
//                         {equipment ? (
//                             <>
//                                 {equipment.name}
//                                 {equipment.upgradeLevel > 1 && (
//                                     <span style={{ marginLeft: '0.4rem', color: isCompatible ? '#f59e0b' : '#78350f', fontWeight: 'bold' }}>
//                                         ★{equipment.upgradeLevel}
//                                     </span>
//                                 )}
//                             </>
//                         ) : (
//                             '\u00A0'
//                         )}
//                     </span>
//                 </div>
//             </td>

//             {/* 3. Nationality */}
//             <td style={cellStyle}>
//                 <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', width: '100%' }}>
//                     {equipment && (
//                         <span style={{ color: isCompatible ? 'var(--color-text)' : 'var(--color-text-muted)', fontSize: '0.9rem', textAlign: 'center', fontWeight: 'bold' }}>
//                             {NATIONALITY_MAP[equipment.nationality as Nationality] || equipment.nationality}
//                         </span>
//                     )}
//                 </div>
//             </td>

//             {/* 4. Rarity Grade */}
//             <td style={cellStyle}>
//                 <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', width: '100%' }}>
//                     {equipment && (
//                         <span
//                             style={{
//                                 color: isCompatible ? 'var(--color-text)' : 'var(--color-text)',
//                                 fontWeight: 'bold',
//                                 fontSize: '0.9rem',
//                                 borderRadius: '4px',
//                                 textAlign: 'center',
//                             }}
//                         >
//                             {getRarityGrade(equipment.rarity)}
//                         </span>
//                     )}
//                 </div>
//             </td>

//             {/* 5. Details Popover */}
//             <td style={cellStyle}>
//                 <div style={{ ...truncateStyle, cursor: equipment ? 'help' : 'default' }}>
//                     {equipment ? renderStats(equipment) || '---' : ''}
//                 </div>
//             </td>

//             <td style={cellStyle}>
//                 {equipment != null && equipment.equippedBy != null && (
//                     <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
//                         <span style={{ color: 'cyan', width: '45px', display: 'inline-block' }}>
//                             {equipment.equippedBy.fleetNumber ? `F${equipment.equippedBy.fleetNumber}` : ''}
//                         </span>
//                         <span style={{ color: 'var(--color-text-muted)' }}>
//                             {equipment.equippedBy.name} Lvl {equipment.equippedBy.level}
//                         </span>
//                     </div>
//                 )}
//             </td>
//             {/* Lock Icon */}
//             {/* 7. Lock Cell */}
//             <td style={{ ...cellStyle, padding: 0 }}>
//                 <div
//                     onClick={handleLockClick}
//                     onMouseEnter={() => setIsLockHovered(true)}
//                     onMouseLeave={() => setIsLockHovered(false)}
//                     style={{
//                         display: 'flex',
//                         justifyContent: 'center',
//                         alignItems: 'center',
//                         cursor: equipment ? 'pointer' : 'default',
//                         padding: '0.5rem',
//                     }}
//                     title={equipment?.isLocked ? 'Click to unlock' : 'Click to lock'}
//                 >
//                     {equipment && (
//                         equipment.isLocked ? (
//                             <PadlockIcon
//                                 style={{
//                                     width: '1.25rem',
//                                     height: '1.25rem',
//                                     color: '#d244ef',
//                                 }}
//                             />
//                         ) : isLockHovered ? (
//                             /* Unlocked padlock icon on hover when item is NOT locked */
//                             <PadlockUnlockedIcon
//                                 style={{
//                                     width: '1.25rem',
//                                     height: '1.25rem',
//                                     color: '#9ca3af',
//                                     opacity: 0.8,
//                                 }}
//                             />
//                         ) : null
//                     )}
//                 </div>
//             </td>
//         </tr>
//     );
// };



// interface EquipmentRosterProps {
//     playerEquipmentRoster: RosterEquipment[];
//     allowedEquipmentTypes?: string[];
//     SwapFunctionCallback: (equipment: RosterEquipment) => void;
//     handleEquipmentLockCallback: (equipmentId: number) => void;
// }
// export const EquipmentRosterPanel: React.FC<EquipmentRosterProps> = ({ playerEquipmentRoster, allowedEquipmentTypes, SwapFunctionCallback, handleEquipmentLockCallback }) => {

//     const [activeFilter, setActiveFilter] = useState<FilterTag>('compatible');
//     const [seeEquippedItems, setSeeEquippedItems] = useState<boolean>(false)
//     const filteredRoster = useMemo(() => {
//         return filterAndSortEquipmentRoster({
//             roster: playerEquipmentRoster,
//             activeFilter,
//             seeEquippedItems,
//             allowedEquipmentTypes
//         });
//     }, [playerEquipmentRoster, activeFilter, seeEquippedItems, allowedEquipmentTypes]);

//     // Reset pagination when filter changes
//     useEffect(() => {
//         setCurrentPage(0);
//     }, [activeFilter, seeEquippedItems, allowedEquipmentTypes]);

//     const {
//         currentPage,
//         setCurrentPage,
//         totalPages,
//         paddedItems: paddedRoster,
//         handleWheelPagination,
//     } = usePagination({
//         items: filteredRoster,
//     });
//     console.log(filteredRoster)

//     const containerRef = useRef<HTMLDivElement>(null);


//     const COLUMN_WIDTHS = ['250px', '70px', '90px', '200px', '200px', '36px'];
//     return (
//         <>
//             <div className={'EquipmentRosterPanelContainer'}
//                 ref={containerRef}
//                 onWheel={handleWheelPagination}
//                 style={{
//                     position: 'fixed',
//                     top: '0',
//                     right: '0',
//                     display: 'flex',
//                     flexDirection: 'column',
//                     width: '100%',
//                     maxWidth: '900px',
//                     fontFamily: 'sans-serif',
//                     height: '100%',
//                     boxSizing: 'border-box',
//                     padding: '16px',
//                     zIndex: '1002',
//                     border: '1px solid black',
//                     borderRadius: '6px',
//                     backgroundColor: 'var(--bg-overlay)',
//                 }}
//             >
//                 <div style={{ width: '100%', flex: 1, minHeight: 0, overflow: 'hidden' }}>
//                     <table
//                         style={{
//                             width: '100%',
//                             height: '100%',
//                             borderCollapse: 'collapse',
//                             borderSpacing: '0 0.2rem',
//                             tableLayout: 'fixed',
//                         }}
//                     >
//                         <colgroup>
//                             {COLUMN_WIDTHS.map((width, idx) => (
//                                 <col key={idx} style={{ width }} />
//                             ))}
//                         </colgroup>

//                         <thead>
//                             <tr
//                                 style={{
//                                     fontSize: '0.9rem',
//                                     textTransform: 'uppercase',
//                                     fontWeight: 'bold',
//                                     letterSpacing: '0.05em',
//                                     height: '2.2rem',
//                                 }}
//                             >
//                                 <th style={{ textAlign: 'left' }}>Name</th>
//                                 <th style={{ textAlign: 'center' }}>Nation</th>
//                                 <th style={{ textAlign: 'center' }}>Rarity</th>
//                                 <th style={{ textAlign: 'left', }}>Item Details
//                                     <EquipmentFilterSelect
//                                         value={activeFilter}
//                                         onChange={setActiveFilter}
//                                     />
//                                 </th>
//                                 <th style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
//                                     <button onClick={() => setSeeEquippedItems(prev => !prev)}>
//                                         {seeEquippedItems ? "Showing Equipped Items" : "Showing Unequipped Items"}
//                                     </button>
//                                 </th>
//                             </tr>
//                         </thead>

//                         <tbody style={{ height: 'calc(100% - 2.2rem)' }}>
//                             {paddedRoster.map((item, idx) => {
//                                 const isCompatible = item
//                                     ? !allowedEquipmentTypes || allowedEquipmentTypes.includes(item.type)
//                                     : true;

//                                 return (
//                                     <EquipmentCard
//                                         key={item ? item.id : `spacer-${idx}`}
//                                         equipment={item}
//                                         isCompatible={isCompatible}
//                                         handleSelect={SwapFunctionCallback}
//                                         handleLock={handleEquipmentLockCallback}
//                                     />
//                                 );
//                             })}
//                         </tbody>
//                     </table>
//                 </div>
//             </div>
//         </>
//     )
// }

// import styles from './components/ShipInfoPanel.module.css'
// import { getRarityGrade, isAircraftEquipment, NATIONALITY_MAP, SHIP_STAT_MATRIX, } from '@deephorizon/shared'
// import { useEffectiveShipStats } from './components/useEffectiveShipStats.tsx';
// import { HealthBar } from './components/HealthBarComponent.tsx';
// import { getStatIcon } from './components/IconMatrix.ts';
// import { StarRating } from './components/StarRatingComponent.tsx';
// // import { EquipmentSlot } from './components/ShipInfoPanel.tsx';
// import { renderStats } from './AssemblyGantry/EquipmentTooltip.tsx';
// import { PadlockIcon, PadlockUnlockedIcon } from './components/PadlockIcon.tsx';

// interface RefitShipInfoPanelProps {
//     shipData: PlayerRosterEntry | null,
//     onSlotClickCallback: (slotIndex: number) => void;
//     onSwapEquipmentCallback: (slotIndex: number, equipmentId: number) => void;
//     isUpdating?: boolean; // Passed from mutation.isPending
//     onOpenHangarExpansionModal?: () => void;
//     onOpenPlaneAllocationModal?: () => void;
//     onUnequipSlotCallback: (slotIndex: number) => void;
// }

// export const RefitShipInfoPanel: React.FC<RefitShipInfoPanelProps> = ({
//     shipData,
//     onSlotClickCallback,
//     onSwapEquipmentCallback,
//     isUpdating = false,
//     onOpenHangarExpansionModal,
//     onOpenPlaneAllocationModal,
//     onUnequipSlotCallback
// }) => {
//     console.log("This is RefitShipInfoPanel:", shipData)

//     const [imageError, setImageError] = useState(false);
//     const { effectiveStats, effectiveSpeed, effectiveRange, equipmentBonuses } = useEffectiveShipStats(shipData);
//     // console.log(effectiveSpeed)

//     if (!shipData) {
//         return (
//             <div
//                 style={{
//                     zIndex: '1001',
//                     position: 'fixed',
//                     top: '0',
//                     right: '0',
//                     width: '900px',
//                     height: '100%',
//                     display: 'flex',
//                     background: 'var(--bg-overlay)',
//                     margin: 0,
//                     padding: '24px',
//                     boxSizing: 'border-box',
//                     gap: '24px',
//                     border: '1px solid black',
//                     borderRadius: '6px',
//                     backgroundColor: 'var(--bg-overlay)',
//                 }}
//             >
//                 <h1 style={{ color: 'var(--color-text, #0f172a)' }}>There is no active ship data.</h1>
//             </div>
//         );
//     }

//     return (
//         <DndProvider backend={HTML5Backend}>
//             <div
//                 style={{
//                     zIndex: '1001',
//                     position: 'fixed',
//                     top: '0',
//                     right: '0',
//                     width: '900px',
//                     height: '100%',
//                     display: 'flex',
//                     background: 'var(--bg-overlay)',
//                     margin: 0,
//                     padding: '24px',
//                     boxSizing: 'border-box',
//                     gap: '24px',
//                     border: '1px solid black',
//                     borderRadius: '6px',
//                     backgroundColor: 'var(--bg-overlay)',
//                 }}
//             >
//                 {/* ================= LEFT COLUMN: Metadata, Stats & Equipment ================= */}
//                 <div
//                     style={{
//                         flex: '1',
//                         display: 'flex',
//                         flexDirection: 'column',
//                         gap: '16px',
//                         overflowY: 'auto',
//                         paddingRight: '8px',
//                     }}
//                 >
//                     {/* Header */}
//                     <div className={'RefitShipInfoPanelHeader'} style={{ width: '100%', display: 'flex', flexDirection: 'column' }}>
//                         <div
//                             className={'RefitShipInfoPanelHeaderGrid'}
//                             style={{
//                                 display: 'grid',
//                                 gridTemplateColumns: '1fr 1fr',
//                                 gap: '8px',
//                                 alignItems: 'center',
//                                 width: '100%',
//                             }}
//                         >
//                             <label className={'RefitShipInfoPanelShipNameLabel'} style={{ fontWeight: 'bold', fontSize: '1.2rem', gridColumn: 'span 2' }}>
//                                 {shipData.name}
//                             </label>
//                             <label className={'RefitShipInfoPanelNationalityLabel'} style={{ fontSize: '0.9rem', opacity: 0.8 }}>
//                                 {shipData.nationality}
//                             </label>
//                             <label className={'RefitShipInfoPanelLevelLabel'} style={{ fontSize: '0.9rem', textAlign: 'right' }}>
//                                 Level {shipData.level}
//                             </label>
//                             <div className={'RefitShipInfoPanelHealthBar'} style={{ gridColumn: 'span 2', display: 'flex', flexDirection: 'column', gap: '4px' }}>
//                                 <div className={'RefitShipInfoPanelHealthBarLabel'} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
//                                     <span>HP</span>
//                                     <span>
//                                         {shipData.currentHp}/{shipData.maxHp}
//                                     </span>
//                                 </div>
//                                 <HealthBar currentHp={shipData.currentHp} maxHp={shipData.maxHp} height={15} showText={false} />
//                             </div>
//                             <div className={'RefitShipInfoPanelLimitBreak'} style={{ gridColumn: 'span 2', display: 'flex', alignItems: 'center', gap: '6px' }}>
//                                 <label style={{ fontSize: '0.85rem' }}>Limit Break:</label>
//                                 <StarRating rating={5} />
//                             </div>
//                         </div>
//                     </div>

//                     {/* Draggable Equipment Slots with Loading Overlay */}
//                     <div
//                         className={'RefitShipInfoPanelEquipmentSlotsContainer'}
//                         style={{
//                             width: '100%',
//                             display: 'flex',
//                             flexDirection: 'column',
//                             gap: '8px',
//                             position: 'relative',
//                             pointerEvents: isUpdating ? 'none' : 'auto', // Disable drag & click events while updating
//                         }}
//                     >
//                         {/* Loading Spinner Overlay */}
//                         {isUpdating && (
//                             <div
//                                 style={{
//                                     position: 'absolute',
//                                     inset: 0,
//                                     backgroundColor: 'rgba(0, 0, 0, 0.4)',
//                                     backdropFilter: 'blur(2px)',
//                                     borderRadius: '6px',
//                                     display: 'flex',
//                                     alignItems: 'center',
//                                     justifyContent: 'center',
//                                     zIndex: 10,
//                                 }}
//                             >
//                                 <div
//                                     style={{
//                                         width: '28px',
//                                         height: '28px',
//                                         border: '3px solid rgba(255, 255, 255, 0.3)',
//                                         borderTop: '3px solid #ffffff',
//                                         borderRadius: '50%',
//                                         animation: 'spin 0.8s linear infinite',
//                                     }}
//                                 />
//                                 <style>
//                                     {`
//                                             @keyframes spin {
//                                             0% { transform: rotate(0deg); }
//                                             100% { transform: rotate(360deg); }
//                                             }
//                                         `}
//                                 </style>
//                             </div>
//                         )}
//                         {(() => {
//                             // Determine the split point between unlocked and locked slots
//                             const unlockedCount = Math.min(shipData?.slotCount ?? 0, 6);
//                             const lockedCount = 6 - unlockedCount;

//                             return (
//                                 <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', width: '100%' }}>

//                                     {/* Unlocked Slots + Remove All Sidebar */}
//                                     {unlockedCount > 0 && (
//                                         <div style={{ display: 'flex', flexDirection: 'row', gap: '8px', width: '100%' }}>
//                                             <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px' }}>
//                                                 {Array.from({ length: unlockedCount }).map((_, index) => {
//                                                     const slot = shipData?.equipment?.find((s: any) => s.slotIndex === index);
//                                                     return (
//                                                         <DraggableEquipmentSlot
//                                                             key={index}
//                                                             index={index}
//                                                             equipmentData={slot ?? null}
//                                                             isSlotUsable={true}
//                                                             isClickable={!isUpdating}
//                                                             showPlaneAllocation={true}
//                                                             onSlotClick={onSlotClickCallback}
//                                                             onSwapSlots={onSwapEquipmentCallback}
//                                                             onUnequipSlot={onUnequipSlotCallback}
//                                                             onModifyPlaneAllocation={onOpenPlaneAllocationModal}
//                                                         />
//                                                     );
//                                                 })}
//                                             </div>

//                                             {/* Dynamic Sidebar - spans only the height of the unlocked flex container */}
//                                             <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '24px', paddingBottom: '4px' }}>
//                                                 <div style={{ flex: 1, width: '2px', backgroundColor: 'rgba(255, 255, 255, 0.2)', marginBottom: '6px' }} />
//                                                 <button
//                                                     onClick={() => console.log('Stub: Unequip ALL equipment')}
//                                                     style={{
//                                                         background: 'transparent',
//                                                         border: '1px solid rgba(255, 255, 255, 0.4)',
//                                                         color: 'var(--color-text, #fff)',
//                                                         borderRadius: '4px',
//                                                         width: '24px',
//                                                         height: '24px',
//                                                         display: 'flex',
//                                                         alignItems: 'center',
//                                                         justifyContent: 'center',
//                                                         cursor: 'pointer',
//                                                         fontSize: '0.8rem'
//                                                     }}
//                                                     title="Unequip All"
//                                                 >
//                                                     ✕
//                                                 </button>
//                                             </div>
//                                         </div>
//                                     )}

//                                     {/* Locked Slots */}
//                                     {lockedCount > 0 && (
//                                         <div style={{ display: 'flex', flexDirection: 'row', gap: '8px', width: '100%' }}>
//                                             <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px' }}>
//                                                 {Array.from({ length: lockedCount - 1 }).map((_, i) => {
//                                                     const index = unlockedCount + i;
//                                                     const slot = shipData?.equipment?.find((s: any) => s.slotIndex === index);
//                                                     return (
//                                                         <DraggableEquipmentSlot
//                                                             key={index}
//                                                             index={index}
//                                                             equipmentData={slot ?? null}
//                                                             isSlotUsable={false}
//                                                             isClickable={false}
//                                                             showPlaneAllocation={true}
//                                                             onSlotClick={onSlotClickCallback}
//                                                             onSwapSlots={onSwapEquipmentCallback}
//                                                             onUnequipSlot={(slotIndex) => console.log('Stub: Unequip slot', slotIndex)}
//                                                         />
//                                                     );
//                                                 })}
//                                             </div>
//                                             {/* Invisible spacer to maintain perfect width alignment with the row above */}
//                                             <div style={{ width: '24px' }} />
//                                         </div>
//                                     )}
//                                 </div>
//                             );
//                         })()}
//                     </div>

//                     {/* Basic Stats Container */}
//                     <div className={'RefitShipInfoPanelBasicStatsContainer'} style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '8px' }}>
//                         <div
//                             className={'RefitShipInfoPanelBasicStats'}
//                             style={{
//                                 display: 'grid',
//                                 gridTemplateColumns: 'max-content auto max-content auto',
//                                 gap: '4px 16px',
//                                 alignItems: 'center',
//                                 width: '100%',
//                             }}
//                         >
//                             {(() => {
//                                 const allStats = [
//                                     ...SHIP_STAT_MATRIX.map(({ baseKey, abbreviation }) => {
//                                         const currentStatKey = `current${baseKey.charAt(0).toUpperCase()}${baseKey.slice(1)}`;
//                                         return {
//                                             key: baseKey,
//                                             label: abbreviation,
//                                             value: effectiveStats[currentStatKey] ?? 0,
//                                             icon: getStatIcon(baseKey),
//                                         };
//                                     }),
//                                     {
//                                         key: 'airplaneCount',
//                                         label: 'Aircraft',
//                                         value: shipData?.maxAirplaneCount ?? 0,
//                                         icon: getStatIcon('airplaneCount'),
//                                         // Added properties for step 3
//                                         isClickable: (shipData?.maxAirplaneCount ?? 0) > 0,
//                                         onClick: () => { console.log('Stub: Plane allocation clicked'), onOpenHangarExpansionModal },
//                                         valueColor: 'var(--color-airplane-highlight, lightblue)'
//                                     },
//                                     {
//                                         key: 'speed',
//                                         label: 'Speed',
//                                         value: effectiveSpeed ?? shipData?.speed,
//                                         icon: getStatIcon('speed'),
//                                     },
//                                     {
//                                         key: 'range',
//                                         label: 'Range',
//                                         value: effectiveRange ?? shipData?.range,
//                                         icon: getStatIcon('range'),
//                                     },
//                                 ];

//                                 // Added destructuring for the new custom properties
//                                 return allStats.map(({ key, label, value, icon: StatIcon, isClickable, onClick, valueColor }: any) => (
//                                     <React.Fragment key={key}>
//                                         <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginRight: 'auto' }}>
//                                             {StatIcon && <StatIcon className={StatIcon} size={20} />}
//                                             <span className={'StatLabel'}>{label}</span>
//                                         </div>
//                                         <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
//                                             <span
//                                                 onClick={isClickable ? onClick : undefined}
//                                                 style={{
//                                                     color: isClickable && valueColor ? valueColor : 'inherit',
//                                                     cursor: isClickable ? 'pointer' : 'inherit',
//                                                     textDecoration: isClickable ? 'underline' : 'none',
//                                                     transition: 'color 0.15s ease' // Optional: smooth transition if it updates dynamically
//                                                 }}
//                                             >
//                                                 {value}
//                                             </span>
//                                         </div>
//                                     </React.Fragment>
//                                 ));
//                             })()}
//                         </div>
//                     </div>

//                     <div className={'RefitShipInfoPanelEquipmentSlotsContainer'} style={{ width: '100%', display: 'flex', flexDirection: 'row', gap: '8px', justifyContent: 'center' }}>
//                         <button>Modernize</button>
//                         <button>Limit Break</button>
//                     </div>
//                 </div>

//                 {/* ================= RIGHT COLUMN: Large Image & Class Banner ================= */}
//                 <div
//                     style={{
//                         flex: '1.2',
//                         height: '100%',
//                         display: 'flex',
//                         alignItems: 'center',
//                         justifyContent: 'center',
//                         position: 'relative',
//                         borderRadius: '8px',
//                         overflow: 'hidden',
//                         backgroundColor: 'rgba(203, 213, 225, 0.2)',
//                     }}
//                 >
//                     {shipData.imageUrl && !imageError ? (
//                         <img
//                             src={shipData.imageUrl}
//                             alt="Ship Artwork"
//                             onError={() => setImageError(true)}
//                             style={{ width: '100%', height: '100%', objectFit: 'cover' }}
//                         />
//                     ) : null}
//                     {/* Ship Class Banner (Overlapping bottom-left of the image) */}
//                     <div
//                         style={{
//                             position: 'absolute',
//                             bottom: '16px',
//                             left: '16px',
//                             backgroundColor: 'rgba(0, 0, 0, 0.75)',
//                             color: '#ffffff',
//                             padding: '8px 16px',
//                             borderRadius: '4px',
//                             fontSize: '0.9rem',
//                             fontWeight: 'bold',
//                             letterSpacing: '0.5px',
//                             backdropFilter: 'blur(4px)',
//                             border: '1px solid rgba(255, 255, 255, 0.15)',
//                             boxShadow: '0 4px 6px rgba(0, 0, 0, 0.3)',
//                         }}
//                     >
//                         {formatShipType(shipData.shipType)}
//                     </div>
//                 </div>
//             </div>
//         </DndProvider>
//     );
// };



// interface ShipPlaneAllocationModalProps {
//     shipData: PlayerRosterEntry,
//     onClose: any,
//     onSave: (updatedAllocations: Record<number, number>) => void;
// }

// export const ShipPlaneAllocationModal: React.FC<ShipPlaneAllocationModalProps> = ({
//     shipData,
//     onClose,
//     onSave,
// }) => {
//     // Single source of truth for total available aircraft capacity
//     const totalCapacity = shipData.maxAirplaneCount ?? 0;
//     // Bound the unlocked slot count to a maximum of 6 slots
//     const unlockedCount = Math.min(shipData.slotCount ?? 0, 6);

//     // Local state tracking slotIndex -> planesAllocated mapping
//     const [allocations, setAllocations] = useState<Record<number, number>>(() => {
//         const initialMap: Record<number, number> = {};
//         for (let i = 0; i < unlockedCount; i++) {
//             // Coalesce undefined to null so types match FlattenedEquipmentSlot | null
//             const slot = shipData.equipment?.find((s) => s.slotIndex === i) ?? null;
//             initialMap[i] = slot?.planesAllocated ?? 0;
//         }
//         return initialMap;
//     });

//     // Toggle state indicating whether auto-balance mode is active
//     const [isAutoBalanced, setIsAutoBalanced] = useState<boolean>(false);
//     // Cached snapshot of manual allocations prior to enabling auto-balance
//     const [manualSnapshot, setManualSnapshot] = useState<Record<number, number>>(allocations);

//     // Compute total allocated planes across all slots and calculate remaining headroom
//     const currentTotalAllocated = Object.values(allocations).reduce((sum, val) => sum + val, 0);
//     const unassignedCapacity = totalCapacity - currentTotalAllocated;

//     // Dynamically enforce total capacity limit when shifting sliders
//     const handleAllocationChange = (changedSlotIndex: number, rawValue: number) => {
//         // Disengage auto-balance toggle if the user makes a manual tweak
//         if (isAutoBalanced) {
//             setIsAutoBalanced(false);
//         }

//         const targetVal = Math.max(0, Math.floor(rawValue));
//         const currentVal = allocations[changedSlotIndex] ?? 0;

//         if (targetVal === currentVal) return;

//         const updated = { ...allocations };

//         if (targetVal > currentVal) {
//             // Increasing slot allocation
//             let needed = targetVal - currentVal;

//             // 1. Consume unassigned capacity first
//             const takeFromUnassigned = Math.min(needed, unassignedCapacity);
//             needed -= takeFromUnassigned;

//             // 2. If unassigned capacity is insufficient, draw from other slots starting from the bottom
//             if (needed > 0) {
//                 for (let i = unlockedCount - 1; i >= 0; i--) {
//                     if (i === changedSlotIndex) continue;
//                     const availableInOther = updated[i] ?? 0;
//                     const canTake = Math.min(needed, availableInOther);

//                     updated[i] -= canTake;
//                     needed -= canTake;

//                     if (needed === 0) break;
//                 }
//             }

//             // Cap the target slot to whatever capacity was successfully freed up
//             updated[changedSlotIndex] = targetVal - needed;
//         } else {
//             // Decreasing allocation safely reclaims unassigned capacity
//             updated[changedSlotIndex] = targetVal;
//         }

//         setAllocations(updated);
//     };

//     // Calculate equal plane distribution across equipment slots
//     const computeBalancedAllocations = (): Record<number, number> => {
//         const aircraftSlots: number[] = [];

//         // Identify slots currently holding aircraft equipment
//         for (let i = 0; i < unlockedCount; i++) {
//             const slot = shipData.equipment?.find((s) => s.slotIndex === i) ?? null;
//             if (isAircraftEquipment(slot)) {
//                 aircraftSlots.push(i);
//             }
//         }

//         const newAllocations: Record<number, number> = {};
//         // Fall back to all unlocked slots if no actual aircraft are equipped
//         const targetSlots = aircraftSlots.length > 0
//             ? aircraftSlots
//             : Array.from({ length: unlockedCount }, (_, i) => i);

//         const perSlot = Math.floor(totalCapacity / targetSlots.length);
//         let remainder = totalCapacity % targetSlots.length;

//         for (let i = 0; i < unlockedCount; i++) {
//             if (targetSlots.includes(i)) {
//                 newAllocations[i] = perSlot + (remainder > 0 ? 1 : 0);
//                 if (remainder > 0) remainder--;
//             } else {
//                 newAllocations[i] = 0;
//             }
//         }

//         return newAllocations;
//     };

//     // Toggle auto-balance on and off while preserving manual setup
//     const handleToggleAutoBalance = () => {
//         if (isAutoBalanced) {
//             // Turning OFF: Restore custom allocations snapshot
//             setAllocations(manualSnapshot);
//             setIsAutoBalanced(false);
//         } else {
//             // Turning ON: Snapshot manual allocations, then calculate balanced distribution
//             setManualSnapshot(allocations);
//             setAllocations(computeBalancedAllocations());
//             setIsAutoBalanced(true);
//         }
//     };

//     return (
//         <div style={{
//             position: 'fixed',
//             inset: 0,
//             zIndex: 2000,
//             display: 'flex',
//             alignItems: 'center',
//             justifyContent: 'center',
//             backgroundColor: 'rgba(0, 0, 0, 0.65)',
//             backdropFilter: 'blur(4px)',
//         }}>
//             <div style={{
//                 width: '480px',
//                 backgroundColor: 'var(--bg-overlay, #1e293b)',
//                 border: '1px solid rgba(255, 255, 255, 0.15)',
//                 borderRadius: '8px',
//                 padding: '24px',
//                 color: 'var(--color-text, #f8fafc)',
//                 boxShadow: '0 10px 25px rgba(0, 0, 0, 0.5)',
//                 display: 'flex',
//                 flexDirection: 'column',
//                 gap: '16px',
//             }}>
//                 {/* Modal Header & Auto-Balance Toggle Button */}
//                 <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
//                     <h3 style={{ margin: 0, fontSize: '1.2rem' }}>Aircraft Allocation</h3>

//                     <button
//                         type="button"
//                         onClick={handleToggleAutoBalance}
//                         style={{
//                             padding: '6px 12px',
//                             fontSize: '0.8rem',
//                             fontWeight: 600,
//                             borderRadius: '20px',
//                             border: isAutoBalanced
//                                 ? '1px solid #38bdf8'
//                                 : '1px solid rgba(255, 255, 255, 0.2)',
//                             backgroundColor: isAutoBalanced
//                                 ? '#0284c7'
//                                 : 'rgba(255, 255, 255, 0.06)',
//                             color: isAutoBalanced ? '#ffffff' : '#94a3b8',
//                             cursor: 'pointer',
//                             display: 'flex',
//                             alignItems: 'center',
//                             gap: '6px',
//                             transition: 'all 0.15s ease-in-out',
//                         }}
//                     >
//                         <span style={{
//                             width: '8px',
//                             height: '8px',
//                             borderRadius: '50%',
//                             backgroundColor: isAutoBalanced ? '#4ade80' : '#64748b',
//                             display: 'inline-block',
//                         }} />
//                         {isAutoBalanced ? 'Auto-Balanced ON' : 'Auto-Balance Aircraft'}
//                     </button>
//                 </div>

//                 {/* Capacity & Unassigned Readout Header */}
//                 <div style={{
//                     display: 'flex',
//                     justifyContent: 'space-between',
//                     padding: '8px 12px',
//                     borderRadius: '6px',
//                     backgroundColor: 'rgba(0, 0, 0, 0.25)',
//                     fontSize: '0.9rem',
//                 }}>
//                     <span>Total Hangar Capacity: <strong>{totalCapacity}</strong></span>
//                     <span style={{ color: unassignedCapacity === 0 ? '#4ade80' : 'inherit' }}>
//                         Unassigned: <strong>{unassignedCapacity}</strong>
//                     </span>
//                 </div>

//                 {/* Unlocked Equipment Slots Allocation List */}
//                 <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '320px', overflowY: 'auto' }}>
//                     {Array.from({ length: unlockedCount }).map((_, index) => {
//                         const slot = shipData.equipment?.find((s) => s.slotIndex === index) ?? null;
//                         const isPlane = isAircraftEquipment(slot);
//                         const assignedValue = allocations[index] ?? 0;

//                         return (
//                             <div
//                                 key={index}
//                                 style={{
//                                     display: 'flex',
//                                     alignItems: 'center',
//                                     gap: '12px',
//                                     padding: '8px 12px',
//                                     borderRadius: '6px',
//                                     backgroundColor: 'rgba(255, 255, 255, 0.04)',
//                                     border: isPlane
//                                         ? '1px solid rgba(56, 189, 248, 0.3)'
//                                         : '1px solid rgba(255, 255, 255, 0.08)',
//                                 }}
//                             >
//                                 {/* Slot Identifier and Equipped Template Name */}
//                                 <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '2px' }}>
//                                     <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>Slot {index + 1}</span>
//                                     <span style={{
//                                         fontSize: '0.85rem',
//                                         whiteSpace: 'nowrap',
//                                         overflow: 'hidden',
//                                         textOverflow: 'ellipsis',
//                                         color: slot?.template ? 'inherit' : '#64748b',
//                                     }}>
//                                         {slot?.template?.name ?? 'Empty Slot'}
//                                     </span>
//                                 </div>

//                                 {/* Slider and Numeric Allocation Inputs */}
//                                 <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
//                                     <input
//                                         type="range"
//                                         min={0}
//                                         max={totalCapacity}
//                                         value={assignedValue}
//                                         onChange={(e) => handleAllocationChange(index, Number(e.target.value))}
//                                         style={{ width: '90px', cursor: 'pointer' }}
//                                     />
//                                     <input
//                                         type="number"
//                                         min={0}
//                                         max={totalCapacity}
//                                         value={assignedValue}
//                                         onChange={(e) => handleAllocationChange(index, Number(e.target.value))}
//                                         style={{
//                                             width: '50px',
//                                             padding: '4px',
//                                             borderRadius: '4px',
//                                             border: '1px solid rgba(255, 255, 255, 0.2)',
//                                             backgroundColor: 'rgba(0, 0, 0, 0.3)',
//                                             color: '#ffffff',
//                                             textAlign: 'center',
//                                             fontSize: '0.85rem',
//                                         }}
//                                     />
//                                 </div>
//                             </div>
//                         );
//                     })}
//                 </div>

//                 {/* Modal Footer Controls */}
//                 <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
//                     <button
//                         onClick={onClose}
//                         style={{
//                             padding: '6px 14px',
//                             borderRadius: '4px',
//                             border: '1px solid rgba(255, 255, 255, 0.2)',
//                             background: 'transparent',
//                             color: 'inherit',
//                             cursor: 'pointer',
//                         }}
//                     >
//                         Cancel
//                     </button>
//                     <button
//                         onClick={() => onSave(allocations)}
//                         style={{
//                             padding: '6px 14px',
//                             borderRadius: '4px',
//                             border: 'none',
//                             backgroundColor: '#3b82f6',
//                             color: '#ffffff',
//                             fontWeight: 'bold',
//                             cursor: 'pointer',
//                         }}
//                     >
//                         Save Allocation
//                     </button>
//                 </div>
//             </div>
//         </div>
//     );
// };


// interface ShipHangarExpansionModalProps {
//     shipData: PlayerRosterEntry,
//     isSubmitting?: boolean,
//     onClose: any,
//     onSave: () => void;
// }
// import { getHangarExpansionRule } from '@deephorizon/shared'; // Adjust path as needed
// import { usePagination } from './AssemblyGantry/hooks/useTablePagination.ts';
// import { type FilterTag, EquipmentFilterSelect } from './EquipmentFilterSelect.tsx';
// import { EquipmentSlot } from './components/EquipmentSlot.tsx';

// export const ShipHangarExpansionModal: React.FC<ShipHangarExpansionModalProps> = ({
//     shipData,
//     isSubmitting,
//     onClose,
//     onSave
// }) => {
//     const expansionRule = getHangarExpansionRule(
//         shipData.shipType,
//         shipData.maxAirplaneCount ?? 0);

//     return (
//         <div style={{
//             position: 'fixed',
//             inset: 0,
//             zIndex: 2000,
//             display: 'flex',
//             alignItems: 'center',
//             justifyContent: 'center',
//             backgroundColor: 'rgba(0, 0, 0, 0.6)',
//             backdropFilter: 'blur(4px)',
//         }}>
//             <div style={{
//                 width: '400px',
//                 backgroundColor: 'var(--bg-overlay, #1e293b)',
//                 border: '1px solid rgba(255, 255, 255, 0.15)',
//                 borderRadius: '8px',
//                 padding: '20px',
//                 color: 'var(--color-text, #f8fafc)',
//                 boxShadow: '0 10px 25px rgba(0, 0, 0, 0.5)',
//                 display: 'flex',
//                 flexDirection: 'column',
//                 gap: '16px',
//             }}>
//                 <h3 style={{ margin: 0, fontSize: '1.15rem' }}>Hangar Expansion</h3>

//                 {!expansionRule ? (
//                     <div style={{ color: '#94a3b8', fontSize: '0.9rem', textAlign: 'center', padding: '12px 0' }}>
//                         This ship cannot undergo hangar expansion as it has no base aircraft capacity.
//                     </div>
//                 ) : (
//                     <>
//                         <div style={{ fontSize: '0.9rem', lineHeight: '1.4' }}>
//                             Expand hangar capacity for <strong>{shipData.name}</strong>?
//                             <div style={{ marginTop: '8px', color: 'var(--color-airplane-highlight, lightblue)' }}>
//                                 Airplane Capacity: {shipData.maxAirplaneCount} ➔ {shipData.maxAirplaneCount + expansionRule.planesGranted} (+{expansionRule.planesGranted})
//                             </div>
//                         </div>

//                         {/* Resource Costs List */}
//                         <div style={{
//                             backgroundColor: 'rgba(0, 0, 0, 0.25)',
//                             padding: '12px',
//                             borderRadius: '6px',
//                             display: 'flex',
//                             flexDirection: 'column',
//                             gap: '6px',
//                         }}>
//                             <span style={{ fontSize: '0.8rem', opacity: 0.7, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
//                                 Required Resources
//                             </span>
//                             {expansionRule.costs.map((cost, idx) => (
//                                 <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
//                                     <span style={{ textTransform: 'capitalize' }}>{cost.resource.replace(/_/g, ' ')}</span>
//                                     <span style={{ fontWeight: 'bold' }}>x{cost.amount}</span>
//                                 </div>
//                             ))}
//                         </div>
//                     </>
//                 )}

//                 {/* Actions */}
//                 <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
//                     <button
//                         onClick={onClose}
//                         style={{
//                             padding: '6px 14px',
//                             borderRadius: '4px',
//                             border: '1px solid rgba(255, 255, 255, 0.2)',
//                             background: 'transparent',
//                             color: 'inherit',
//                             cursor: 'pointer',
//                         }}
//                     >
//                         Cancel
//                     </button>
//                     {expansionRule && (
//                         <button
//                             onClick={onSave}
//                             disabled={isSubmitting}
//                             style={{
//                                 padding: '6px 14px',
//                                 borderRadius: '4px',
//                                 border: 'none',
//                                 backgroundColor: '#3b82f6',
//                                 color: '#ffffff',
//                                 fontWeight: 'bold',
//                                 cursor: 'pointer',
//                                 opacity: isSubmitting ? 0.6 : 1
//                             }}
//                         >
//                             {isSubmitting ? 'Expanding...' : 'Confirm Expansion'}
//                         </button>
//                     )}
//                 </div>
//             </div>
//         </div>
//     );
// };

export const formatShipType = (type?: string | null): string => {
    if (!type) return 'Unknown Class';

    return type
        .split('_')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
        .join(' ');
};