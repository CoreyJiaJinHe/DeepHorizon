import React, { useState, useEffect } from 'react';
import styles from './ShipAssemblyPanel.module.css';
import { ResourceInputPanel, type ResourceInputState } from '../../shared_components/ResourceInputPanel';
import { PlusIcon } from '../../shared_components/stat_icons/PlusIcon'
import { PadlockIcon } from '../../shared_components/stat_icons/PadlockIcon'
import { SlotTimer } from '../../shared_components/SlotTimer'
import { type BaseApiPropsRareEarthsExtended } from './types'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useGameInventoryData} from '../../../context/InventoryDataContext';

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

    const {resources, fetchResources} = useGameInventoryData();
    console.log(resources)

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

            fetchResources()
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

            fetchResources()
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

            fetchResources()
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
    const isMutationPending = 
    beginConstructMutation.isPending || 
    instantConstructMutation.isPending || 
    claimConstructMutation.isPending;

    // Sync loading & error status up to parent frame props
    useEffect(() => {
        setIsLoading(isFetching);
    }, [isFetching, isMutationPending, setIsLoading]);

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
    const { resources } = useGameInventoryData();
    
    const hasEnoughMaterial = (resources.instant_construction ?? 0) >= 1;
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

                {!hasEnoughMaterial && (
                    <p style={{ color: 'var(--color-error, #ef4444)', fontSize: '0.85rem', margin: '0.25rem 0 0 0', fontWeight: 600 }}>
                        Insufficient materials to accelerate construction.
                    </p>
                )}

                <div className={styles.shipAssemblyOverlayButtonGroup}>
                    <button 
                        className={styles.shipAssemblyConfirmBtn} 
                        onClick={onConfirm}
                        disabled={!hasEnoughMaterial}
                    >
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