import React, { useState, useEffect } from 'react';
import styles from './ShipAssemblyPanel.module.css';
import { ResourceInputPanel, type ResourceInputState } from '../components/ResourceInputPanel';
import {PlusIcon} from '../components/PlusIcon'
import {PadlockIcon} from '../components/PadlockIcon'


const SlotTimer: React.FC<{ endsAt: string | number | null | undefined }> = ({ endsAt }) => {
        

    const [timeLeft, setTimeLeft] = useState('');

    // Safely format the local string, falling back to empty if endsAt is missing
    const localEndTimeString = endsAt ? new Date(endsAt).toLocaleString() : '';
    
    useEffect(() => {
        // If there's no endsAt, we don't need to run an interval
        if (!endsAt) return;
        const updateTimer = () => {
            const difference = +new Date(endsAt) - +new Date();
            if (difference <= 0) {
                setTimeLeft('Complete');
                return;
            }
            const hrs = Math.floor(difference / (1000 * 60 * 60));
            const mins = Math.floor((difference / 1000 / 60) % 60);
            const secs = Math.floor((difference / 1000) % 60);

            setTimeLeft(`${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`);
        };

        updateTimer();
        const interval = setInterval(updateTimer, 1000);
        return () => clearInterval(interval);
    }, [endsAt]);

    return (
        <div className={styles.slotTimerDisplay} title={`Est. Completion Time: ${localEndTimeString}`}>
            <span className={styles.slotTimerCountdown}>{timeLeft}</span>
        </div>
    );
};


export interface ShipyardSlot {
    shipyardIndex: number;
    availability: 'available' | 'occupied' | 'locked';
    shipTemplateCode?: string | null;
    startedAt?: string | number | null; // Adjust type (string, number, Date) based on your API
    endsAt?: string | number | null;     // Adjust type based on your API
    displayDurationSeconds?: number;
    isComplete?: boolean;
}

interface ShipAssemblyProps {
    apiUrl: string;
    isLoading: boolean;
    setIsLoading: React.Dispatch<React.SetStateAction<boolean>>;
    error: string | null;
    setError: React.Dispatch<React.SetStateAction<string | null>>;
    showRareEarths: boolean; // Control flag for rare earths visibility
}

