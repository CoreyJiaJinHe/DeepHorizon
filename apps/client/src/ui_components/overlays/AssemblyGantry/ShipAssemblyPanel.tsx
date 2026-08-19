import React, { useState, useEffect } from 'react';
import styles from './ShipAssemblyPanel.module.css';
import { ResourceInputPanel, type ResourceInputState } from '../components/ResourceInputPanel';
import { PlusIcon } from '../components/PlusIcon'
import { PadlockIcon } from '../components/PadlockIcon'
import { type BaseApiPropsRareEarthsExtended } from './types'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

const SlotTimer: React.FC<{ endsAt: string | number | null | undefined }> = ({ endsAt }) => {
    // 1. Pass target endsAt explicitly to avoid referencing out-of-scope variables
    const calculateTimeLeft = (targetEndsAt: string | number | null | undefined) => {
        if (!targetEndsAt) return '';
        const difference = +new Date(targetEndsAt) - +new Date();
        if (difference <= 0) return 'Complete';

        const hrs = Math.floor(difference / (1000 * 60 * 60));
        const mins = Math.floor((difference / 1000 / 60) % 60);
        const secs = Math.floor((difference / 1000) % 60);

        return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };

    // 2. Wrap in an inline arrow function so calculateTimeLeft receives the 'endsAt' prop on mount
    const [timeLeft, setTimeLeft] = useState(() => calculateTimeLeft(endsAt));

    // Safely format the local string, falling back to empty if endsAt is missing
    const localEndTimeString = endsAt ? new Date(endsAt).toLocaleString() : '';

    useEffect(() => {
        // If there's no endsAt, we don't need to run an interval
        
        if (!endsAt) return;

        // Recalculate immediately when endsAt prop updates
        setTimeLeft(calculateTimeLeft(endsAt));

        const interval = setInterval(() => {
            setTimeLeft(calculateTimeLeft(endsAt));
        }, 1000);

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

export const ShipAssemblyPanel: React.FC<BaseApiPropsRareEarthsExtended> = ({
    apiUrl,
    isLoading,
    setIsLoading,
    error,
    setError,
    showRareEarths,
}) => {
    const queryClient = useQueryClient();
    const TOTAL_SLOTS = 10;

    const [isPanelOpen, setIsPanelOpen] = useState(false);
    const [selectedSlotIndex, setSelectedSlotIndex] = useState<number | null>(null);

    // ─── 1. FETCH SHIPYARD SLOTS ─────────────────────────────────────────────
    const {
        data: shipyardSlots = [],
        isFetching,
        isError,
        error: queryError,
    } = useQuery<ShipyardSlot[]>({
        queryKey: ['shipyardSlots', apiUrl],
        queryFn: async () => {
            const response = await fetch(`${apiUrl}/api/player/shipyard-slots`, {
                method: 'GET',
                credentials: 'include',
            });

            if (!response.ok) {
                throw new Error(`Failed to fetch slots: ${response.statusText}`);
            }

            const data = await response.json();
            if (data.success && Array.isArray(data.slots)) {
                return data.slots;
            }
            throw new Error('Invalid API response format');
        },
    });

    // Count how many slots do NOT have a 'locked' status directly from query state
    const unlockedSlotsCount = shipyardSlots.filter(
        (slot) => slot.availability !== 'locked'
    ).length;

    // Sync loading & error status up to parent frame props
    useEffect(() => {
        setIsLoading(isFetching);
    }, [isFetching, setIsLoading]);

    useEffect(() => {
        if (isError && queryError) {
            setError(queryError.message || 'Failed to load shipyard data.');
        }
    }, [isError, queryError, setError]);

    // ─── 2. MUTATIONS ────────────────────────────────────────────────────────
    const beginConstructMutation = useMutation({
        mutationFn: async (payload: ResourceInputState & { fastBuild: boolean; shipyardIndex: number }) => {
            const response = await fetch(`${apiUrl}/api/player/craft-ship`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify(payload),
            });

            if (!response.ok) {
                throw new Error(`Failed to initialize construction: ${response.statusText}`);
            }
            // Expected Data return format structure:
            // { shipyardIndex: X, startedAt: ISO, endsAt: ISO, displayDurationSeconds: Y }
            return response.json();
        },
        onMutate: () => {
            setError(null);
            setIsLoading(true);
        },
        onSuccess: () => {
            setIsLoading(false);
            queryClient.invalidateQueries({ queryKey: ['shipyardSlots'] });
            // Close the panel after starting construction
            setIsPanelOpen(false);
            setSelectedSlotIndex(null);
        },
        onError: (err: Error) => {
            setIsLoading(false);
            console.error('Error creating hull sequence:', err);
            setError(err.message || 'Failed to start construction sequence.');
        },
    });

    const instantConstructMutation = useMutation({
        mutationFn: async (shipyardIndex: number) => {
            const response = await fetch(`${apiUrl}/api/player/instant-construct-ship`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ shipyardIndex }),
            });

            const data = await response.json();
            if (!response.ok || !data.success) {
                throw new Error('Failed to execute instant construct');
            }
            return data;
        },
        onMutate: () => {
            setError(null);
            setIsLoading(true);
        },
        onSuccess: () => {
            setIsLoading(false);
            queryClient.invalidateQueries({ queryKey: ['shipyardSlots'] });
            // Reset slot selection and close overlay
            setSelectedSlotIndex(null);
        },
        onError: (err: Error) => {
            setIsLoading(false);
            console.error('Error executing instant construct sequence:', err);
            setError(err.message || 'Instant construction sequence failed.');
        },
    });

    const claimConstructMutation = useMutation({
        mutationFn: async (shipyardIndex: number) => {
            const response = await fetch(`${apiUrl}/api/player/claim-ship`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ shipyardIndex }),
            });

            if (!response.ok) {
                throw new Error(`Failed to claim construction: ${response.statusText}`);
            }
            return response.json();
        },
        onMutate: () => {
            setError(null);
            setIsLoading(true);
        },
        onSuccess: () => {
            setIsLoading(false);
            queryClient.invalidateQueries({ queryKey: ['shipyardSlots'] });
            // Invalidate roster queries across the app so other panels know a new ship exists.
            queryClient.invalidateQueries({ queryKey: ['playerRoster'] });
        },
        onError: (err: Error) => {
            setIsLoading(false);
            console.error('Error claiming ship:', err);
            setError(err.message || 'Failed to claim completed ship.');
        },
    });

    // ─── HANDLERS ───────────────────────────────────────────────────────────
    const handleSlotClick = (index: number, slot: ShipyardSlot) => {
        if (slot?.availability === 'locked') return;
        // Handle Occupied slot interactions
        if (slot?.availability === 'occupied' || slot?.endsAt) {
            handleOccupiedSlotClick(index, slot);
            return;
        }
        // Ready Slot: Launch overlay setup
        setSelectedSlotIndex(index);
        setIsPanelOpen(true);
    };

    const handleOccupiedSlotClick = (index: number, slot: ShipyardSlot) => {
        //console.log(`Occupied Bay Clicked (Index: ${index}). Hook endpoint for cancellation/acceleration next here.`, slot);

        const isAlreadyComplete = slot?.endsAt
            ? new Date(slot.endsAt).getTime() - Date.now() <= 0
            : false;

        if (isAlreadyComplete) {
            claimConstructMutation.mutate(index);
        } else {
            // Reuse selectedSlotIndex to track the clicked occupied bay
            setSelectedSlotIndex(index);
        }
    };

    const beginConstruct = async (resources: ResourceInputState, fastBuild: boolean) => {
        if (selectedSlotIndex === null) return;
        beginConstructMutation.mutate({
            shipyardIndex: selectedSlotIndex,
            fastBuild,
            ...resources,
        });
    };

    const instantConstruct = () => {
        if (selectedSlotIndex === null) return;
        instantConstructMutation.mutate(selectedSlotIndex);
    };

    return (
        <div className={styles.shipAssemblyWrapper}>
            <h2
                style={{
                    fontSize: '1.25rem',
                    fontWeight: '700',
                    padding: '0.5rem 0',
                    flexShrink: '0',
                    color: 'var(--color-text, #0f172a)',
                }}
            >
                Shipyard
            </h2>

            {/* Slide-out input panel element container overlay */}
            {isPanelOpen && (
                <ResourceInputPanel
                    mode="fastBuild"
                    isOpen={isPanelOpen}
                    onClose={() => setIsPanelOpen(false)}
                    showRareEarths={showRareEarths}
                    allowFastBuild={true}
                    title="Initiate Construction Matrix"
                    submitLabel="Begin Construction"
                    submittingLabel="Laying Down Hull..."
                    minResourceLimit={10}
                    maxResourceLimit={1000}
                    minRareEarthsLimit={0}
                    maxRareEarthsLimit={1000}
                    onSubmit={beginConstruct}
                />
            )}

            {/* Instant Finish Modal Panel */}
            {!isPanelOpen &&
                selectedSlotIndex !== null &&
                shipyardSlots[selectedSlotIndex]?.availability === 'occupied' &&
                !shipyardSlots[selectedSlotIndex]?.isComplete && (
                    <InstantConstructModal
                        bayIndex={selectedSlotIndex}
                        onConfirm={instantConstruct}
                        onClose={() => setSelectedSlotIndex(null)}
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
            ) 
            // : error && shipyardSlots.length === 0 ? (
            //     <div className={styles.shipAssemblyErrorBanner}>{error}</div>
            // ) 
            : (
                <div className={styles.shipAssemblyScrollFrame}>
                    <div className={styles.shipAssemblyGrid}>
                        {shipyardSlots.map((slot, index) => {
                            const isLocked = slot?.availability === 'locked';
                            const isOccupied = slot?.availability === 'occupied' || !!slot?.endsAt;
                            const isAlreadyComplete = slot?.endsAt
                                ? new Date(slot.endsAt).getTime() - Date.now() <= 0
                                : false;

                            return (
                                <div
                                    key={index}
                                    onClick={() => handleSlotClick(index, slot)}
                                    className={`${styles.drydockSlotBay} ${
                                        isLocked ? styles.drydockSlotLocked : ''
                                    } ${
                                        isOccupied
                                            ? styles.drydockSlotOccupied
                                            : styles.drydockSlotReady
                                    }`}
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
                                            {!isAlreadyComplete ? (
                                                <SlotTimer endsAt={slot.endsAt} />
                                            ) : (
                                                <span className={styles.slotTimerCountdown}>00:00:00</span>
                                            )}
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
interface InstantConstructModalProps {
    bayIndex: number;
    onConfirm: () => void;
    onClose: () => void;
}

export const InstantConstructModal: React.FC<InstantConstructModalProps> = ({
    bayIndex,
    onConfirm,
    onClose,
}) => {
    return (
        <div className={styles.shipAssemblyOverlayBackdrop} onClick={onClose}>
            <div className={styles.shipAssemblyOverlayCard} onClick={(e) => e.stopPropagation()}>
                <h3 className={styles.shipAssemblyOverlayTitle}>Accelerate Construction</h3>

                <p className={styles.shipAssemblyOverlayDescription}>
                    Do you want to finish construction immediately in Bay {String(bayIndex + 1)}?
                </p>

                <div className={styles.shipAssemblyCostDisplay}>
                    Cost: <strong>1 Instant Construct Material</strong>
                </div>

                <div className={styles.shipAssemblyOverlayButtonGroup}>
                    <button className={styles.shipAssemblyConfirmBtn} onClick={onConfirm}>
                        Yes
                    </button>
                    <button className={styles.shipAssemblyCancelBtn} onClick={onClose}>
                        No
                    </button>
                </div>
            </div>
        </div>
    );
};