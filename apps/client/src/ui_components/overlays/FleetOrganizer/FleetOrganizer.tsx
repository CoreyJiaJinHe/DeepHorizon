import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { PlayerRosterEntry, } from '@deephorizon/shared';
import { ShipRosterTable } from '../../shared_components/ShipRosterTable';
import { ShipInfoPanel } from '../../shared_components/ShipInfoPanel';
import { ShipInfoPanelExtended } from '../../shared_components/ShipInfoPanelExtended';
import styles from './FleetOrganizer.module.css';
import { HorizontalFleetSelectorWheel } from '../../shared_components/HorizontalFleetSelectorWheel';
import { HTML5Backend } from 'react-dnd-html5-backend';
import { ModalBackdrop } from '../../shared_components/ModalBackdrop';
import { usePlayerFleets } from '../../../hooks/usePlayerFleets';
import { usePlayerFleetSlots } from '../../../hooks/usePlayerFleetSlots';
import { DndProvider } from 'react-dnd';
import { DraggableFleetShipCard } from './DraggableFleetShipCard';
import { usePlayerRosterMap } from '../../../hooks/usePlayerRosterMap';
import { useNormalizedFleetSlots } from '../../../hooks/useNormalizedFleetSlots';

//          OKAY. BIG THING. FUTURE THING.
//          TANSTACKQUERY. It needs to be elevated to DeepHorizonFrame.tsx.
//          Mutations stay here. The general query data for playerFleetsData/Roster/Equipment needs to move up.

interface FleetOrganizerProps {
    apiUrl: string;
    onBack: () => void;
}


// Fixed 6-slot capacity for 2x3 grid
const SLOT_COUNT = 6;