export const ShipAssemblyPanel: React.FC<ShipAssemblyProps> = ({
    apiUrl,
    isLoading,
    setIsLoading,
    error,
    setError,
    showRareEarths,
}) => {
    const [unlockedSlotsCount, setUnlockedSlotsCount] = useState<number>(0);
    const [shipyardSlots, setShipyardSlots] = useState<ShipyardSlot[]>([]);

    const TOTAL_SLOTS = 10;
    useEffect(() => {
        const fetchSlots = async () => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await fetch(`${apiUrl}/api/player/shipyard-slots`, {
                    method: 'GET',
                    credentials: 'include',
                });
                
                if (!response.ok) {
                    throw new Error(`Failed to fetch slots: ${response.statusText}`);
                }

                const data = await response.json();

                if (data.success && Array.isArray(data.slots)) {
                    // Store the full array of 10 slots
                    setShipyardSlots(data.slots);

                    // Count how many slots do NOT have a 'locked' status
                    const unlockedCount = data.slots.filter(
                        (slot: any) => slot.availability !== 'locked'
                    ).length;
                    console.log(shipyardSlots)
                    setUnlockedSlotsCount(unlockedCount);
                } else {
                    throw new Error("Invalid API response format");
                }
            } catch (err) {
                console.error("Error fetching shipyard slots:", err);
                setError("Failed to load shipyard data.");
                setUnlockedSlotsCount(2); // Balanced visual fallback
                const fallbackSlots = Array.from({ length: TOTAL_SLOTS }, (_, i) => ({
                    shipyardIndex: i,
                    availability: i < 2 ? 'available' as const : 'locked' as const,
                }));
                setShipyardSlots(fallbackSlots);
            } finally {
                setIsLoading(false);
            }
        };
        fetchSlots();
    }, [apiUrl, setError]);

    const [isPanelOpen, setIsPanelOpen] = useState(false);
    const [selectedSlotIndex, setSelectedSlotIndex] = useState<number | null>(null);
    const handleSlotClick = (index: number, slot: any) => {
        if (slot?.availability === 'locked') return;

        // Handle Occupied slot interactions
        if (slot?.availability === 'occupied' || slot?.endsAt) {
            handleOccupiedSlotClick(index, slot);
            return
        }

        // Ready Slot: Launch overlay setup
        setSelectedSlotIndex(index);
        setIsPanelOpen(true);
    };
    const handleOccupiedSlotClick = (index: number, slot: any) => {
        console.log(`Occupied Bay Clicked (Index: ${index}). Hook endpoint for cancellation/acceleration next here.`, slot);
        // This is prepared for your next route requirement.
        claimConstruct(index)
        console.log("A ship has been constructed.")
    };


    const beginConstruct = async (resources: ResourceInputState, fastBuild: boolean) => {
        if (selectedSlotIndex === null) return;
        try {
            const response = await fetch(`${apiUrl}/api/player/craft-ship`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({
                    shipyardIndex: selectedSlotIndex,
                    fastBuild,
                    ...resources
                }),
            });

            if (!response.ok) {
                throw new Error(`Failed to initialize construction: ${response.statusText}`);
            }

            const data = await response.json();

            // Expected Data return format structure:
            // { shipyardIndex: X, startedAt: ISO, endsAt: ISO, displayDurationSeconds: Y }
            setShipyardSlots((prevSlots) => {
                const copy = [...prevSlots];
                copy[data.shipyardIndex] = {
                    ...copy[data.shipyardIndex],
                    availability: 'occupied',
                    startedAt: data.startedAt,
                    endsAt: data.endsAt,
                    displayDurationSeconds: data.displayDurationSeconds
                };
                return copy;
            });

        } catch (err) {
            console.error("Error creating hull sequence:", err);
            throw err;
        }
    };

    const instantConstruct = async () => {

    }

    const claimConstruct = async (index: number) => {
        console.log(index)
        if (index === null) return;

        try {
            const response = await fetch(`${apiUrl}/api/player/claim-ship`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({
                    shipyardIndex: index
                }),
            });

            if (!response.ok) {
                throw new Error(`Failed to claim construction: ${response.statusText}`);
            }

            const data = await response.json();
            console.log(data)
            setShipyardSlots((prevSlots) => {
                const copy = [...prevSlots];

                // Reset the target slot to its default empty state
                copy[data.shipyardIndex] = {
                    shipyardIndex: data.shipyardIndex,
                    availability: 'available',
                    shipTemplateCode: null,
                    startedAt: null,
                    endsAt: null,
                    displayDurationSeconds: 0,
                    isComplete: false,
                };
                return copy;
            });

        } catch (err) {
            console.error("Error creating hull sequence:", err);
            throw err;
        }
    };

    return (
        <div className={styles.shipAssemblyWrapper}>
            <h2 style ={{fontSize: '1.25rem', fontWeight: '700', padding: '0.5rem 0'}}>Shipyard</h2>
            {/* Slide-out input panel element container overlay */}
            {isPanelOpen && (
                <ResourceInputPanel
                    isOpen={isPanelOpen}
                    onClose={() => setIsPanelOpen(false)}
                    showRareEarths={showRareEarths}
                    allowFastBuild={true}
                    onSubmit={beginConstruct}
                />
            )}
            <div className={styles.shipAssemblyMetaHeader}>
                <p style={{ margin: 0 }}>Select an available drydock slot to initiate active hull laying sequence.</p>
                <div className={styles.shipAssemblyMetaStatus}>
                    Status Matrix: {unlockedSlotsCount} / {TOTAL_SLOTS} Active Bays
                </div>
            </div>

            {isLoading ? (
                <div className={styles.shipAssemblyQueryLoading}>
                    Querying structural manifest registers...
                </div>
            ) : error && shipyardSlots.length === 0 ? (
                <div className={styles.shipAssemblyErrorBanner}>{error}</div>
            ) : (
                <div className={styles.shipAssemblyScrollFrame}>
                    <div className={styles.shipAssemblyGrid}>
                        {shipyardSlots.map((slot, index) => {
                            const isLocked = slot?.availability === 'locked';
                            const isOccupied = slot?.availability === 'occupied' || !!slot?.endsAt;
                            // Check if the timer has already expired based on current time
                            const isAlreadyComplete = slot?.endsAt ? (new Date(slot.endsAt).getTime() - Date.now() <= 0) : false;

                            return (
                                <div
                                    key={index}
                                    onClick={() => handleSlotClick(index, slot)}
                                    className={`${styles.drydockSlotBay} ${isLocked ? styles.drydockSlotLocked : ''} ${isOccupied ? styles.drydockSlotOccupied : styles.drydockSlotReady}`}
                                >
                                    {!isOccupied && (
                                        <span className={styles.bayLabel}>
                                            Bay {String(index + 1).padStart(2, '0')}
                                        </span>
                                    )}

                                    {isLocked ? (
                                        <div className={styles.bayStatusIndicator}>
                                            <PadlockIcon className={styles.bayIcon} />
                                            <span>Locked</span>
                                        </div>
                                    ) : isOccupied ? (
                                        <div className={styles.bayStatusIndicator}>
                                            <span className={styles.statusTextOccupied}>
                                                {isAlreadyComplete ? 'Completed' : 'Constructing...'}
                                            </span>
                                            <SlotTimer endsAt={slot.endsAt} />
                                        </div>
                                    ) : (
                                        <div className={styles.bayStatusIndicator}>
                                            <PlusIcon className={styles.bayIcon} />
                                            <span className={styles.statusTextReady}>Ready</span>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

        </div>
    );
};
