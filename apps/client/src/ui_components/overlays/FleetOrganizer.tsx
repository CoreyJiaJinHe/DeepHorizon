import React, { useState, useEffect, useRef } from 'react';
import type { PlayerRoster, PlayerRosterEntry } from '@deephorizon/shared';
import { ShipRosterTable } from './components/ShipRosterTable';
import { ShipInfoPanel } from './components/ShipInfoPanel'
import { ShipInfoPanelExtended } from './components/ShipInfoPanelExtended'

interface FleetOrganizerProps {
    apiUrl: string;
    onBack: () => void;
}


// Updated interface to include slots structure
interface FleetConfig {
    id?: number;
    name?: string;
    slots?: PlayerRosterEntry[];
}

// Fixed 6-slot capacity for 2x3 grid
const SLOT_COUNT = 6;

export const FleetOrganizer: React.FC<FleetOrganizerProps> = ({ apiUrl, onBack }) => {
    const [playerRoster, setPlayerRoster] = useState<PlayerRoster>([]);
    const [fleets, setFleets] = useState<FleetConfig[]>([]);

    const [currentFleetIndex, setCurrentFleetIndex] = useState<number>(0);


    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [activeOverlayShip, setActiveOverlayShip] = useState<PlayerRosterEntry | null>(null);
    const [isShipInfoPanelOpen, setIsShipInfoPanelOpen] = useState<boolean>(false);
    const [isShipInfoPanelExtendedOpen, setIsShipInfoPanelExtendedOpen] = useState<boolean>(false);

    const [isShipSelectionPanelOpen, setIsShipSelectionPanelOpen] = useState<boolean>(false);
    const [targetSwapSlot, setTargetSwapSlot] = useState<number | null>(null);

    // Controlled state for editing the fleet name
    const [fleetNameInput, setFleetNameInput] = useState<string>('');

    // Keep fleet name input synced when the active fleet changes or fleets data loads
    useEffect(() => {
        const currentFleet = fleets[currentFleetIndex];
        setFleetNameInput(currentFleet?.name || `Fleet ${currentFleetIndex + 1}`);
    }, [fleets, currentFleetIndex]);

    // Safely retrieve slots from the first fleet or fall back to an empty array
    // Retrieve active fleet slots and fill array up to 6 positions with nulls if sparse or missing
    const rawSlots = fleets[currentFleetIndex]?.slots || [];
    const normalizedSlots: (PlayerRosterEntry | null)[] = Array.from({ length: SLOT_COUNT }, (_, i) => rawSlots[i] ?? null);

    const handleFleetModification = async (movingShip: PlayerRosterEntry) => {
        console.log("TargetSwapSlot", targetSwapSlot)
        // targetSwapSlot represents the destination slotIndex clicked by the user
        if (targetSwapSlot === null) return;

        // Find the currently active fleet based on your tab/index
        const activeFleet = fleets[currentFleetIndex];

        // Map your states to the backend payload
        const payload = {
            // If the fleet already exists in the DB, send its id. Otherwise, null.
            targetFleetId: activeFleet?.id ?? null,

            // Fleet numbers are 1-indexed (Fleet 1, Fleet 2, etc.)
            targetFleetNumber: currentFleetIndex +1,

            // The unique database ID of the ship being moved/added
            movingShipId: movingShip.playerShipId,

            // The destination slot index (0 to 5)
            toSlotIndex: targetSwapSlot,
        };
        console.log("The Payload", payload)
        
        try {
            setIsLoading(true);
            setError(null);

            const response = await fetch(`${apiUrl}/api/player/fleet-modification`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                credentials: 'include',
                body: JSON.stringify(payload),
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(result.message || 'Failed to modify fleet.');
            }

            // TODO: Trigger your data re-fetch function here (e.g., fetchFleetAndRosterData()) 
            // so the UI updates to reflect the new backend state.
            await fetchPlayerFleets();
            // Reset your modal/slot selection state on success
            setIsShipSelectionPanelOpen(false);
            setTargetSwapSlot(null);

        } catch (err: any) {
            console.error('Fleet modification error:', err);
            setError(err.message || 'An unexpected error occurred.');
        } finally {
            setIsLoading(false);
        }
    };

    const handleSelectShip = (ship: PlayerRosterEntry | null) => {
        //This should open the extended info panel
        if (ship) {
            console.log('Selected ship ID:', ship.id);
            handleOpenInfoShipPanelExtended(ship)
        }
    };
    const handleOpenInfoShipPanelExtended = (ship: PlayerRosterEntry) => {
        setActiveOverlayShip(ship);

        requestAnimationFrame(() => {
            setIsShipInfoPanelExtendedOpen(true);
        });
    }

    const handleOpenInfoShipPanel = (ship: PlayerRosterEntry) => {
        setActiveOverlayShip(ship);

        requestAnimationFrame(() => {
            setIsShipInfoPanelOpen(true);
        });
    };
    const handleCloseShipInfoPanelExtended = () => {
        setIsShipInfoPanelExtendedOpen(false);
        setTimeout(() => {
            setActiveOverlayShip(null);
        }, 400);
    }
    const handleCloseShipInfoPanel = () => {
        setIsShipInfoPanelOpen(false);
        setTimeout(() => {
            setActiveOverlayShip(null);
        }, 400);
    };

    const handleSwapClick = (slotIndex: number) => {
        console.log('Attempting Swap Click', isShipSelectionPanelOpen)
        setIsShipSelectionPanelOpen(true);
        setTargetSwapSlot(slotIndex);
    };
    const [unlockedFleetCount, setUnlockedFleetCount] = useState<number>(1);

    const fetchPlayerFleets = async () => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await fetch(`${apiUrl}/api/player/get-player-allowed-fleets`, {
                    method: 'GET',
                    credentials: 'include',
                });

                if (!response.ok) {
                    throw new Error(`Failed to fetch ships: ${response.statusText}`);
                }

                const data = await response.json();
                console.log('[FleetOrganizer] Response received:', data);


                if (data?.success) {
                    // Safely extract fleets and roster from data.data or fallback to top-level/empty array
                    const safeFleets = Array.isArray(data.data?.fleets)
                        ? data.data.fleets
                        : (Array.isArray(data.fleets) ? data.fleets : []);

                    const safeRoster = Array.isArray(data.data?.roster)
                        ? data.data.roster
                        : (Array.isArray(data.roster) ? data.roster : []);

                    setFleets(safeFleets);
                    setPlayerRoster(safeRoster);
                } else {
                    setFleets([]);
                    setPlayerRoster([]);
                    throw new Error(data?.message || "Invalid API response format");
                }
            } catch (err) {
                console.error("Error fetching fleets data:", err);
                setError("Failed to load fleets data.");
                setFleets([]);
            } finally {
                setIsLoading(false);
            }
        };

    useEffect(() => {
        // Only run fetch when the overlay is actually active/visible
        console.log('[FleetOrganizer] useEffect triggered. Target API URL:', apiUrl);
        
        const fetchPlayerUnlockedFleetCount = async () => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await fetch(`${apiUrl}/api/player/get-player-fleet-slots`, {
                    method: 'GET',
                    credentials: 'include',
                });

                if (!response.ok) {
                    throw new Error(`Failed to fetch fleet slot data: ${response.statusText}`);
                }

                const data = await response.json();
                console.log('[FleetOrganizer] Response received:', data);


                if (data?.success) {
                    const playerFleetSlots = data.data;
                    setUnlockedFleetCount(playerFleetSlots)
                } else {
                    setUnlockedFleetCount(1)
                    throw new Error(data?.message || "Invalid API response format");
                }
            } catch (err) {
                console.error("Error fetching fleet slot data:", err);
                setError("Failed to load fleet slot data.");
                setUnlockedFleetCount(1)
            } finally {
                setIsLoading(false);
            }
        }

        console.log("I am attempting to retrieve.")
        fetchPlayerFleets();
        fetchPlayerUnlockedFleetCount();
    }, [apiUrl]); // Only depend on apiUrl

    const handleClearAllShips = async () => {
        const activeFleet = fleets[currentFleetIndex];
        console.log(`[STUB] Clearing all ships for fleet ID: ${activeFleet?.id ?? currentFleetIndex + 1}`);

        try {
            // TODO: Replace with real API call
            // const response = await fetch(`${apiUrl}/api/player/clear-fleet`, {
            //     method: 'POST',
            //     headers: { 'Content-Type': 'application/json' },
            //     credentials: 'include',
            //     body: JSON.stringify({ fleetId: activeFleet?.id })
            // });
        } catch (err) {
            console.error("Error clearing fleet ships:", err);
        }
    };
    // Track whether a rename operation failed to briefly highlight the input box in red
    const [renameFailed, setRenameFailed] = useState<boolean>(false);

    const handleRenameFleet = async () => {
        const activeFleet = fleets[currentFleetIndex];
        const originalName = activeFleet?.name || `Fleet ${currentFleetIndex + 1}`;
        //console.log(`[STUB] Renaming fleet ID: ${activeFleet?.id ?? currentFleetIndex + 1} to "${fleetNameInput}"`);
        // Ensure we have a valid database ID before making the request
        if (!activeFleet?.id) {
            console.error("Cannot rename fleet: Missing valid playerFleetId.");
            setFleetNameInput(originalName);
            setRenameFailed(true);
            setTimeout(() => setRenameFailed(false), 1500);
            return;
        }

        try {
            const response = await fetch(`${apiUrl}/api/player/rename-fleet/${activeFleet.id}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ newName: fleetNameInput })
            });

            if (!response.ok) {
                throw new Error(`Failed to rename fleet: ${response.statusText}`);
            }

            const data = await response.json();

            if (data?.success) {
                // Update local state on success so the new name persists
                setFleets((prevFleets) =>
                    prevFleets.map((fleet, index) =>
                        index === currentFleetIndex ? { ...fleet, name: fleetNameInput } : fleet
                    )
                );
                setRenameFailed(false);
            } else {
                throw new Error(data?.message || "Rename failed");
            }
        } catch (err) {
            console.error("Error renaming fleet, reverting to original:", err);

            // Snap input back to original fleet name
            setFleetNameInput(originalName);

            // Trigger red highlight feedback on the input field
            setRenameFailed(true);
            setTimeout(() => setRenameFailed(false), 1500);
        }
    };
    // 1. Check how many non-null ships are in Fleet 1 (index 0)
    const fleet1Slots = fleets[0]?.slots?.filter((slot): slot is PlayerRosterEntry => slot !== null) || [];
    const isFleet1SingleShip = fleet1Slots.length === 1;

    // 2. Identify the ship currently occupying the target swap slot (if any)
    const activeFleet = fleets[currentFleetIndex];
    const targetSlotOccupant = (targetSwapSlot !== null && activeFleet?.slots)
        ? activeFleet.slots[targetSwapSlot]
        : null;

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
    const disabledShipIds: number[] = [];

    // Rule A: Fleet 1 sole ship protection
    if (isFleet1SingleShip) {
        disabledShipIds.push(fleet1Slots[0].playerShipId);
    }

    // Rule B: Disable target slot occupant itself from being re-selected in its own slot
    if (targetSlotOccupant?.playerShipId) {
        disabledShipIds.push(targetSlotOccupant.playerShipId);
    }

    // Rule C: Disable BENCH / UNASSIGNED ships that share a code with active fleet members
    playerRoster.forEach((ship) => {
        const isAlreadyInActiveFleet = activeFleetShipIds.has(ship.playerShipId);

        // Skip duplicate check for ships already in the active fleet to permit intra-fleet swaps
        if (!isAlreadyInActiveFleet) {
            if (ship.originalShipCode && activeFleetOriginalCodes.has(ship.originalShipCode)) {
                disabledShipIds.push(ship.playerShipId);
            }
        }
    });
    // console.log("Disabled Ships in ShipRosterTable",disabledShipIds)

    if (isLoading) {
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
                minHeight: 0, // Prevents flex container from overflowing parent
                overflow: 'hidden',
                padding: '16px',
                boxSizing: 'border-box'
            }}
            >
                <h2 style={{
                    fontSize: '1.25rem',
                    fontWeight: '700',
                    padding: '0.5rem 0',
                    flexShrink: '0',
                    color: 'var(--color-text, #0f172a)'
                }}>Fleet Organizer</h2>
                {/* <p>API URL: {String(apiUrl)}</p>
                <p>Roster Count: {playerRoster.length}
                </p>
                <p>
                    {fleets.length}
                </p> */}
                {/* Header Control Bar */}
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    width: '100%',
                    maxWidth: '800px',
                    gap: '16px',
                    margin: '8px 0',
                    flexShrink: 0
                }}>

                    {/* Horizontal Radial Fleet Wheel Selector */}
                    <HorizontalFleetSelectorWheel
                        selectedFleet={currentFleetIndex + 1}
                        unlockedCount={unlockedFleetCount}
                        onSelectFleet={(fleetNum) => setCurrentFleetIndex(fleetNum - 1)}
                    />
                    {/* Clear All Ships Button */}
                    <button
                        onClick={handleClearAllShips}
                        style={{
                            background: 'transparent',
                            border: 'none',
                            color: '#ef4444',
                            fontWeight: '600',
                            fontSize: '0.9rem',
                            cursor: 'pointer',
                            padding: '6px 12px',
                            transition: 'opacity 0.2s ease'
                        }}
                    >
                        Clear All Ships
                    </button>

                    {/* Fleet Name Input & Rename Button Group */}
                    <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px'
                    }}>
                        <label
                            htmlFor="fleet-name-input"
                            style={{
                                fontSize: '1.5rem',
                                fontWeight: '600',
                                color: '#475569'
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
                                transition: 'border-color 0.2s ease, background-color 0.2s ease'
                            }}
                        />
                        <button
                            onClick={handleRenameFleet}
                            style={{
                                padding: '6px 12px',
                                fontSize: '1.5rem',
                                fontWeight: '600',
                                backgroundColor: '#3b82f6',
                                color: '#ffffff',
                                border: 'none',
                                borderRadius: '4px',
                                cursor: 'pointer'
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
                    marginTop: '16px'
                }}>
                    {(() => {
                        const firstEmptyIndex = normalizedSlots.findIndex((slot) => slot === null);

                        return normalizedSlots.map((shipData, index) => (
                            <FleetOrganizerShipCard
                                key={shipData?.id ?? `empty-slot-${index}`}
                                shipData={shipData}
                                slotIndex={index}
                                isFirstEmptySlot={index === firstEmptyIndex} // <--- Pass true only for the first null slot
                                InfoFunctionCallback={() => handleSelectShip(shipData)}
                                onSwapClick={() => handleSwapClick(index)}
                            />
                        ));
                    })()}
                </div>
            </div>
            <div className="closable-overlay"
                onClick={() => {
                    setIsShipSelectionPanelOpen(false)
                    setIsShipInfoPanelOpen(false);
                }} // Optional: click backdrop to close
                style={{
                    position: 'fixed',
                    inset: '0',
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 1000,
                    margin: 0,
                    padding: 0,
                    boxSizing: 'border-box',
                    // Smoothly fade backdrop in/out alongside the panel
                    opacity: isShipSelectionPanelOpen ? 1 : 0,
                    pointerEvents: isShipSelectionPanelOpen ? 'auto' : 'none',
                    transition: 'opacity 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
                }}>
                <div
                    onClick={(e) => e.stopPropagation()} // Prevent backdrop click from closing when clicking inside panel
                    style={{
                        position: 'fixed',
                        top: '0',
                        bottom: '0',
                        right: '0',
                        width: 'max-content', /* Increased canvas size width */
                        boxSizing: 'border-box',

                        background: 'var(--bg-overlay)',
                        borderLeft: '1px solid var(--border-color)',
                        boxShadow: '-10px 0 40px rgba(0, 0, 0, 0.35)',

                        /* Slide out transition mechanics requiring the panel to stay mounted */
                        transform: isShipSelectionPanelOpen ? 'translateX(0)' : 'translateX(100%)',
                        transition: 'transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
                        zIndex: '1000',
                    }}

                >

                    <ShipRosterTable
                        roster={playerRoster}
                        enableSelection={false} // Hides checkboxes and select column header
                        ignoreLock={true}       // Allows clicking locked ships to inspect them
                        disabledShipIds={disabledShipIds} // <--- Prevent clicking the last Fleet 1 flagship
                        onShipClick={(ship) => handleOpenInfoShipPanel(ship)}
                    />

                </div>
                <div
                    onClick={(e) => {
                        e.stopPropagation(); // Stops event from reaching Backdrop 1
                        handleCloseShipInfoPanel(); // Closes ONLY ShipInfoPanel
                    }}
                    style={{
                        position: 'fixed',
                        inset: '0',
                        zIndex: 1001,
                        transform: isShipInfoPanelOpen ? 'translateX(0)' : 'translateX(100%)',
                        transition: 'transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
                    }}
                >
                    {activeOverlayShip != null && (
                        <ShipInfoPanel
                            shipData={activeOverlayShip}
                            modifyFleetCallback={handleFleetModification}
                            callbackfunction2={undefined}
                        />
                    )}
                </div>
            </div>
            <div
                onClick={(e) => {
                    e.stopPropagation(); // Stops event from reaching Backdrop 1
                    handleCloseShipInfoPanelExtended(); // Closes ONLY ShipInfoPanel
                }}
                style={{
                    position: 'fixed',
                    inset: '0',
                    zIndex: 1002,
                    pointerEvents: isShipInfoPanelExtendedOpen ? 'auto' : 'none',
                    transform: isShipInfoPanelExtendedOpen ? 'translateX(0)' : 'translateX(100%)',
                    transition: 'transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
                }}
            >
                {activeOverlayShip != null && (
                    <ShipInfoPanelExtended
                        shipData={activeOverlayShip}
                    />
                )}
            </div>
        </>
    );
};

/* -------------------------------------------------------------------------- */
/*                      Fleet Organizer Ship Card Component                    */
/* -------------------------------------------------------------------------- */

interface FleetOrganizerShipCardProps {
    shipData: PlayerRosterEntry | null;
    slotIndex: number;
    isFirstEmptySlot?: boolean;
    InfoFunctionCallback: (ship: PlayerRosterEntry) => void;
    // callbackfunction2: () => void;
    onSwapClick: () => void;
}

import styles from './FleetOrganizerShipCard.module.css';
import { HorizontalFleetSelectorWheel } from './components/HorizontalFleetSelectorWheel';
import { HealthBar } from './components/HealthBarComponent';
import { StarRating } from './components/StarRatingComponent';

export const FleetOrganizerShipCard: React.FC<FleetOrganizerShipCardProps> = ({
    shipData,
    isFirstEmptySlot = false,
    InfoFunctionCallback,
    // callbackfunction2,
    onSwapClick
}) => {

    const [imageError, setImageError] = useState(false);
    // Empty Slot Fallback State
    if (!shipData) {
        return (
            <div className={styles.FleetOrganizerShipCardContainer} style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                minHeight: '140px',
                border: '2px dashed #cbd5e1',
                borderRadius: '8px',
                backgroundColor: 'rgba(241, 245, 249, 0.5)'
            }}>
                {isFirstEmptySlot && (
                    <button
                        onClick={onSwapClick}
                        style={{
                            padding: '12px 28px',
                            fontSize: '1rem',
                            fontWeight: '600',
                            color: '#ffffff',
                            backgroundColor: '#3b82f6',
                            border: 'none',
                            borderRadius: '6px',
                            cursor: 'pointer',
                            boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
                            transition: 'background-color 0.2s ease'
                        }}
                    >
                        Swap
                    </button>
                )}
            </div>
        );
    }
    // console.log(shipData)
    return (
        <div style={{ width: '100%', height: '100%' }}>
            <div
                className={styles.FleetOrganizerShipCardContainer}
                style={{
                    display: 'flex',
                    alignItems: 'stretch',
                    justifyContent: 'space-between',
                    boxSizing: 'border-box',
                    width: '100%',
                    height: '100%',
                    minHeight: '140px',
                    padding: '12px',
                    gap: '12px',
                    border: '2px solid #cbd5e1',
                    borderRadius: '8px',
                    backgroundColor: 'rgba(241, 245, 249, 0.5)'
                }}
            >
                {/* Left Stack: Capped at 50% max-width */}
                <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    width: '50%',
                    maxWidth: '50%',
                    height: '100%',
                    flexShrink: 0
                }}>
                    {/* Header Row */}
                    <div
                        className={styles.FleetOrganizerShipCardHeaderRow}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            overflow: 'hidden',
                            padding: '5px'
                        }}
                    >
                        <span style={{
                            whiteSpace: 'nowrap',
                            textOverflow: 'ellipsis',
                            overflow: 'hidden',
                            fontWeight: '600',
                            fontSize: '1.5rem',
                            color: '#0f172a',
                        }}>
                            <p>{shipData.name} Lvl {shipData.level} | <StarRating rating={shipData.limitBreakCount} /></p>
                                
                        </span>
                        <div style={{
                            width: '20%',
                            marginLeft: 'auto',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'flex-end'
                        }}>
                            <HealthBar
                                currentHp={shipData.currentHp}
                                maxHp={shipData.maxHp}
                                height={15}
                            />
                        </div>
                    </div>

                    {/* Image Container (~80% remaining height) */}
                    <div
                        className={styles.FleetOrganizerShipCardImageContainer}
                        style={{
                            width: '100%',
                            flex: 1,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            borderRadius: '6px',
                            overflow: 'hidden',
                            backgroundColor: 'rgba(203, 213, 225, 0.3)'
                        }}
                    >
                        {shipData.imageUrl && !imageError ? (
                            <img
                                src={shipData.imageUrl}
                                alt="Ship"
                                onError={() => setImageError(true)}
                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                            />
                        ) : null}
                    </div>
                </div>

                {/* Right Stack: Action Buttons */}
                <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'flex-end',
                    flex: 1,
                    minWidth: '0'
                }}>
                    <div className={styles.FleetOrganizerShipCardSimpleStats}>
                        <label>

                        </label>
                    </div>
                    <div
                        className={styles.FleetOrganizerShipCardButtonContainer}
                        style={{
                            display: 'flex',
                            gap: '6px',
                            width: '100%'
                        }}
                    >
                        <button
                            onClick={() => InfoFunctionCallback(shipData)}
                            style={{
                                flex: 1,
                                padding: '8px 4px',
                                fontSize: '0.8rem',
                                fontWeight: '600',
                                color: '#ffffff',
                                backgroundColor: '#3b82f6',
                                border: 'none',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
                                transition: 'background-color 0.2s ease',
                                whiteSpace: 'nowrap'
                            }}
                        >
                            Info
                        </button>
                        <button
                            onClick={() => onSwapClick()}
                            style={{
                                flex: 1,
                                padding: '8px 4px',
                                fontSize: '0.8rem',
                                fontWeight: '600',
                                color: '#ffffff',
                                backgroundColor: '#3b82f6',
                                border: 'none',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
                                transition: 'background-color 0.2s ease',
                                whiteSpace: 'nowrap'
                            }}
                        >
                            Swap
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