export const FleetOrganizer: React.FC<FleetOrganizerProps> = ({ apiUrl, onBack }) => {
    const queryClient = useQueryClient();

    const [currentFleetIndex, setCurrentFleetIndex] = useState<number>(0);
    const [activeOverlayShip, setActiveOverlayShip] = useState<PlayerRosterEntry | null>(null);
    const [isShipInfoPanelOpen, setIsShipInfoPanelOpen] = useState<boolean>(false);
    const [isShipInfoPanelExtendedOpen, setIsShipInfoPanelExtendedOpen] = useState<boolean>(false);

    const [isShipSelectionPanelOpen, setIsShipSelectionPanelOpen] = useState<boolean>(false);
    const [targetSwapSlot, setTargetSwapSlot] = useState<number | null>(null);

    // Controlled state for editing the fleet name
    const [fleetNameInput, setFleetNameInput] = useState<string>('');

    // Track whether a rename operation failed to briefly highlight the input box in red
    const [renameFailed, setRenameFailed] = useState<boolean>(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const renameTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        return () => {
            if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
            if (renameTimeoutRef.current) clearTimeout(renameTimeoutRef.current);
        };
    }, []);

    // Fetch Fleets and Player Roster Data via TanStack Query hook
    const {
        data: fleetsData,
        isPending: isFleetsLoading,
        isFetching: isFleetsFetching,
        error: fetchError,
    } = usePlayerFleets({ apiUrl });

    // console.log(fleetsData)
    // Fetch Unlocked Fleet Slot Count via TanStack Query hook
    const { data: unlockedFleetCount = 1 } = usePlayerFleetSlots({ apiUrl });

    const fleets = useMemo(
        () => (Array.isArray(fleetsData?.fleets) ? fleetsData.fleets : []),
        [fleetsData?.fleets]
    );
    const playerRoster = useMemo(
        () => (Array.isArray(fleetsData?.roster) ? fleetsData.roster : []),
        [fleetsData?.roster]
    );
    // console.log("Fleets ",fleets)
    // console.log("playerRoster", playerRoster)

    const safeFleetIndex = Math.min(currentFleetIndex, Math.max(0, fleets.length - 1));

    // Keep fleet name input synced when changing tabs or when the underlying fleet name actually changes
    const activeFleet = fleets[safeFleetIndex];
    // console.log("activeFleet", activeFleet)
    const activeFleetId = activeFleet?.id;
    const activeFleetName = activeFleet?.name;

    useEffect(() => {
        setFleetNameInput(activeFleetName || `Fleet ${safeFleetIndex + 1}`);
    }, [safeFleetIndex, activeFleetId, activeFleetName]);

    const scheduleRenameFlash = () => {
        setRenameFailed(true);
        if (renameTimeoutRef.current) clearTimeout(renameTimeoutRef.current);
        renameTimeoutRef.current = setTimeout(() => setRenameFailed(false), 1500);
    };

    const scheduleOverlayShipClear = () => {
        if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
        closeTimeoutRef.current = setTimeout(() => {
            setActiveOverlayShip(null);
        }, 400);
    };

    // Mutation for adding or swapping ships in fleet slots
    const modifyFleetMutation = useMutation({
        mutationFn: async (payload: {
            targetFleetId: number | null;
            targetFleetNumber: number;
            movingShipId: number;
            fromSlotIndex: number | null;
            toSlotIndex: number;
        }) => {
            const response = await fetch(`${apiUrl}/api/player/fleet-modification`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify(payload),
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(result.message || 'Failed to modify fleet.');
            }

            return result;
        },
        onSuccess: () => {
            // Re-fetch fleet and roster data so the UI updates to reflect the new backend state
            queryClient.invalidateQueries({ queryKey: ['playerFleetsData', apiUrl] });
            // Reset your modal/slot selection state on success
            setIsShipSelectionPanelOpen(false);
            setIsShipInfoPanelOpen(false);
            setTargetSwapSlot(null);
            setErrorMsg(null);
        },
        onError: (err: Error) => {
            console.error('Fleet modification error:', err);
            setErrorMsg(err.message || 'An unexpected error occurred.');
        },
    });

    // Mutation for clearing fleet slots
    const clearFleetMutation = useMutation({
        mutationFn: async (payload: { targetFleetId: number; slotIndices: number[] }) => {
            const response = await fetch(`${apiUrl}/api/player/fleet-modification-removal`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify(payload),
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(result.message || 'Failed to modify fleet.');
            }

            return result;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['playerFleetsData', apiUrl] });
            setIsShipSelectionPanelOpen(false);
            setTargetSwapSlot(null);
            setErrorMsg(null);
        },
        onError: (err: Error) => {
            console.error('Error clearing fleet ships:', err);
            setErrorMsg(err.message || 'An unexpected error occurred.');
        },
    });

    // Mutation for renaming fleets
    const renameFleetMutation = useMutation({
        mutationFn: async ({ fleetId, newName }: { fleetId: number; newName: string }) => {
            const response = await fetch(`${apiUrl}/api/player/rename-fleet/${fleetId}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ newName }),
            });

            if (!response.ok) {
                throw new Error(`Failed to rename fleet: ${response.statusText}`);
            }

            const data = await response.json();

            if (!data?.success) {
                throw new Error(data?.message || 'Rename failed');
            }

            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['playerFleetsData', apiUrl] });
            setRenameFailed(false);
            setErrorMsg(null);
        },
        onError: (err: Error) => {
            console.error('Error renaming fleet, reverting to original:', err);
            const originalName = activeFleet?.name || `Fleet ${safeFleetIndex + 1}`;

            // Snap input back to original fleet name
            setFleetNameInput(originalName);

            // Trigger red highlight feedback on the input field
            scheduleRenameFlash();
        },
    });

    const handleFleetModification = async (movingShip: PlayerRosterEntry) => {
        // console.log('TargetSwapSlot', targetSwapSlot);
        // targetSwapSlot represents the destination slotIndex clicked by the user
        if (targetSwapSlot === null) return;

        // Check if the moving ship is already assigned to a slot in the active fleet
        const existingSlotIndex = activeFleet?.slots?.findIndex(
            (slot) => slot?.playerShipId === movingShip.playerShipId
        );
        const fromSlotIndex = existingSlotIndex !== undefined && existingSlotIndex !== -1 ? existingSlotIndex : null;

        // Map your states to the backend payload
        const payload = {
            // If the fleet already exists in the DB, send its id. Otherwise, null.
            targetFleetId: activeFleet?.id ?? null,

            // Fleet numbers are 1-indexed (Fleet 1, Fleet 2, etc.)
            targetFleetNumber: safeFleetIndex + 1,

            // The unique database ID of the ship being moved/added
            movingShipId: movingShip.playerShipId,

            // The origin slot index if re-assigning within the active fleet, otherwise null
            fromSlotIndex,

            // The destination slot index (0 to 5)
            toSlotIndex: targetSwapSlot,
        };
        // console.log('The Payload', payload);

        modifyFleetMutation.mutate(payload);
    };

    const handleClearAllShips = async () => {
        if (!activeFleet?.id) return;

        // console.log(`[STUB] Clearing all ships for fleet ID: ${activeFleet.id ?? safeFleetIndex + 1}`);

        let payload = {
            targetFleetId: activeFleet.id,
            slotIndices: [1, 2, 3, 4, 5],
        };

        if (safeFleetIndex > 0) {
            payload = {
                targetFleetId: activeFleet.id,
                slotIndices: [0, 1, 2, 3, 4, 5],
            };
        }

        // console.log('The Payload', payload);
        clearFleetMutation.mutate(payload);
    };

    // Handler for dragging a ship from one slot to another
    const handleSwapSlots = (fromSlotIndex: number, toSlotIndex: number) => {
        const movingShip = normalizedSlots[fromSlotIndex];
        if (!movingShip) return;

        const payload = {
            targetFleetId: activeFleet?.id ?? null,
            targetFleetNumber: safeFleetIndex + 1,
            movingShipId: movingShip.playerShipId,
            fromSlotIndex,
            toSlotIndex,
        };

        modifyFleetMutation.mutate(payload);
    };

    // Handler for dropping a ship outside valid slots (Unequip/Remove)
    const handleRemoveShip = (slotIndex: number) => {
        if (!activeFleet?.id) return;

        // Prevent removing Fleet 1's last flagship if it's the sole remaining ship
        if (safeFleetIndex === 0 && isFleet1SingleShip) {
            setErrorMsg('Cannot remove the last flagship from Fleet 1.');
            return;
        }

        clearFleetMutation.mutate({
            targetFleetId: activeFleet.id,
            slotIndices: [slotIndex],
        });
    };

    const handleRenameFleet = async () => {
        const originalName = activeFleet?.name || `Fleet ${safeFleetIndex + 1}`;

        // Ensure we have a valid database ID before making the request
        if (!activeFleet?.id) {
            console.error('Cannot rename fleet: Missing valid playerFleetId.');
            setFleetNameInput(originalName);
            scheduleRenameFlash();
            return;
        }

        renameFleetMutation.mutate({ fleetId: activeFleet.id, newName: fleetNameInput });
    };

    const handleSelectShip = (ship: PlayerRosterEntry | null) => {
        // This should open the extended info panel
        if (ship) {
            // console.log('Selected ship ID:', ship.id);
            handleOpenInfoShipPanelExtended(ship);
        }
    };

    const handleOpenInfoShipPanelExtended = (ship: PlayerRosterEntry) => {
        if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
        setActiveOverlayShip(ship);

        requestAnimationFrame(() => {
            setIsShipInfoPanelExtendedOpen(true);
        });
    };

    const handleOpenInfoShipPanel = (ship: PlayerRosterEntry) => {
        if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
        setActiveOverlayShip(ship);

        requestAnimationFrame(() => {
            setIsShipInfoPanelOpen(true);
        });
    };

    const handleCloseShipInfoPanelExtended = () => {
        setIsShipInfoPanelExtendedOpen(false);
        scheduleOverlayShipClear();
    };

    const handleCloseShipInfoPanel = () => {
        setIsShipInfoPanelOpen(false);
        scheduleOverlayShipClear();
    };

    const handleSwapClick = (slotIndex: number) => {
        // console.log('Attempting Swap Click', isShipSelectionPanelOpen);
        setIsShipSelectionPanelOpen(true);
        setTargetSwapSlot(slotIndex);
    };

    const rosterMap = usePlayerRosterMap(playerRoster);
    const normalizedSlots = useNormalizedFleetSlots(activeFleet, rosterMap);

    // 1. Check how many non-null ships are in Fleet 1 (index 0)
    const fleet1Slots = useMemo(
        () => fleets[0]?.slots?.filter((slot): slot is PlayerRosterEntry => slot !== null) || [],
        [fleets]
    );
    const isFleet1SingleShip = fleet1Slots.length === 1;

    const disabledShipIds = useMemo(() => {
        // 2. Identify the ship currently occupying the target swap slot (if any)
        const targetSlotOccupant =
            targetSwapSlot !== null && activeFleet?.slots ? activeFleet.slots[targetSwapSlot] : null;

        // 3. Track active fleet ship IDs and originalShipCodes (excluding targetSwapSlot)
        const activeFleetShipIds = new Set<number>();
        const activeFleetOriginalCodes = new Set<string>();

        activeFleet?.slots?.forEach((slot, index) => {
            if (!slot) return;

            // Track ALL ships currently in this active fleet
            activeFleetShipIds.add(slot.playerShipId);

            // Skip the target slot occupant when building duplicate codes
            if (targetSwapSlot !== null && index === targetSwapSlot) return;

            if (slot.originalShipCode) {
                activeFleetOriginalCodes.add(slot.originalShipCode);
            }
        });

        // 4. Build the disabled IDs array
        const disabledIds: number[] = [];

        // Rule A: Fleet 1 sole ship protection
        if (isFleet1SingleShip && fleet1Slots[0]) {
            disabledIds.push(fleet1Slots[0].playerShipId);
        }

        // Rule B: Disable target slot occupant itself from being re-selected in its own slot
        if (targetSlotOccupant?.playerShipId) {
            disabledIds.push(targetSlotOccupant.playerShipId);
        }

        // Helper to check if a ship violates the two-way swap rules
        const causesDuplicate = (candidateShip: { playerShipId: number; originalShipCode?: string }, candidateFleet?: any, candidateSlotIndex?: number) => {
            const candidateCode = candidateShip.originalShipCode;
            const isAlreadyInActiveFleet = activeFleetShipIds.has(candidateShip.playerShipId);

            // Check 1: Active Fleet duplicate check (skip if already inside active fleet)
            if (!isAlreadyInActiveFleet && candidateCode && activeFleetOriginalCodes.has(candidateCode)) {
                return true; // Would cause duplicate in active fleet
            }

            // Check 2: Remote Fleet duplicate check (only applies if swapping from another fleet and we have an evicted occupant)
            if (candidateFleet && targetSlotOccupant && candidateCode) {
                const evictedCode = targetSlotOccupant.originalShipCode;
                if (evictedCode) {
                    // Check if remote fleet has the evicted code *outside* of the candidate's slot
                    const hasRemoteDuplicate = candidateFleet.slots.some((slot: any, idx: number) => {
                        if (!slot) return false;
                        if (idx === candidateSlotIndex) return false; // Skip the slot being vacated
                        return slot.originalShipCode === evictedCode;
                    });

                    // If remote fleet would get a duplicate, it's only allowed if the candidate ship itself was holding that exact code
                    if (hasRemoteDuplicate && candidateCode !== evictedCode) {
                        return true;
                    }
                }
            }

            return false;
        };

        // Rule C: Disable BENCH / UNASSIGNED ships that share a code with active fleet members
        playerRoster.forEach((ship) => {
            if (causesDuplicate(ship)) {
                disabledIds.push(ship.playerShipId);
            }
        });

        // Rule D: Disable SHIPS IN OTHER FLEETS that violate duplication rules in either direction
        fleets.forEach((fleet) => {
            if (fleet.id === activeFleet?.id) return;

            fleet?.slots?.forEach((slot, slotIndex) => {
                if (!slot) return;
                const shipData = { playerShipId: Number(slot.playerShipId), originalShipCode: slot.originalShipCode };

                if (causesDuplicate(shipData, fleet, slotIndex)) {
                    disabledIds.push(shipData.playerShipId);
                }
            });
        });

        return disabledIds;
    }, [activeFleet, fleets, playerRoster, targetSwapSlot, isFleet1SingleShip, fleet1Slots]);

    const handleBackdropClose = () => {
        if (isShipInfoPanelExtendedOpen) {
            handleCloseShipInfoPanelExtended();
        } else if (isShipInfoPanelOpen) {
            handleCloseShipInfoPanel();
        } else if (isShipSelectionPanelOpen) {
            setIsShipSelectionPanelOpen(false);
        }
    };
    // console.log("disabledShipIds", disabledShipIds)
    const isActionPending =
        modifyFleetMutation.isPending || clearFleetMutation.isPending || renameFleetMutation.isPending;

    if (isFleetsLoading) {
        return <div style={{ padding: '32px', textAlign: 'center', color: '#888' }}>Loading Fleets...</div>;
    }

    return (
        <>
            <DndProvider backend={HTML5Backend}>
                <div className={styles.FleetOrganizerContainer}
                    style={{
                        opacity: isActionPending ? 0.7 : 1,
                        pointerEvents: isActionPending ? 'none' : 'auto',
                        minHeight: 0, // Prevents flex container from overflowing parent
                    }}
                >
                    <h2
                        style={{
                            fontSize: '1.25rem',
                            fontWeight: '700',
                            padding: '0.5rem 0',
                            flexShrink: '0',
                            color: 'var(--color-text, #0f172a)',
                        }}
                    >
                        Fleet Organizer
                    </h2>

                    {(errorMsg || fetchError) && (
                        <div
                            style={{
                                padding: '6px 12px',
                                backgroundColor: '#fef2f2',
                                color: '#ef4444',
                                borderRadius: '4px',
                                marginBottom: '8px',
                                fontSize: '0.9rem',
                            }}
                        >
                            {errorMsg || (fetchError as Error)?.message}
                        </div>
                    )}

                    {/* Header Control Bar */}
                    <div
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            width: '100%',
                            maxWidth: '800px',
                            gap: '16px',
                            margin: '8px 0',
                            flexShrink: 0,
                        }}
                    >
                        {/* Horizontal Radial Fleet Wheel Selector */}
                        <HorizontalFleetSelectorWheel
                            selectedFleet={currentFleetIndex + 1}
                            unlockedCount={unlockedFleetCount}
                            onSelectFleet={(fleetNum) => setCurrentFleetIndex(fleetNum - 1)}
                        />

                        {/* Clear All Ships Button */}
                        <button
                            onClick={handleClearAllShips}
                            disabled={isActionPending}
                            style={{
                                background: 'transparent',
                                border: 'none',
                                color: '#ef4444',
                                fontWeight: '600',
                                fontSize: '0.9rem',
                                cursor: 'pointer',
                                padding: '6px 12px',
                                transition: 'opacity 0.2s ease',
                            }}
                        >
                            Clear All Ships
                        </button>

                        {/* Fleet Name Input & Rename Button Group */}
                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                            }}
                        >
                            <label
                                htmlFor="fleet-name-input"
                                style={{
                                    fontSize: '1.5rem',
                                    fontWeight: '600',
                                    color: '#475569',
                                }}
                            >
                                Name:
                            </label>
                            <input
                                id="fleet-name-input"
                                type="text"
                                value={fleetNameInput}
                                onChange={(e) => {
                                    setFleetNameInput(e.target.value);
                                    if (renameFailed) setRenameFailed(false);
                                }}
                                style={{
                                    padding: '6px 10px',
                                    fontSize: '1.5rem',
                                    borderRadius: '4px',
                                    border: renameFailed ? '2px solid #ef4444' : '1px solid #cbd5e1',
                                    outline: 'none',
                                    width: '140px',
                                    backgroundColor: renameFailed ? '#fef2f2' : '#ffffff',
                                    transition: 'border-color 0.2s ease, background-color 0.2s ease',
                                }}
                            />
                            <button
                                onClick={handleRenameFleet}
                                disabled={isActionPending}
                                style={{
                                    padding: '6px 12px',
                                    fontSize: '1.5rem',
                                    fontWeight: '600',
                                    backgroundColor: '#3b82f6',
                                    color: '#ffffff',
                                    border: 'none',
                                    borderRadius: '4px',
                                    cursor: 'pointer',
                                }}
                            >
                                Save
                            </button>
                        </div>
                    </div>

                    {/* 2 Columns x 3 Rows Grid taking up remaining vertical and full horizontal space */}
                    <div style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(2, 1fr)',
                        gridTemplateRows: 'repeat(3, 1fr)', // Distributes height equally across all 3 rows
                        gap: '16px',
                        width: '100%',
                        flex: 1, // Expands grid vertically to fill all available space
                        minHeight: 0, // Critical for grid items to shrink/grow inside flex container
                        marginTop: '16px',
                    }}
                    >
                        {(() => {
                            const firstEmptyIndex = normalizedSlots.findIndex((slot) => slot === null);

                            return normalizedSlots.map((shipData, index) => (
                                <DraggableFleetShipCard
                                    key={shipData?.playerShipId ?? `empty-slot-${index}`}
                                    shipData={shipData}
                                    slotIndex={index}
                                    isFirstEmptySlot={index === firstEmptyIndex}
                                    InfoFunctionCallback={() => handleSelectShip(shipData)}
                                    onSwapClick={() => handleSwapClick(index)}
                                    onSwapSlots={handleSwapSlots}
                                    onRemoveShip={handleRemoveShip}
                                />
                            ));
                        })()}
                    </div>
                </div>
                <ModalBackdrop
                    onClose={handleBackdropClose}
                    style={{
                        opacity: isShipSelectionPanelOpen || isShipInfoPanelOpen || isShipInfoPanelExtendedOpen ? 1 : 0,
                        pointerEvents: isShipSelectionPanelOpen || isShipInfoPanelOpen || isShipInfoPanelExtendedOpen ? 'auto' : 'none',
                    }}
                >
                    {/* Tier 1: Ship Selection Panel (Roster Table) */}
                    <div
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            position: 'fixed',
                            top: '0',
                            bottom: '0',
                            right: '0',
                            width: 'max-content',
                            boxSizing: 'border-box',
                            background: 'var(--bg-overlay)',
                            borderLeft: '1px solid var(--border-color)',
                            boxShadow: '-10px 0 40px rgba(0, 0, 0, 0.35)',
                            transform: isShipSelectionPanelOpen ? 'translateX(0)' : 'translateX(100%)',
                            transition: 'transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
                            padding: '24px',
                            zIndex: 1000,
                            pointerEvents: isShipSelectionPanelOpen ? 'auto' : 'none',
                        }}
                    >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                            <h3 style={{ margin: 0, fontSize: '1.2rem' }}>Select Ship to Insert</h3>
                        </div>
                        <ShipRosterTable
                            roster={playerRoster}
                            enableSelection={false}
                            ignoreLock={true}
                            disabledShipIds={disabledShipIds}
                            onShipClick={(ship) => handleOpenInfoShipPanel(ship)}
                        />
                    </div>

                    {/* Tier 2: Ship Info Panel Overlay */}
                    <div
                        onClick={(e) => {
                            // Close ONLY when clicking the backdrop area of Tier 2
                            if (e.target === e.currentTarget) {
                                e.stopPropagation();
                                handleCloseShipInfoPanel();
                            }
                        }}
                        style={{
                            position: 'fixed',
                            inset: 0,
                            zIndex: 1001,
                            pointerEvents: isShipInfoPanelOpen ? 'auto' : 'none',
                            transform: isShipInfoPanelOpen ? 'translateX(0)' : 'translateX(100%)',
                            transition: 'transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
                        }}
                    >
                        {activeOverlayShip != null && (
                            <ShipInfoPanel
                                shipData={activeOverlayShip}
                                modifyFleetCallback={handleFleetModification}
                            />
                        )}
                    </div>

                    {/* Tier 3: Extended Ship Info Panel Overlay */}
                    <div
                        onClick={(e) => {
                            // Close ONLY when clicking the backdrop area of Tier 3
                            if (e.target === e.currentTarget) {
                                e.stopPropagation();
                                handleCloseShipInfoPanelExtended();
                            }
                        }}
                        style={{
                            position: 'fixed',
                            inset: 0,
                            zIndex: 1002,
                            pointerEvents: isShipInfoPanelExtendedOpen ? 'auto' : 'none',
                            transform: isShipInfoPanelExtendedOpen ? 'translateX(0)' : 'translateX(100%)',
                            transition: 'transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
                        }}
                    >
                        {activeOverlayShip != null && (
                            <ShipInfoPanelExtended shipData={activeOverlayShip} />
                        )}
                    </div>
                </ModalBackdrop>
            </DndProvider>
        </>
    );
};


