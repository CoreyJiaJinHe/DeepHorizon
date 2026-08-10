import React, { useState, useEffect, useRef } from 'react';
import type { PlayerRoster, PlayerRosterEntry } from '@deephorizon/shared';
import { ShipRosterTable } from './components/ShipRosterTable';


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
const TOTAL_FLEETS = 10;

export const FleetOrganizer: React.FC<FleetOrganizerProps> = ({ apiUrl, onBack }) => {
    const [playerRoster, setPlayerRoster] = useState<PlayerRoster>([]);
    const [fleets, setFleets] = useState<FleetConfig[]>([]);

    const [currentFleetIndex, setCurrentFleetIndex] = useState<number>(0);
    const [unlockedFleetCount, setUnlockedFleetCount] = useState<number>(1);

    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [activeOverlayShip, setActiveOverlayShip] = useState<PlayerRosterEntry | null>(null);
    const [isShipSelectionPanelOpen, setIsShipSelectionPanelOpen] = useState<boolean>(false);
    const [targetSwapSlot, setTargetSwapSlot] = useState<number | null>(null);

    // Controlled state for editing the fleet name
    const [fleetNameInput, setFleetNameInput] = useState<string>('');

    // Keep fleet name input synced when the active fleet changes or fleets data loads
    useEffect(() => {
        const currentFleet = fleets[currentFleetIndex];
        setFleetNameInput(currentFleet?.name || `Fleet ${currentFleetIndex + 1}`);
    }, [fleets, currentFleetIndex]);

    //console.log('[FleetOrganizer] Component rendered. Current apiUrl:', apiUrl);
    // useEffect(() => {
    //     // Only run fetch when the overlay is actually active/visible
    //     console.log('[FleetOrganizer] useEffect triggered. Target API URL:', apiUrl);

    //     const fetchPlayerShipRoster = async () => {
    //         setIsLoading(true);
    //         setError(null);
    //         try {
    //             const response = await fetch(`${apiUrl}/api/player/get-ship-roster-detailed`, {
    //                 method: 'GET',
    //                 credentials: 'include',
    //             });

    //             if (!response.ok) {
    //                 throw new Error(`Failed to fetch ships: ${response.statusText}`);
    //             }

    //             const data = await response.json();
    //             console.log(data)

    //             if (data.success) {
    //                 const rosterData = Array.isArray(data.data) ? data.data : (Array.isArray(data.roster) ? data.roster : []);
    //                 setPlayerRoster(rosterData);
    //             } else {
    //                 setPlayerRoster([]);
    //                 throw new Error("Invalid API response format");
    //             }
    //         } catch (err) {
    //             console.error("Error fetching roster data:", err);
    //             setError("Failed to load roster data.");
    //             setPlayerRoster([]);
    //         } finally {
    //             setIsLoading(false);
    //         }
    //     };
    //     console.log("I am attempting to retrieve.")
    //     fetchPlayerShipRoster();
    // }, [apiUrl]); // Only depend on apiUrl

    // Safely retrieve slots from the first fleet or fall back to an empty array
    // Retrieve active fleet slots and fill array up to 6 positions with nulls if sparse or missing
    const rawSlots = fleets[currentFleetIndex]?.slots || [];
    const normalizedSlots: (PlayerRosterEntry | null)[] = Array.from({ length: SLOT_COUNT }, (_, i) => rawSlots[i] ?? null);

    const handleSelectShip = (shipId: number) => {
        console.log('Selected ship ID:', shipId);
    };

    const handleActionTwo = (shipData: PlayerRosterEntry) => {
        console.log('Secondary callback triggered for ship:', shipData);
    };

    const handleSwapClick = (slotIndex: number) => {
        setTargetSwapSlot(slotIndex);
        setIsShipSelectionPanelOpen(true);
    };

    useEffect(() => {
        // Only run fetch when the overlay is actually active/visible
        console.log('[FleetOrganizer] useEffect triggered. Target API URL:', apiUrl);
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
        console.log("I am attempting to retrieve.")
        fetchPlayerFleets();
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
                    <HorizontalFleetWheel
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
                    {normalizedSlots.map((shipData, index) => (
                        <FleetOrganizerShipCard
                            key={shipData?.id ?? `empty-slot-${index}`}
                            shipData={shipData}
                            slotIndex={index}
                            callbackFunction1={handleSelectShip}
                            callbackfunction2={() => shipData && handleActionTwo(shipData)}
                            onSwapClick={() => handleSwapClick(index)}
                        />
                    ))}
                </div>
            </div>
            {isShipSelectionPanelOpen ?? (
                <ShipRosterTable
                    roster={playerRoster}
                    enableSelection={false} // Hides checkboxes and select column header
                    ignoreLock={true}       // Allows clicking locked ships to inspect them
                    onShipClick={(ship: React.SetStateAction<PlayerRosterEntry | null>) => setActiveOverlayShip(ship)}
                />
            )}
        </>
    );
};

/* -------------------------------------------------------------------------- */
/*                        Horizontal Fleet Wheel Component                     */
/* -------------------------------------------------------------------------- */

interface HorizontalFleetWheelProps {
    selectedFleet: number; // 1-indexed (1 to 10)
    unlockedCount: number; // Fleets <= unlockedCount are available
    onSelectFleet: (fleetNum: number) => void;
}

const HorizontalFleetWheel: React.FC<HorizontalFleetWheelProps> = ({
    selectedFleet,
    unlockedCount,
    onSelectFleet
}) => {
    const wheelRef = useRef<HTMLDivElement>(null);

    // Track the leftmost visible item (ranges from 1 to 8 so 3 items always fit)
    const [windowStart, setWindowStart] = useState<number>(1);

    // Sync window if selectedFleet changes externally
    useEffect(() => {
        setWindowStart((prev) => {
            if (selectedFleet < prev) {
                return selectedFleet;
            } else if (selectedFleet > prev + 2) {
                return selectedFleet - 2;
            }
            return prev;
        });
    }, [selectedFleet]);

    // Attach native non-passive wheel listener directly to the DOM element
    useEffect(() => {
        const element = wheelRef.current;
        if (!element) return;

        let accumDelta = 0;
        const SENSITIVITY_THRESHOLD = 40;

        const handleNativeWheel = (e: WheelEvent) => {
            e.preventDefault();
            accumDelta += e.deltaY;

            if (Math.abs(accumDelta) >= SENSITIVITY_THRESHOLD) {
                if (accumDelta > 0) {
                    // Scroll down/right -> Slide window right
                    setWindowStart((prev) => Math.min(prev + 1, TOTAL_FLEETS - 2));
                } else {
                    // Scroll up/left -> Slide window left
                    setWindowStart((prev) => Math.max(prev - 1, 1));
                }
                accumDelta = 0;
            }
        };

        element.addEventListener('wheel', handleNativeWheel, { passive: false });

        return () => {
            element.removeEventListener('wheel', handleNativeWheel);
        };
    }, []);

    const visibleFleets = [windowStart, windowStart + 1, windowStart + 2];

    const canScrollLeft = windowStart > 1;
    const canScrollRight = windowStart < TOTAL_FLEETS - 2;

    const handleStepLeft = () => {
        if (canScrollLeft) {
            setWindowStart((prev) => Math.max(prev - 1, 1));
        }
    };

    const handleStepRight = () => {
        if (canScrollRight) {
            setWindowStart((prev) => Math.min(prev + 1, TOTAL_FLEETS - 2));
        }
    };

    return (
        <div
            ref={wheelRef}
            style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '16px',
                padding: '12px 24px',
                background: 'rgba(15, 23, 42, 0.05)',
                borderRadius: '32px',
                userSelect: 'none',
                cursor: 'ns-resize',
                margin: '8px 0',
                perspective: '400px', // Establishes 3D space for the wheel effect
                touchAction: 'none'
            }}
        >
            {/* Left End-Cap Indicator */}
            <button
    onClick={handleStepLeft}
    disabled={!canScrollLeft}
    aria-label={canScrollLeft ? "Scroll Left" : "Start of Fleets"}
    style={{
        background: 'none',
        border: 'none',
        color: canScrollLeft ? '#3b82f6' : '#94a3b8',
        cursor: canScrollLeft ? 'pointer' : 'default',
        padding: '0 4px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: canScrollLeft ? 1 : 0.5
    }}
>
    {canScrollLeft ? (
        <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 18l-6-6 6-6" />
        </svg>
    ) : (
        <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
            <line x1="12" y1="5" x2="12" y2="19" />
        </svg>
    )}
</button>


            {/* 3D Wheel Items */}
            <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '12px',
                transformStyle: 'preserve-3d'
            }}>
                {visibleFleets.map((fleetNum, index) => {
                    const isActive = fleetNum === selectedFleet;
                    const isUnlocked = fleetNum <= unlockedCount;

                    // Compute 3D wheel transforms based on position (0: left, 1: center, 2: right)
                    let transformStyle = 'rotateY(0deg) translateZ(0px) scale(1)';
                    if (index === 0) {
                        transformStyle = 'rotateY(25deg) translateZ(-15px) scale(0.88)';
                    } else if (index === 2) {
                        transformStyle = 'rotateY(-25deg) translateZ(-15px) scale(0.88)';
                    }

                    return (
                        <button
                            key={fleetNum}
                            disabled={!isUnlocked}
                            onClick={() => isUnlocked && onSelectFleet(fleetNum)}
                            style={{
                                width: '44px',
                                height: '44px',
                                borderRadius: '50%',
                                border: isActive ? '2px solid #2563eb' : '1px solid transparent',
                                backgroundColor: isActive 
                                    ? '#2563eb' 
                                    : isUnlocked 
                                        ? '#e2e8f0' 
                                        : '#94a3b8',
                                color: isActive 
                                    ? '#ffffff' 
                                    : isUnlocked 
                                        ? '#0f172a' 
                                        : '#64748b',
                                opacity: isUnlocked ? (index === 1 ? 1 : 0.75) : 0.35,
                                cursor: isUnlocked ? 'pointer' : 'not-allowed',
                                fontWeight: isActive ? '700' : '500',
                                fontSize: '0.95rem',
                                transform: transformStyle,
                                transition: 'transform 0.25s ease-out, background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease, opacity 0.2s ease',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0
                            }}
                        >
                            {fleetNum}
                        </button>
                    );
                })}
            </div>

            {/* Right End-Cap Indicator */}
            <button
    onClick={handleStepRight}
    disabled={!canScrollRight}
    aria-label={canScrollRight ? "Scroll Right" : "End of Fleets"}
    style={{
        background: 'none',
        border: 'none',
        color: canScrollRight ? '#3b82f6' : '#94a3b8',
        cursor: canScrollRight ? 'pointer' : 'default',
        padding: '0 4px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: canScrollRight ? 1 : 0.5
    }}
