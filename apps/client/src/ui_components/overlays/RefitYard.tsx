import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { EquipmentData, EquipmentStatsMap, EquipmentTag, FleetConfig, Nationality, PlayerRoster, PlayerRosterEntry, RosterEquipment } from '@deephorizon/shared';
import { HorizontalFleetSelectorWheel } from './components/HorizontalFleetSelectorWheel';
import { usePagination } from './AssemblyGantry/hooks/useTablePagination';
import { fetchPlayerEquipmentRoster, filterAndSortEquipmentRoster } from './AssemblyGantry/hooks/useEquipmentRoster';

import { EquipmentFilterSelect, type FilterTag } from './EquipmentFilterSelect.tsx';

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
    // --- Local UI State ---
    const [currentFleetIndex, setCurrentFleetIndex] = useState<number>(0);
    const [currentSlotIndex, setCurrentSlotIndex] = useState<number | null>(null);
    const [activeOverlayEquipment, setActiveOverlayEquipment] = useState<boolean>(false);
    const [activeShipId, setActiveShipId] = useState<number | null>(null);

    // --- Queries ---
    const { data: playerEquipmentRoster = [] } = useQuery({
        queryKey: ['playerEquipmentRoster'],
        queryFn: () => fetchPlayerEquipmentRoster(apiUrl, true),
    });

    const { data: unlockedFleetCount = 1 } = useQuery({
        queryKey: ['playerFleetSlots', apiUrl],
        queryFn: async () => {
            const res = await fetch(`${apiUrl}/api/player/get-player-fleet-slots`, { credentials: 'include' });
            if (!res.ok) throw new Error('Failed to fetch fleet slot data');
            const data = await res.json();
            return data?.success ? (data.data as number) : 1;
        },
    });
    // Fetch Fleets and Player Roster Data via TanStack Query
    const { 
        data: fleetsData,
        isPending: isFleetsLoading,
         isFetching: isFleetsFetching,
        error: fetchError
        } = useQuery({
        queryKey: ['playerFleetsData', apiUrl],
        queryFn: async () => {
            const res = await fetch(`${apiUrl}/api/player/get-player-allowed-fleets`, { credentials: 'include' });
            if (!res.ok) throw new Error('Failed to fetch ships');
            const data = await res.json();

            if (data?.success) {
                const safeFleets = Array.isArray(data.data?.fleets) ? data.data.fleets : (data.fleets || []);
                const safeRoster = Array.isArray(data.data?.roster) ? data.data.roster : (data.roster || []);
                return { fleets: safeFleets, roster: safeRoster };
            }
            throw new Error(data?.message || 'Invalid API response');
        },
    });

    // --- Derived State ---
    const fleets = fleetsData?.fleets || [];
    const playerRoster = fleetsData?.roster || [];
    const activeFleet = fleets[currentFleetIndex];

    // 1. Resolve Active Ship from ID
    const activeOverlayShip = useMemo(() => {
        if (!activeShipId || !playerRoster.length) return null;
        return playerRoster.find((ship: { playerShipId: number; }) => ship.playerShipId === activeShipId) ?? null;
    }, [activeShipId, playerRoster]);

    // 2.Create a lookup map of the player roster by playerShipId for fast O(1) resolution
    const rosterMap = useMemo(() => {
        const map = new Map<number, PlayerRosterEntry>();
        playerRoster.forEach((ship: PlayerRosterEntry) => ship?.playerShipId && map.set(ship.playerShipId, ship));
        return map;
    }, [playerRoster]);

    // 3. Normalize slots to length 6, resolving each slot's ID against the authoritative playerRoster
    const normalizedSlots = useMemo(() => {
        const rawSlots = activeFleet?.slots || [];
        return Array.from({ length:SLOT_COUNT }, (_, i) => {
            const slotEntry = rawSlots[i];
            if (!slotEntry) return null;

            // Extract the ship ID whether the slot holds a full object or just an object reference containing an ID
            const shipId = typeof slotEntry === 'object' && 'playerShipId' in slotEntry
                ? slotEntry.playerShipId
                : (typeof slotEntry === 'number' ? slotEntry : null);
            // Return the live ship from the roster map, falling back to the slotEntry itself if not found in roster
            return shipId ? (rosterMap.get(shipId) || (slotEntry as PlayerRosterEntry)) : null;
        });
    }, [activeFleet, rosterMap]);

    // --- Mutations ---
    const refitMutation = useMutation({
        mutationFn: async (payload: {
            targetPlayerShipId: number;
            incomingPlayerEquipmentId?: number | null;
            targetSlotIndex?: number | null;
            isStripShip?: boolean;
        }) => {
            const res = await fetch(`${apiUrl}/api/player/ship-refit-request`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify(payload),
            });
            if (!res.ok) throw new Error('Failed to refit ship equipment');
            return res.json();
        },
        onSuccess: async () => {
            setActiveOverlayEquipment(false); // Close equipment roster on success

            // RETURNING this Promise.all is the magic trick. 
            // It forces refitMutation.isPending to stay TRUE until the refetch is completely finished.
            return Promise.all([
                queryClient.invalidateQueries({ queryKey: ['playerFleetsData'] }),
                queryClient.invalidateQueries({ queryKey: ['playerEquipmentRoster'] })
            ]);
        },
        onError: (error) => console.error('Failed to perform refit action:', error),
    });

    // --- Handlers ---
    const handleSelectShip = (ship: PlayerRosterEntry) => {
        setActiveShipId(ship.playerShipId);
    };

    const handleSlotClick = (slotIndex: number) => {
        setCurrentSlotIndex(slotIndex);
        setActiveOverlayEquipment(true);
    };

    const handleEquipmentChange = (equipment: RosterEquipment) => {
        if (!activeOverlayShip || currentSlotIndex === null) return;
        refitMutation.mutate({
            targetPlayerShipId: activeOverlayShip.playerShipId,
            incomingPlayerEquipmentId: equipment.id,
            targetSlotIndex: currentSlotIndex,
        });
    };

    const handleSwapSlots = (fromIndex: number, toIndex: number) => {
        if (!activeOverlayShip) return;
        const sourceSlot = activeOverlayShip.equipment?.find((s: any) => s.slotIndex === fromIndex);
        if (!sourceSlot) return;

        refitMutation.mutate({
            targetPlayerShipId: activeOverlayShip.playerShipId,
            incomingPlayerEquipmentId: sourceSlot.equipmentId,
            targetSlotIndex: toIndex,
        });
    };
    // Click handler to dismiss panels step-by-step
    const handleDismissRightPanels = (e: React.MouseEvent<HTMLDivElement>) => {
        // Prevent click events inside the panel from triggering the dismiss step
         e.stopPropagation();
        if (activeOverlayEquipment) {
            setActiveOverlayEquipment(false);
        } else if (activeOverlayShip) {
            setActiveShipId(null);
        }
    };

    // --- Render ---
    if (isFleetsLoading) {
        return <div style={{ padding: '32px', textAlign: 'center', color: '#888' }}>Loading Fleets...</div>;
    }
    const isRefitUpdating = refitMutation.isPending || isFleetsFetching;

    return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%', height: '100%', minHeight: 0, overflow: 'hidden' }}>

            <div style={{ padding: '16px 0 16px 16px', display: 'flex', gap: '16px', width: '100%', flex: 1, minHeight: 0, position: 'relative' }}>

                {/* Left Column: Fleet Selector + Vertical Slots */}
                <div style={{ display: 'flex', flexDirection: 'column', width: '300px', flexShrink: 0, gap: '12px', height: '100%' }}>
                    <h2 style={{ fontSize: '1.25rem', fontWeight: '700', padding: '0.5rem 0', color: 'var(--color-text, #0f172a)' }}>
                        Refit
                    </h2>

                    <HorizontalFleetSelectorWheel
                        selectedFleet={currentFleetIndex + 1}
                        unlockedCount={unlockedFleetCount}
                        onSelectFleet={(fleetNum) => setCurrentFleetIndex(fleetNum - 1)}
                    />

                    {/* Fleet Slots */}
                    <div style={{ display: 'flex', flexDirection: 'column', overflowY: 'auto', flex: 1, paddingRight: '4px' }}>
                        {normalizedSlots.map((shipData, index) => {
                            const isOccupied = shipData != null;
                            // FIXED: Checking playerShipId instead of id
                            const isSelected = activeOverlayShip?.playerShipId === shipData?.playerShipId;

                            return (
                                <div
                                    key={shipData?.playerShipId ?? `empty-slot-${index}`}
                                    onClick={() => isOccupied && handleSelectShip(shipData)}
                                    style={{
                                        height: '120px', width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        borderRadius: '6px', overflow: 'hidden', boxSizing: 'border-box',
                                        cursor: isOccupied ? 'pointer' : 'default',
                                        border: isSelected ? '2px solid #3b82f6' : '2px solid black',
                                        backgroundColor: isOccupied ? 'var(--bg-main)' : 'rgba(203, 213, 225, 0.08)',
                                        transition: 'all 0.15s ease-in-out',
                                    }}
                                >
                                    {isOccupied ? (
                                        <div style={{ width: '100%', height: '100%' }}>
                                            {shipData.imageUrl ? (
                                                <img src={shipData.imageUrl} alt={shipData.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                            ) : (
                                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', fontSize: '0.875rem' }}>
                                                    {shipData.name ?? 'Occupied Ship'}
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <div style={{ fontSize: '0.85rem', fontStyle: 'italic', border: '1px dashed rgba(255,255,255,0.2)', width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '6px' }}>
                                            Empty Slot
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Dismissal Backdrop */}
                {(activeOverlayShip || activeOverlayEquipment) && (
                    <div
                        className={styles.RefitYardDismissalBackdrop}
                        onClick={handleDismissRightPanels}
                        style={{ position: 'absolute', inset: 0, zIndex: 5 }}
                    />
                )}

                {/* Right Column: Dynamic Overlays */}
                <div style={{ flex: 1, minWidth: 0, height: '100%', position: 'relative', zIndex: 10 }}>

                    {/* Ship Details Panel */}
                    {activeOverlayShip && (
                        <div style={{ position: 'absolute', inset: 0, zIndex: 1, overflowY: 'auto' }}>
                            <RefitShipInfoPanel
                                shipData={activeOverlayShip}
                                onSlotClickCallback={handleSlotClick}
                                onSwapEquipmentCallback={handleSwapSlots}
                                isUpdating={isRefitUpdating}
                            />
                        </div>
                    )}

                    {/* Equipment Selector Panel (Only accessible when RefitShipInfoPanel is active) */}
                    {(activeOverlayShip && activeOverlayEquipment) && (
                        <div style={{ position: 'absolute', inset: 0, zIndex: 2, overflowY: 'auto' }}>
                            <EquipmentRosterPanel
                                playerEquipmentRoster={playerEquipmentRoster}
                                allowedEquipmentTypes={activeOverlayShip.allowedEquipmentTypes}
                                SwapFunctionCallback={handleEquipmentChange}
                            />
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};


import { useDrag, useDrop } from 'react-dnd';
import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';

// Unique item type identifier for React DnD
export const ItemTypes = {
    EQUIPMENT_SLOT: 'EQUIPMENT_SLOT',
};

interface DragItem {
    slotIndex: number;
    equipmentData: any;
}

interface DraggableEquipmentSlotProps {
    index: number;
    equipmentData: any;
    isSlotUsable: boolean;
    isClickable: boolean;
    showPlaneAllocation: boolean;
    onSlotClick: (index: number) => void;
    onSwapSlots: (fromIndex: number, toIndex: number) => void;
}

const DraggableEquipmentSlot: React.FC<DraggableEquipmentSlotProps> = ({
    index,
    equipmentData,
    isSlotUsable,
    isClickable,
    showPlaneAllocation,
    onSlotClick,
    onSwapSlots,
}) => {
    const ref = useRef<HTMLDivElement>(null);

    // 1. Drop Hook
    const [{ isOver, canDrop }, drop] = useDrop<DragItem, void, { isOver: boolean; canDrop: boolean }>({
        accept: ItemTypes.EQUIPMENT_SLOT,
        canDrop: (draggedItem) => {
            // Only allow dropping if the slot is usable and different from the source slot
            return isSlotUsable && draggedItem.slotIndex !== index;
        },
        drop: (draggedItem) => {
            const sourceIndex = draggedItem.slotIndex;
            const targetIndex = index;

            // Condition: Target slot must be occupied to trigger the backend call
            const isTargetOccupied = Boolean(equipmentData);

            if (sourceIndex !== targetIndex && isTargetOccupied) {
                onSwapSlots(sourceIndex, targetIndex);
            }
        },
        collect: (monitor) => ({
            isOver: monitor.isOver(),
            canDrop: monitor.canDrop(),
        }),
    });

    // 2. Drag Hook
    const [{ isDragging }, drag] = useDrag({
        type: ItemTypes.EQUIPMENT_SLOT,
        item: (): DragItem => ({
            slotIndex: index,
            equipmentData,
        }),
        canDrag: () => isSlotUsable && Boolean(equipmentData), // You can drag as long as the slot index is unlocked/usable on the ship AND there is an item in it
        collect: (monitor) => ({
            isDragging: monitor.isDragging(),
        }),
    });

    // Connect drag and drop refs to the same div container
    drag(drop(ref));

    return (
        <div
            ref={ref}
            style={{
                // Visual Phantom Effect: reduces opacity of the original element while dragging
                opacity: isDragging ? 0.35 : 1,
                // Optional drop highlight state
                outline: isOver && canDrop ? '2px dashed var(--accent-color, #3b82f6)' : 'none',
                borderRadius: '4px',
                transition: 'opacity 0.15s ease, outline 0.15s ease',
                cursor: isSlotUsable && equipmentData ? 'grab' : 'default',
            }}
        >
            <EquipmentSlot
                equipmentData={equipmentData}
                isSlotUsable={isSlotUsable}
                isClickable={isClickable}
                showPlaneAllocation={showPlaneAllocation}
                callbackfunction1={() => onSlotClick(index)}
            />
        </div>
    );
};


// --- Subcomponent: Individual Equipment Row ---
interface EquipmentCardProps {
    equipment: RosterEquipment | null;
    isCompatible?: boolean; // <-- Added compatibility prop
    handleSelect: any;
}


export const EquipmentCard = ({
    equipment,
    isCompatible = true,
    handleSelect,
}: EquipmentCardProps) => {
    // --- Backend API Stub ---
    const toggleEquipmentLock = async (equipmentId: number, isLocked: boolean): Promise<{ success: boolean }> => {
        // TODO: Connect to backend API endpoint (e.g., PATCH /api/player-equipment/:id/lock)
        console.log(`[API Stub] Toggling lock status for equipment ${equipmentId} to ${isLocked}`);

        /* 
        const response = await fetch(`/api/player-equipment/${equipmentId}/lock`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ isLocked }),
        });
        if (!response.ok) throw new Error('Failed to update lock status');
        return response.json();
        */

        return { success: true };
    };


    const [isLockHovered, setIsLockHovered] = useState(false);
    const isInteractive = equipment && isCompatible;

    const handleRowClick = () => {
        if (equipment) {
            handleSelect(equipment);
        }
    };

    const handleLockClick = async (e: React.MouseEvent) => {
        e.stopPropagation(); // Prevents row selection from firing when clicking the lock
        if (!equipment) return;

        const nextLockState = !equipment.isLocked;
        try {
            await toggleEquipmentLock(equipment.id, nextLockState);
            // Optional: trigger local UI state update or refetch
        } catch (err) {
            console.error('Failed to toggle lock:', err);
        }
    };

    const cellStyle: React.CSSProperties = {
        verticalAlign: 'middle',
        fontSize: '1rem',
        fontWeight: 500,
        lineHeight: 1.5,
        opacity: isCompatible ? 1 : 0.45, // Dim content if incompatible
    };

    const sectionStyle: React.CSSProperties = {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        textAlign: 'left',
        justifyContent: 'center',
        minWidth: 0,
        width: '100%',
    };

    const truncateStyle: React.CSSProperties = {
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        color: isCompatible ? 'var(--color-text)' : 'var(--color-text)',
        width: '100%',
        textAlign: 'left',
    };

    return (
        <tr
            onClick={handleRowClick}
            style={{
                height: '10%',
                cursor: isInteractive ? 'pointer' : isCompatible ? 'default' : 'not-allowed',
                transition: 'background 0.15s ease, opacity 0.15s ease',
                filter: isCompatible ? 'none' : 'grayscale(0.6)', // Visual dimming effect
                borderTop: equipment ? '1px solid black' : '1px solid transparent',
                borderBottom: '1px solid black'
            }}
        >
            {/* 2. Name & Upgrade Level */}
            <td style={{ ...cellStyle, paddingLeft: '10px' }}>
                <div style={sectionStyle}>
                    <span style={truncateStyle}>
                        {equipment ? (
                            <>
                                {equipment.name}
                                {equipment.upgradeLevel > 1 && (
                                    <span style={{ marginLeft: '0.4rem', color: isCompatible ? '#f59e0b' : '#78350f', fontWeight: 'bold' }}>
                                        ★{equipment.upgradeLevel}
                                    </span>
                                )}
                            </>
                        ) : (
                            '\u00A0'
                        )}
                    </span>
                </div>
            </td>

            {/* 3. Nationality */}
            <td style={cellStyle}>
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', width: '100%' }}>
                    {equipment && (
                        <span style={{ color: isCompatible ? 'var(--color-text)' : 'var(--color-text-muted)', fontSize: '0.9rem', textAlign: 'center', fontWeight: 'bold' }}>
                            {NATIONALITY_MAP[equipment.nationality as Nationality] || equipment.nationality}
                        </span>
                    )}
                </div>
            </td>

            {/* 4. Rarity Grade */}
            <td style={cellStyle}>
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', width: '100%' }}>
                    {equipment && (
                        <span
                            style={{
                                color: isCompatible ? 'var(--color-text)' : 'var(--color-text)',
                                fontWeight: 'bold',
                                fontSize: '0.9rem',
                                borderRadius: '4px',
                                textAlign: 'center',
                            }}
                        >
                            {getRarityGrade(equipment.rarity)}
                        </span>
                    )}
                </div>
            </td>

            {/* 5. Details Popover */}
            <td style={cellStyle}>
                <div style={{ ...truncateStyle, cursor: equipment ? 'help' : 'default' }}>
                    {equipment ? renderStats(equipment) || '---' : ''}
                </div>
            </td>

            <td style={cellStyle}>
                {equipment != null && equipment.equippedBy != null && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ color: 'cyan', width: '45px', display: 'inline-block' }}>
                            {equipment.equippedBy.fleetNumber ? `F${equipment.equippedBy.fleetNumber}` : ''}
                        </span>
                        <span style={{ color: 'var(--color-text-muted)' }}>
                            {equipment.equippedBy.name} Lvl {equipment.equippedBy.level}
                        </span>
                    </div>
                )}
            </td>
            {/* Lock Icon */}
            {/* 7. Lock Cell */}
            <td style={{ ...cellStyle, padding: 0 }}>
                <div
                    onClick={handleLockClick}
                    onMouseEnter={() => setIsLockHovered(true)}
                    onMouseLeave={() => setIsLockHovered(false)}
                    style={{
                        display: 'flex',
                        justifyContent: 'center',
                        alignItems: 'center',
                        cursor: equipment ? 'pointer' : 'default',
                        padding: '0.5rem',
                    }}
                    title={equipment?.isLocked ? 'Click to unlock' : 'Click to lock'}
                >
                    {equipment && (
                        equipment.isLocked ? (
                            <PadlockIcon
                                style={{
                                    width: '1.25rem',
                                    height: '1.25rem',
                                    color: '#d244ef',
                                }}
                            />
                        ) : isLockHovered ? (
                            /* Unlocked padlock icon on hover when item is NOT locked */
                            <PadlockUnlockedIcon
                                style={{
                                    width: '1.25rem',
                                    height: '1.25rem',
                                    color: '#9ca3af',
                                    opacity: 0.8,
                                }}
                            />
                        ) : null
                    )}
                </div>
            </td>
        </tr>
    );
};


interface EquipmentRosterProps {
    playerEquipmentRoster: RosterEquipment[];
    allowedEquipmentTypes?: string[];
    SwapFunctionCallback: (equipment: RosterEquipment) => void;
}
export const EquipmentRosterPanel: React.FC<EquipmentRosterProps> = ({ playerEquipmentRoster, allowedEquipmentTypes, SwapFunctionCallback }) => {

    const [activeFilter, setActiveFilter] = useState<FilterTag>('compatible');
    const [seeEquippedItems, setSeeEquippedItems] = useState<boolean>(false)
    const filteredRoster = useMemo(() => {
        return filterAndSortEquipmentRoster({
            roster: playerEquipmentRoster,
            activeFilter,
            seeEquippedItems,
            allowedEquipmentTypes
        });
    }, [playerEquipmentRoster, activeFilter, seeEquippedItems, allowedEquipmentTypes]);

    // Reset pagination when filter changes
    useEffect(() => {
        setCurrentPage(0);
    }, [activeFilter, seeEquippedItems, allowedEquipmentTypes]);

    const {
        currentPage,
        setCurrentPage,
        totalPages,
        paddedItems: paddedRoster,
        handleWheelPagination,
    } = usePagination({
        items: filteredRoster,
    });
    console.log(filteredRoster)

    const containerRef = useRef<HTMLDivElement>(null);


    const COLUMN_WIDTHS = ['250px', '70px', '90px', '200px', '200px', '36px'];
    return (
        <>
            <div className={styles.EquipmentRosterPanelContainer}
                ref={containerRef}
                onWheel={handleWheelPagination}
                style={{
                    position: 'fixed',
                    top: '0',
                    right: '0',
                    display: 'flex',
                    flexDirection: 'column',
                    width: '100%',
                    maxWidth: '900px',
                    fontFamily: 'sans-serif',
                    height: '100%',
                    boxSizing: 'border-box',
                    padding: '16px',
                    zIndex: '1002',
                    border: '1px solid black',
                    borderRadius: '6px',
                    backgroundColor: 'var(--bg-overlay)',
                }}
            >
                <div style={{ width: '100%', flex: 1, minHeight: 0, overflow: 'hidden' }}>
                    <table
                        style={{
                            width: '100%',
                            height: '100%',
                            borderCollapse: 'collapse',
                            borderSpacing: '0 0.2rem',
                            tableLayout: 'fixed',
                        }}
                    >
                        <colgroup>
                            {COLUMN_WIDTHS.map((width, idx) => (
                                <col key={idx} style={{ width }} />
                            ))}
                        </colgroup>

                        <thead>
                            <tr
                                style={{
                                    fontSize: '0.9rem',
                                    textTransform: 'uppercase',
                                    fontWeight: 'bold',
                                    letterSpacing: '0.05em',
                                    height: '2.2rem',
                                }}
                            >
                                <th style={{ textAlign: 'left' }}>Name</th>
                                <th style={{ textAlign: 'center' }}>Nation</th>
                                <th style={{ textAlign: 'center' }}>Rarity</th>
                                <th style={{ textAlign: 'left', }}>Item Details
                                    <EquipmentFilterSelect
                                        value={activeFilter}
                                        onChange={setActiveFilter}
                                    />
                                </th>
                                <th style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                                    <button onClick={() => setSeeEquippedItems(prev => !prev)}>
                                        {seeEquippedItems ? "Showing Equipped Items" : "Showing Unequipped Items"}
                                    </button>
                                </th>
                            </tr>
                        </thead>

                        <tbody style={{ height: 'calc(100% - 2.2rem)' }}>
                            {paddedRoster.map((item, idx) => {
                                const isCompatible = item
                                    ? !allowedEquipmentTypes || allowedEquipmentTypes.includes(item.type)
                                    : true;

                                return (
                                    <EquipmentCard
                                        key={item ? item.id : `spacer-${idx}`}
                                        equipment={item}
                                        isCompatible={isCompatible}
                                        handleSelect={SwapFunctionCallback}
                                    />
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        </>
    )
}

import styles from './components/ShipInfoPanel.module.css'
import { getRarityGrade, NATIONALITY_MAP, SHIP_STAT_MATRIX, } from '@deephorizon/shared'
import { useEffectiveShipStats } from './components/useEffectiveShipStats.tsx';
import { HealthBar } from './components/HealthBarComponent.tsx';
import { getStatIcon } from './components/IconMatrix.ts';
import { StarRating } from './components/StarRatingComponent.tsx';
import { EquipmentSlot } from './components/ShipInfoPanel.tsx';
import { renderStats } from './AssemblyGantry/EquipmentTooltip.tsx';
import { PadlockIcon, PadlockUnlockedIcon } from './components/PadlockIcon.tsx';

interface RefitShipInfoPanelProps {
    shipData: PlayerRosterEntry | null,
    onSlotClickCallback: (slotIndex: number) => void;
    onSwapEquipmentCallback: (slotIndex: number, equipmentId: number) => void;
    isUpdating?: boolean; // Passed from mutation.isPending
}

export const RefitShipInfoPanel: React.FC<RefitShipInfoPanelProps> = ({
    shipData,
    onSlotClickCallback,
    onSwapEquipmentCallback,
    isUpdating = false,
}) => {
    console.log("This is RefitShipInfoPanel:", shipData)

    const [imageError, setImageError] = useState(false);

    if (!shipData) {
        return (
            <div>
                How did you get here?
            </div>
        );
    }

    const { effectiveStats, effectiveSpeed, effectiveRange, equipmentBonuses } = useEffectiveShipStats(shipData);
    // console.log(effectiveSpeed)


    return (
        <DndProvider backend={HTML5Backend}>
            <div
                style={{
                    zIndex: '1001',
                    position: 'fixed',
                    top: '0',
                    right: '0',
                    width: '900px',
                    height: '100%',
                    display: 'flex',
                    background: 'var(--bg-overlay)',
                    margin: 0,
                    padding: '24px',
                    boxSizing: 'border-box',
                    gap: '24px',
                    border: '1px solid black',
                    borderRadius: '6px',
                    backgroundColor: 'var(--bg-overlay)',
                }}
            >
                {/* ================= LEFT COLUMN: Metadata, Stats & Equipment ================= */}
                <div
                    style={{
                        flex: '1',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '16px',
                        overflowY: 'auto',
                        paddingRight: '8px',
                    }}
                >
                    {/* Header */}
                    <div className={styles.RefitShipInfoPanelHeader} style={{ width: '100%', display: 'flex', flexDirection: 'column' }}>
                        <div
                            className={styles.RefitShipInfoPanelHeaderGrid}
                            style={{
                                display: 'grid',
                                gridTemplateColumns: '1fr 1fr',
                                gap: '8px',
                                alignItems: 'center',
                                width: '100%',
                            }}
                        >
                            <label className={styles.RefitShipInfoPanelShipNameLabel} style={{ fontWeight: 'bold', fontSize: '1.2rem', gridColumn: 'span 2' }}>
                                {shipData.name}
                            </label>
                            <label className={styles.RefitShipInfoPanelNationalityLabel} style={{ fontSize: '0.9rem', opacity: 0.8 }}>
                                {shipData.nationality}
                            </label>
                            <label className={styles.RefitShipInfoPanelLevelLabel} style={{ fontSize: '0.9rem', textAlign: 'right' }}>
                                Level {shipData.level}
                            </label>
                            <div className={styles.RefitShipInfoPanelHealthBar} style={{ gridColumn: 'span 2', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                <div className={styles.RefitShipInfoPanelHealthBarLabel} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                                    <span>HP</span>
                                    <span>
                                        {shipData.currentHp}/{shipData.maxHp}
                                    </span>
                                </div>
                                <HealthBar currentHp={shipData.currentHp} maxHp={shipData.maxHp} height={15} showText={false} />
                            </div>
                            <div className={styles.RefitShipInfoPanelLimitBreak} style={{ gridColumn: 'span 2', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <label style={{ fontSize: '0.85rem' }}>Limit Break:</label>
                                <StarRating rating={5} />
                            </div>
                        </div>
                    </div>

                    {/* Draggable Equipment Slots with Loading Overlay */}
                    <div
                        className={styles.RefitShipInfoPanelEquipmentSlotsContainer}
                        style={{
                            width: '100%',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '8px',
                            position: 'relative',
                            pointerEvents: isUpdating ? 'none' : 'auto', // Disable drag & click events while updating
                        }}
                    >
                        {/* Loading Spinner Overlay */}
                        {isUpdating && (
                            <div
                                style={{
                                    position: 'absolute',
                                    inset: 0,
                                    backgroundColor: 'rgba(0, 0, 0, 0.4)',
                                    backdropFilter: 'blur(2px)',
                                    borderRadius: '6px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    zIndex: 10,
                                }}
                            >
                                <div
                                    style={{
                                        width: '28px',
                                        height: '28px',
                                        border: '3px solid rgba(255, 255, 255, 0.3)',
                                        borderTop: '3px solid #ffffff',
                                        borderRadius: '50%',
                                        animation: 'spin 0.8s linear infinite',
                                    }}
                                />
                                <style>
                                    {`
                    @keyframes spin {
                      0% { transform: rotate(0deg); }
                      100% { transform: rotate(360deg); }
                    }
                  `}
                                </style>
                            </div>
                        )}

                        {Array.from({ length: 6 }).map((_, index) => {
                            const slot = shipData?.equipment?.find((s: any) => s.slotIndex === index);
                            const isUnlockedSlot = index < (shipData?.slotCount ?? 0);

                            return (
                                <DraggableEquipmentSlot
                                    key={index}
                                    index={index}
                                    equipmentData={slot ?? null}
                                    isSlotUsable={isUnlockedSlot}
                                    isClickable={isUnlockedSlot && !isUpdating}
                                    showPlaneAllocation={true}
                                    onSlotClick={onSlotClickCallback}
                                    onSwapSlots={onSwapEquipmentCallback}
                                />
                            );
                        })}
                    </div>

                    {/* Basic Stats Container */}
                    <div className={styles.RefitShipInfoPanelBasicStatsContainer} style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        <div
                            className={styles.RefitShipInfoPanelBasicStats}
                            style={{
                                display: 'grid',
                                gridTemplateColumns: 'max-content auto max-content auto',
                                gap: '4px 16px',
                                alignItems: 'center',
                                width: '100%',
                            }}
                        >
                            {(() => {
                                const allStats = [
                                    ...SHIP_STAT_MATRIX.map(({ baseKey, abbreviation }) => {
                                        const currentStatKey = `current${baseKey.charAt(0).toUpperCase()}${baseKey.slice(1)}`;
                                        return {
                                            key: baseKey,
                                            label: abbreviation,
                                            value: effectiveStats[currentStatKey] ?? 0,
                                            icon: getStatIcon(baseKey),
                                        };
                                    }),
                                    {
                                        key: 'airplaneCount',
                                        label: 'Aircraft',
                                        value: shipData?.maxAirplaneCount ?? 0,
                                        icon: getStatIcon('airplaneCount'),
                                    },
                                    {
                                        key: 'speed',
                                        label: 'Speed',
                                        value: effectiveSpeed ?? shipData?.speed,
                                        icon: getStatIcon('speed'),
                                    },
                                    {
                                        key: 'range',
                                        label: 'Range',
                                        value: effectiveRange ?? shipData?.range,
                                        icon: getStatIcon('range'),
                                    },
                                ];

                                return allStats.map(({ key, label, value, icon: StatIcon }) => (
                                    <React.Fragment key={key}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginRight: 'auto' }}>
                                            {StatIcon && <StatIcon className={styles.StatIcon} size={20} />}
                                            <span className={styles.StatLabel}>{label}</span>
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
                                            <span>{value}</span>
                                        </div>
                                    </React.Fragment>
                                ));
                            })()}
                        </div>
                    </div>

                    <div className={styles.RefitShipInfoPanelEquipmentSlotsContainer} style={{ width: '100%', display: 'flex', flexDirection: 'row', gap: '8px', justifyContent: 'center' }}>
                        <button>Modernize</button>
                        <button>Limit Break</button>
                    </div>
                </div>

                {/* ================= RIGHT COLUMN: Large Image & Class Banner ================= */}
                <div
                    style={{
                        flex: '1.2',
                        height: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        position: 'relative',
                        borderRadius: '8px',
                        overflow: 'hidden',
                        backgroundColor: 'rgba(203, 213, 225, 0.2)',
                    }}
                >
                    {shipData.imageUrl && !imageError ? (
                        <img
                            src={shipData.imageUrl}
                            alt="Ship Artwork"
                            onError={() => setImageError(true)}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                    ) : null}
                    {/* Ship Class Banner (Overlapping bottom-left of the image) */}
                    <div
                        style={{
                            position: 'absolute',
                            bottom: '16px',
                            left: '16px',
                            backgroundColor: 'rgba(0, 0, 0, 0.75)',
                            color: '#ffffff',
                            padding: '8px 16px',
                            borderRadius: '4px',
                            fontSize: '0.9rem',
                            fontWeight: 'bold',
                            letterSpacing: '0.5px',
                            backdropFilter: 'blur(4px)',
                            border: '1px solid rgba(255, 255, 255, 0.15)',
                            boxShadow: '0 4px 6px rgba(0, 0, 0, 0.3)',
                        }}
                    >
                        {formatShipType(shipData.shipType)}
                    </div>
                </div>
            </div>
        </DndProvider>
    );
};

export const formatShipType = (type?: string | null): string => {
    if (!type) return 'Unknown Class';

    return type
        .split('_')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
        .join(' ');
};