>
                {canScrollRight ? (
                    <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M9 18l6-6-6-6" />
                    </svg>
                ) : (
                    <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
                        <line x1="12" y1="5" x2="12" y2="19" />
                    </svg>
                )}
            </button>
        </div>
    );
};



/* -------------------------------------------------------------------------- */
/*                      Fleet Organizer Ship Card Component                    */
/* -------------------------------------------------------------------------- */

interface FleetOrganizerShipCardProps {
    shipData: PlayerRosterEntry | null;
    slotIndex: number;
    callbackFunction1: (shipId: number) => void;
    callbackfunction2: () => void;
    onSwapClick: () => void;
}

import styles from './FleetOrganizerShipCard.module.css';

export const FleetOrganizerShipCard: React.FC<FleetOrganizerShipCardProps> = ({
    shipData,
    callbackFunction1,
    callbackfunction2,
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
            </div>
        );
    }
    console.log(shipData)
    return (
        <div>
            <div className={styles.FleetOrganizerShipCardContainer} style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                minHeight: '140px',
                border: '2px dashed #cbd5e1',
                borderRadius: '8px',
                backgroundColor: 'rgba(241, 245, 249, 0.5)'
            }}>
                <div className={styles.FleetOrganizerShipCardHeaderRow}>
                    <label>
                        {shipData.name}  Lvl {shipData.level}
                    </label>
                </div>
                <div className={styles.FleetOrganizerShipCardImageContainer}
                style={{width:'100%', height:'30px'}}>
                    {shipData.imageUrl && !imageError ? (
                        <img 
                            src={shipData.imageUrl} 
                            alt="Ship" 
                            onError={() => setImageError(true)}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                    ) : null}
                </div>
                <div className={styles.FleetOrganizerShipCardFooter}>
                    <button onClick={() => callbackFunction1(shipData.id)} style={{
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
                    }}>Select</button>
                    <button onClick={callbackfunction2} style={{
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
                    }}>Swap</button>
                </div>
            </div>
        </div>
    );
};