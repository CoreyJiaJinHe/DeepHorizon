import React, { useState, useMemo, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { calculateRepairCosts, type PlayerRoster, type PlayerRosterEntry } from '@deephorizon/shared';
import { useGameInventoryData } from '../../../context/InventoryDataContext.tsx';
import { ShipRosterTable } from '../../shared_components/ShipRosterTable.tsx';
import {RepairBayShipCard} from './RepairBayShipCard.tsx'

import { ModalBackdrop } from '../../shared_components/ModalBackdrop.tsx';
import { InstantFinishRepairModal } from './InstantFinishRepairModal.tsx';
import { RepairPreviewModal } from './RepairBayPreviewModal.tsx';
//import rareEarthsIcon from '@assets/icons/rare_earths.png';

const mockRepairSlots: RepairDockSlotData[] = [
    {
        dockIndex: 0,
        availability: 'available',
        playerShipId: null,
        shipName: null,
        shipType: null,
        shipCode: null,
        level: null,
        startedAt: null,
        endsAt: null,
        isComplete: false,
    },
    {
        dockIndex: 1,
        availability: 'repairing',
        playerShipId: 404,
        shipName: 'HMS Illustrious',
        shipType: 'aircraft_carrier',
        shipCode: 'CV-05',
        level: 115,
        startedAt: new Date().toISOString(),
        // 45 minutes in the future to test active timer display
        endsAt: new Date(Date.now() + 45 * 60 * 1000).toISOString(),
        isComplete: false,
        imageUrl: '', // Triggers "No Art" fallback box
        currentHp: 450,
        maxHp: 1250,
        limitBreakCount: 3,
    },
    {
        dockIndex: 2,
        availability: 'locked',
        playerShipId: null,
        shipName: null,
        shipType: null,
        shipCode: null,
        level: null,
        startedAt: null,
        endsAt: null,
        isComplete: false,
    },
];

interface RepairBayProps {
    apiUrl: string;
    onBack: () => void;
}

interface RepairDockSlotData {
    imageUrl?: string;
    dockIndex: number;
    availability: 'locked' | 'available' | 'repairing' | 'completed';
    playerShipId: number | null;
    shipName: string | null;
    shipType: string | null;
    shipCode: string | null;
    level: number | null;
    startedAt: string | null;
    endsAt: string | null;
    isComplete: boolean;
    currentHp?: number;
    maxHp?: number;
    limitBreakCount?: number;
}

export const RepairBay: React.FC<RepairBayProps> = ({ apiUrl, onBack }) => {
    const queryClient = useQueryClient();
    const { resources, inventory, fetchResources, fetchInventory } = useGameInventoryData();

    // Load fresh inventory and resource data once when entering Assembly Gantry
    useEffect(() => {
        fetchInventory();
        fetchResources();
    }, [apiUrl, fetchInventory, fetchResources]);


    // --- Local UI State ---
    const [selectedDockIndex, setSelectedDockIndex] = useState<number | null>(null);
    const [selectedShipForRepair, setSelectedShipForRepair] = useState<PlayerRosterEntry | null>(null);
    const [isInstantRepairToggled, setIsInstantRepairToggled] = useState<boolean>(false);
    const [selectedShipImageError, setSelectedShipImageError] = useState<boolean>(false);

    const [isInstantFinishModalOpen, setIsInstantFinishModalOpen] = useState<boolean>(false);
    const [isRosterModalOpen, setIsRosterModalOpen] = useState<boolean>(false);
    const [isRepairPreviewOpen, setIsRepairPreviewOpen] = useState<boolean>(false);
    // --- Mutations ---
    const repairShipMutation = useMutation({
        mutationFn: async ({ playerShipId, dockIndex, instantRepair }: { playerShipId: number; dockIndex: number; instantRepair: boolean }) => {
            const response = await fetch(`${apiUrl}/api/player/repair-ship`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ playerShipId, dockIndex, instantRepair }),
            });

            const data = await response.json();
            if (!response.ok || !data.success) {
                throw new Error(data?.message || 'Failed to initiate repair');
            }
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['playerRepairDocksData', apiUrl] });
            queryClient.invalidateQueries({ queryKey: ['playerRosterDetailed', apiUrl] });
            fetchResources();
            setIsRepairPreviewOpen(false);
            setSelectedShipForRepair(null);
            setSelectedDockIndex(null);
        },
    });

    const instantFinishMutation = useMutation({
        mutationFn: async ({ dockIndex }: { dockIndex: number }) => {
            const response = await fetch(`${apiUrl}/api/player/repair-instant-ship`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ dockIndex }),
            });

            const data = await response.json();
            if (!response.ok || !data.success) {
                throw new Error(data?.message || 'Failed to instantly finish repair');
            }
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['playerRepairDocksData', apiUrl] });
            queryClient.invalidateQueries({ queryKey: ['playerRosterDetailed', apiUrl] });
            fetchInventory();
            setIsInstantFinishModalOpen(false);
            setSelectedDockIndex(null);
        },
    });

    // Fetch Repair Docks Data (which now includes auto-claim reconciliation and slot layouts)
    const {
        data: repairSlotsData,
        isPending: isSlotsLoading,
        error: fetchError,
    } = useQuery({
        queryKey: ['playerRepairDocksData', apiUrl],
        queryFn: async () => {
            const response = await fetch(`${apiUrl}/api/player/repair-docks-slots`, {
                method: 'GET',
                credentials: 'include',
            });

            if (!response.ok) {
                throw new Error(`Failed to fetch repair docks: ${response.statusText}`);
            }

            const data = await response.json();
            if (data?.success) {
                return (data.slots || []) as RepairDockSlotData[];
            } else {
                throw new Error(data?.message || 'Invalid API response format');
            }
        },
        refetchInterval: 10000, // Periodic refresh for timers
    });

    // Fetch Player Roster Data for selecting ships on empty docks
    const {
        data: rosterData,
    } = useQuery({
        queryKey: ['playerRosterDetailed', apiUrl],
        queryFn: async () => {
            const response = await fetch(`${apiUrl}/api/player/get-ship-roster-detailed`, {
                method: 'GET',
                credentials: 'include',
            });

            if (!response.ok) {
                throw new Error(`Failed to fetch roster: ${response.statusText}`);
            }
            const data = await response.json();
            console.log("data", data)
            const safeRoster: PlayerRoster =
                Array.isArray(data.data) ? data.data :
                    Array.isArray(data.roster) ? data.roster :
                        Array.isArray(data.data?.roster) ? data.data.roster : [];

            return safeRoster
        },
    });

    // 1. Create O(1) lookup map of the player roster by playerShipId
    const rosterMap = useMemo(() => {
        const map = new Map<number, any>();
        const rosterArray = Array.isArray(rosterData) ? rosterData : [];
        rosterArray.forEach((ship) => {
            if (ship?.playerShipId) {
                map.set(ship.playerShipId, ship);
            }
        });
        return map;
    }, [rosterData]);

    //const slots = mockRepairSlots || [];
    // 2. Enrich repair slots with live roster entry data (HP, Max HP formula, limit break count)
    const slots = mockRepairSlots
    useMemo(() => {
        const rawSlots = repairSlotsData || [];
        return rawSlots.map((slot) => {
            if (!slot.playerShipId) return slot;

            const rosterEntry = rosterMap.get(slot.playerShipId);
            if (!rosterEntry) return slot;

            // Calculate max HP matching backend formula: maxHp * (1 + 0.1 * limitBreakCount) + bonusCapHP
            const baseMax = rosterEntry.maxHp ?? 100;
            const lbCount = rosterEntry.limitBreakCount ?? 0;
            const bonusCap = rosterEntry.bonusCapHP ?? 0;
            const calculatedMaxHp = (baseMax * (1 + 0.1 * lbCount)) + bonusCap;

            return {
                ...slot,
                currentHp: rosterEntry.currentHp ?? baseMax,
                maxHp: calculatedMaxHp,
                limitBreakCount: lbCount,
                imageUrl: slot.imageUrl || rosterEntry.imageUrl || rosterEntry.shipTemplate?.imageUrl,
            };
        });
    }, [repairSlotsData, rosterMap]);

    // Slot click handler mapping interaction rules
    const handleSlotClick = (slot: RepairDockSlotData) => {
        if (slot.availability === 'locked') return;

        setSelectedDockIndex(slot.dockIndex);

        if (slot.availability === 'repairing' || slot.availability === 'completed') {
            setIsInstantFinishModalOpen(true);
        } else if (slot.availability === 'available') {
            setIsRosterModalOpen(true);
        }
    };



    // Triggered when a ship is selected inside ShipRosterTable
    const handleShipClick = (ship: PlayerRosterEntry) => {
        setSelectedShipForRepair(ship);
        setIsRepairPreviewOpen(true); // Open sliding right overlay preview
    };

    const closeAllPanels = () => {
        setIsRosterModalOpen(false);
        setIsRepairPreviewOpen(false);
        setIsInstantFinishModalOpen(false);
    };

    
    const missingHp = selectedShipForRepair ? Math.max(0, selectedShipForRepair.maxHp - selectedShipForRepair.currentHp) : 0;
    const repairCosts = selectedShipForRepair
        ? calculateRepairCosts(selectedShipForRepair.level, missingHp, selectedShipForRepair.tier ?? 1, selectedShipForRepair.shipType)
        : {};


    // Validate if player has sufficient resources & tokens
    const hasSufficientResources = useMemo(() => {
        if (!selectedShipForRepair) return false;
        if (missingHp <= 0) return false;
        // Check standard resource costs against resources
        for (const [resKey, requiredAmount] of Object.entries(repairCosts)) {
            const available = (resources as Record<string, number>)?.[resKey] ?? 0;
            if (available < (requiredAmount as number)) {
                return false;
            }
        }

        // If instant repair is toggled, ensure player has at least 1 instant_repair token
        if (isInstantRepairToggled) {
            const instantTokens = (resources as Record<string, number>)?.['instant_repair'] ?? 0;
            if (instantTokens < 1) {
                return false;
            }
        }

        return true;
    }, [resources, repairCosts, isInstantRepairToggled, selectedShipForRepair]);
    // Validate instant repair token for the instant-finish modal
    const hasInstantToken = useMemo(() => {
        const instantTokens = (resources as Record<string, number>)?.['instant_repair'] ?? 0;
        return instantTokens >= 1;
    }, [resources]);

    if (isSlotsLoading) {
        return <div style={{ padding: '32px', textAlign: 'center', color: '#888' }}>Loading Repair Bays...</div>;
    }

   return (
        <div className=""
        style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            width: '100%',
            height: '100%',
            minHeight: 0,
            overflow: 'hidden',
            boxSizing: 'border-box',
        }}>
            <h2
                style={{
                    fontSize: '1.25rem',
                    fontWeight: '700',
                    padding: '0.5rem 0',
                    flexShrink: '0',
                    color: 'var(--color-text)',
                }}
            >
                Repair Bay
            </h2>

            {/* Main content layout */}
            <div style={{
                padding: '16px',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
                width: '100%',
                flex: 1,
                overflowY: 'auto',
                boxSizing: 'border-box',
                position: 'relative',
            }}>
                {slots.map((slot) => (
                    <RepairBayShipCard
                        key={`repair-slot-${slot.dockIndex}`}
                        slot={slot}
                        onClick={() => handleSlotClick(slot)}
                    />
                ))}
            </div>

            {/* Instant Finish Modal */}
            {isInstantFinishModalOpen && (
                <ModalBackdrop onClose={() => setIsInstantFinishModalOpen(false)}>
            <InstantFinishRepairModal
                isOpen={isInstantFinishModalOpen}
                hasInstantToken={hasInstantToken}
                isPending={instantFinishMutation.isPending}
                onConfirm={() => {
                    if (selectedDockIndex !== null && hasInstantToken) {
                        instantFinishMutation.mutate({ dockIndex: selectedDockIndex });
                    }
                }}
                onClose={() => setIsInstantFinishModalOpen(false)}
            />
                </ModalBackdrop>
            )}

            {/* Right Sliding Drawer Panel: ShipRosterTable */}
            {isRosterModalOpen && (
                <ModalBackdrop onClose={closeAllPanels} style={{ justifyContent: 'flex-end' }}>
                <div
                    style={{
                        position: 'absolute',
                        top: 0,
                        right: 0,
                        bottom: 0,
                        backgroundColor: 'var(--bg-overlay)',
                        color: 'var(--color-text)',
                        borderLeft: '1px solid var(--border-color)',
                        zIndex: 10,
                        boxShadow: '-4px 0 20px rgba(0,0,0,0.2)',
                        display: 'flex',
                        flexDirection: 'column',
                        padding: '24px',
                        boxSizing: 'border-box',
                        overflowY: 'auto',
                    }}
                    onClick={(e) => e.stopPropagation()}
                >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                        <h3 style={{ margin: 0, fontSize: '1.2rem', color: 'var(--color-text)' }}>Select Ship to Repair</h3>
                    </div>

                    <div style={{ flex: 1, overflowY: 'auto' }}>
                        <ShipRosterTable
                            roster={rosterData || []}
                            onShipClick={handleShipClick}
                        />
                    </div>
                </div>
                </ModalBackdrop>
            )}

            {/* Sliding Right Overlay: Repair Preview & Configuration */}
            {isRepairPreviewOpen && selectedShipForRepair && (
                <ModalBackdrop onClose={() => setIsRepairPreviewOpen(false)} style={{ justifyContent: 'flex-end' }}>
                <RepairPreviewModal
                    isOpen={isRepairPreviewOpen}
                    selectedShipForRepair={selectedShipForRepair}
                    selectedShipImageError={selectedShipImageError}
                    setSelectedShipImageError={setSelectedShipImageError}
                    repairCosts={repairCosts}
                    isInstantRepairToggled={isInstantRepairToggled}
                    setIsInstantRepairToggled={setIsInstantRepairToggled}
                    hasSufficientResources={hasSufficientResources}
                    isPending={repairShipMutation.isPending}
                    onConfirm={() => {
                        if (selectedDockIndex !== null && selectedShipForRepair && hasSufficientResources) {
                            repairShipMutation.mutate({
                                playerShipId: selectedShipForRepair.playerShipId,
                                dockIndex: selectedDockIndex,
                                instantRepair: isInstantRepairToggled,
                            });
                        }
                    }}
                onClose={() => setIsRepairPreviewOpen(false)}
            />
                </ModalBackdrop>
            )}
        </div>
    );
};

// interface RepairBayShipCardProps {
//     slot: RepairDockSlotData;
//     onClick: () => void;
// }

// export const RepairBayShipCard: React.FC<RepairBayShipCardProps> = ({ slot, onClick }) => {
//     const [imageError, setImageError] = useState<boolean>(false);
//     const isLocked = slot.availability === 'locked';
//     const isOccupied = slot.availability === 'repairing' || slot.availability === 'completed';

//     return (
//         <div
//             onClick={onClick}
//             style={{
//                 minHeight: '200px',
//                 width: '100%',
//                 display: 'flex',
//                 alignItems: 'center',
//                 justifyContent: 'space-between',
//                 padding: '16px 24px',
//                 borderRadius: '8px',
//                 boxSizing: 'border-box',
//                 cursor: isLocked ? 'not-allowed' : 'pointer',
//                 border: '2px solid rgba(0,0,0,0.2)',
//                 backgroundColor: isLocked
//                     ? 'rgba(100, 100, 100, 0.1)'
//                     : 'var(--bg-main, #1e293b)',
//                 opacity: isLocked ? 0.6 : 1,
//                 transition: 'all 0.15s ease-in-out',
//             }}
//             title={isLocked ? "Slot locked. Fulfill requirements to unlock." : undefined}
//         >
//             {isLocked ? (
//                 <div style={{
//                     width: '100%',
//                     textAlign: 'center',
//                     color: '#888',
//                     display: 'flex',
//                     alignItems: 'center',
//                     justifyContent: 'center',
//                     gap: '8px',
//                     fontSize: '1rem'
//                 }}>
//                     <span style={{
//                         display: 'inline-flex',
//                         alignItems: 'center',
//                         verticalAlign: 'middle',
//                         lineHeight: 1,
//                         transform: 'translateY(-1px)'
//                     }}>
//                         <PadlockIcon style={{ width: '18px', height: '18px', fill: 'currentColor' }} />
//                     </span>
//                     <span>Locked Slot</span>
//                 </div>
//             ) : (
//                 <>
//                     {/* Left: Image Container (~80% remaining height / fixed dimensions fitting 200px card) */}
//                     <div
//                         style={{
//                             width: '250px',
//                             height: '150px',
//                             position: 'relative',
//                             borderRadius: '6px',
//                             overflow: 'hidden',
//                             backgroundColor: 'var(--bg-main, white)',
//                             border: '1px solid var(--modal-backdrop-bg, black)',
//                             boxSizing: 'border-box',
//                             flexShrink: 0,
//                         }}
//                     >
//                         {isOccupied && slot.imageUrl && !imageError ? (
//                             <>
//                                 <img
//                                     key={slot.imageUrl}
//                                     src={slot.imageUrl}
//                                     alt={slot.shipName ?? 'Ship'}
//                                     onError={() => setImageError(true)}
//                                     style={{
//                                         position: 'absolute',
//                                         top: 0,
//                                         left: 0,
//                                         width: '100%',
//                                         height: '100%',
//                                         objectFit: 'cover',
//                                         objectPosition: 'top center',
//                                     }}
//                                 />
//                                 {/* Bottom Gradient Overlay */}
//                                 <div
//                                     style={{
//                                         position: 'absolute',
//                                         bottom: 0,
//                                         left: 0,
//                                         right: 0,
//                                         height: '35%',
//                                         background: 'linear-gradient(to top, var(--modal-dialog-text, rgba(15, 23, 42, 0.85)) 0%, transparent 100%)',
//                                         pointerEvents: 'none',
//                                     }}
//                                 />
//                             </>
//                         ) : isOccupied ? (
//                             /* Fallback when occupied but no art / image error */
//                             <div
//                                 style={{
//                                     position: 'absolute',
//                                     top: 0,
//                                     left: 0,
//                                     width: '100%',
//                                     height: '100%',
//                                     display: 'flex',
//                                     alignItems: 'center',
//                                     justifyContent: 'center',
//                                     backgroundColor: 'rgba(15, 23, 42, 0.6)',
//                                     backgroundImage: 'radial-gradient(var(--modal-dialog-text, rgba(255, 255, 255, 0.08)) 1px, transparent 1px)',
//                                     backgroundSize: '12px 12px',
//                                     color: 'var(--modal-dialog-text, #64748b)',
//                                 }}
//                             >
//                                 <span style={{ fontSize: '0.75rem', fontWeight: '500', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
//                                     No Art
//                                 </span>
//                             </div>
//                         ) : (
//                             /* Unoccupied Slot Placeholder displaying 'empty' */
//                             <div
//                                 style={{
//                                     position: 'absolute',
//                                     top: 0,
//                                     left: 0,
//                                     width: '100%',
//                                     height: '100%',
//                                     display: 'flex',
//                                     alignItems: 'center',
//                                     justifyContent: 'center',
//                                     backgroundColor: 'rgba(203, 213, 225, 0.08)',
//                                     border: '1px dashed rgba(255, 255, 255, 0.2)',
//                                 }}
//                             >
//                                 <span style={{
//                                     color: 'var(--color-text, black)',
//                                     fontStyle: 'italic',
//                                     fontSize: '0.85rem',
//                                     letterSpacing: '1px'
//                                 }}>
//                                     Empty
//                                 </span>
//                             </div>
//                         )}
//                     </div>

//                     {/* Middle: Compact Centered Details Box (Name, Level, Limit Break Stars & Health Bar) */}
//                     <div style={{
//                         display: 'flex',
//                         flexDirection: 'column',
//                         flex: 1,
//                         height: '150px',
//                         width: '250px',
//                         maxWidth: '400px',
//                         margin: '0 auto',
//                         padding: '12px 16px',

//                         border: '1px solid var(--modal-backdrop-bg, black)',
//                         borderRadius: '8px',
//                         gap: '10px',
//                         justifyContent: 'center',
//                         boxSizing: 'border-box'
//                     }}>
//                         {isOccupied ? (
//                             <>
//                                 <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
//                                     <div style={{ display: 'flex', gap: '10px', fontSize: '1rem', fontWeight: 'bold', color: 'var(--color-text, white)', alignItems: 'center' }}>
//                                         <span>{slot.shipName ?? 'Unknown Ship'}</span>
//                                         <span style={{ fontSize: '0.85rem', opacity: 0.8 }}>Lv. {slot.level ?? 1}</span>
//                                     </div>
//                                     <StarRating rating={slot.limitBreakCount ?? 0} />
//                                 </div>
//                                 <HealthBar currentHp={slot.currentHp ?? 0} maxHp={slot.maxHp ?? 100} />
//                             </>
//                         ) : (
//                             <div style={{ height: '30px' }} />
//                         )}
//                     </div>

//                     {/* Right: SlotTimer Component */}
//                     <div style={{ minWidth: '140px', display: 'flex', justifyContent: 'flex-end' }}>
//                         {isOccupied ? (
//                             <SlotTimer fontSize={30} endsAt={slot.endsAt} />
//                         ) : null}
//                     </div>
//                 </>
//             )}
//         </div>
//     );
// };

// interface InstantFinishRepairModalProps {
//     isOpen: boolean;
//     hasInstantToken: boolean;
//     isPending: boolean;
//     onConfirm: () => void;
//     onClose: () => void;
// }

// export const InstantFinishRepairModal: React.FC<InstantFinishRepairModalProps> = ({
//     isOpen,
//     hasInstantToken,
//     isPending,
//     onConfirm,
//     onClose,
// }) => {
//     if (!isOpen) return null;

//     return (
//         <div style={{
//             position: 'absolute',
//             inset: 0,
//             backgroundColor: 'var(--modal-backdrop-bg)',
//             display: 'flex',
//             alignItems: 'center',
//             justifyContent: 'center',
//             zIndex: 100,
//         }} onClick={onClose}>
//             <div style={{
//                 backgroundColor: 'var(--modal-dialog-bg)',
//                 color: 'var(--modal-dialog-text)',
//                 border: '1px solid var(--modal-dialog-border)',
//                 borderRadius: '8px',
//                 padding: '24px',
//                 width: '400px',
//                 boxShadow: '0 4px 12px var(--modal-dialog-shadow)',
//                 boxSizing: 'border-box',
//             }} onClick={(e) => e.stopPropagation()}>
//                 <h3 style={{ margin: '0 0 12px 0', fontSize: '1.1rem' }}>Instant Finish Repair</h3>
//                 <p style={{ color: 'var(--modal-text-muted)', margin: '0 0 16px 0', fontSize: '0.9rem' }}>
//                     Do you want to immediately finish this repair at the cost of one instant repair material?</p>
//                 <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
//                     <button
//                         disabled={!hasInstantToken || isPending}
//                         style={{
//                             backgroundColor: hasInstantToken ? 'var(--modal-btn-bg)' : 'var(--modal-text-subtle)',
//                             color: 'var(--modal-btn-text)',
//                             border: 'none',
//                             borderRadius: '6px',
//                             padding: '8px 16px',
//                             fontWeight: 'bold',
//                             cursor: hasInstantToken ? 'pointer' : 'not-allowed',
//                         }}
//                         onClick={onConfirm}
//                     >{isPending ? 'Processing...' : 'Confirm'}</button>
//                     <button style={{
//                         backgroundColor: 'transparent',
//                         color: 'var(--modal-dialog-text)',
//                         border: '1px solid var(--modal-dialog-border)',
//                         borderRadius: '6px',
//                         padding: '8px 16px',
//                         cursor: 'pointer',
//                     }} onClick={onClose}>Cancel</button>
//                 </div>
//             </div>
//         </div>
//     );
// };


// interface RepairPreviewModalProps {
//     isOpen: boolean;
//     selectedShipForRepair: PlayerRosterEntry | null;
//     selectedShipImageError: boolean;
//     setSelectedShipImageError: (error: boolean) => void;
//     repairCosts: Partial<Record<string, number>>;
//     isInstantRepairToggled: boolean;
//     setIsInstantRepairToggled: (toggled: boolean) => void;
//     hasSufficientResources: boolean;
//     isPending: boolean;
//     onConfirm: () => void;
//     onClose: () => void;
// }

// export const RepairPreviewModal: React.FC<RepairPreviewModalProps> = ({
//     isOpen,
//     selectedShipForRepair,
//     selectedShipImageError,
//     setSelectedShipImageError,
//     repairCosts,
//     isInstantRepairToggled,
//     setIsInstantRepairToggled,
//     hasSufficientResources,
//     isPending,
//     onConfirm,
//     onClose,
// }) => {
//     if (!isOpen || !selectedShipForRepair) return null;

//     return (
//         <div style={{
//             position: 'absolute',
//             inset: 0,
//             backgroundColor: 'var(--modal-backdrop-bg)',
//             display: 'flex',
//             justifyContent: 'flex-end',
//             zIndex: 110,
//         }} onClick={onClose}>
//             <div
//                 style={{
//                     position: 'absolute',
//                     top: 0,
//                     right: 0,
//                     bottom: 0,
//                     width: '420px',
//                     backgroundColor: 'var(--bg-overlay)',
//                     color: 'var(--color-text)',
//                     borderLeft: '1px solid var(--border-color)',
//                     padding: '24px',
//                     boxShadow: '-4px 0 16px rgba(0,0,0,0.3)',
//                     display: 'flex',
//                     flexDirection: 'column',
//                     gap: '20px',
//                     boxSizing: 'border-box',
//                     zIndex: 110,
//                     animation: 'slideInRight 0.2s ease-out',
//                     overflowY: 'auto',
//                 }}
//                 onClick={(e) => e.stopPropagation()}
//             >
//                 <h3 style={{ margin: 0, color: 'var(--color-text)' }}>Confirm Repair Order</h3>

//                 {/* Selected Ship Compact Summary */}
//                 <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)', padding: '12px', borderRadius: '8px', marginBottom: '16px' }}>
//                     {/* Name (Left) and Level (Right) above the image */}
//                     <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
//                         <span style={{ fontWeight: 'bold', fontSize: '1rem', color: 'var(--color-text)' }}>{selectedShipForRepair.name}</span>
//                         <span style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>Lv. {selectedShipForRepair.level}</span>
//                     </div>

//                     {/* Thumbnail Image Container */}
//                     <div
//                         style={{
//                             width: '100%',
//                             height: '95px',
//                             position: 'relative',
//                             borderRadius: '6px',
//                             overflow: 'hidden',
//                             backgroundColor: 'var(--input-bg)',
//                             border: '1px solid var(--border-color)',
//                             boxSizing: 'border-box',
//                             flexShrink: 0,
//                             alignSelf: 'center',
//                         }}
//                     >
//                         {selectedShipForRepair?.imageUrl && !selectedShipImageError ? (
//                             <>
//                                 <img
//                                     key={selectedShipForRepair.imageUrl}
//                                     src={selectedShipForRepair.imageUrl}
//                                     alt={selectedShipForRepair.name ?? 'Ship'}
//                                     onError={() => setSelectedShipImageError(true)}
//                                     style={{
//                                         position: 'absolute',
//                                         top: 0,
//                                         left: 0,
//                                         width: '100%',
//                                         height: '100%',
//                                         objectFit: 'cover',
//                                         objectPosition: 'top center',
//                                     }}
//                                 />
//                                 {/* Bottom Gradient Overlay */}
//                                 <div
//                                     style={{
//                                         position: 'absolute',
//                                         bottom: 0,
//                                         left: 0,
//                                         right: 0,
//                                         height: '35%',
//                                         background: 'linear-gradient(to top, rgba(15, 23, 42, 0.85) 0%, transparent 100%)',
//                                         pointerEvents: 'none',
//                                     }}
//                                 />
//                             </>
//                         ) : (
//                             /* Full-Bleed Fallback Placeholder */
//                             <div
//                                 style={{
//                                     position: 'absolute',
//                                     top: 0,
//                                     left: 0,
//                                     width: '100%',
//                                     height: '100%',
//                                     display: 'flex',
//                                     alignItems: 'center',
//                                     justifyContent: 'center',
//                                     backgroundColor: 'var(--input-bg)',
//                                     backgroundImage: 'radial-gradient(var(--border-color) 1px, transparent 1px)',
//                                     backgroundSize: '12px 12px',
//                                     color: 'var(--color-text-muted)',
//                                 }}
//                             >
//                                 <span style={{ fontSize: '0.65rem', fontWeight: '500', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
//                                     No Art
//                                 </span>
//                             </div>
//                         )}
//                     </div>

//                     {/* Star Rating Centered Beneath the Image */}
//                     <div style={{ display: 'flex', justifyContent: 'center', width: '100%' }}>
//                         <StarRating rating={selectedShipForRepair.limitBreakCount} />
//                     </div>

//                     {/* HealthBar Spanning Full Width at Bottom */}
//                     <div style={{ width: '100%', marginTop: '4px' }}>
//                         <HealthBar currentHp={selectedShipForRepair.currentHp} maxHp={selectedShipForRepair.maxHp} />
//                     </div>
//                 </div>

//                 {/* Repair Costs & Duration Breakdown */}
//                 <div style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)', padding: '16px', borderRadius: '8px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
//                     <h4 style={{ margin: '0 0 4px 0', fontSize: '0.95rem', color: 'var(--color-text-muted)' }}>Repair Requirements</h4>
                    
//                     <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', color: 'var(--color-text)' }}>
//                         <span style={{ fontWeight: 'bold' }}>Duration:</span>
//                         <span>{/* Insert duration value here */}</span>
//                     </div>

//                     <div style={{ marginTop: '4px', fontWeight: 'bold', fontSize: '0.9rem', color: 'var(--color-text)', textAlign: 'left', width: '100%' }}>Resource Costs:</div>
//                     {Object.entries(repairCosts).map(([resKey, amount]) => {
//                         const iconSrc = resKey === 'steel' 
//                             ? SteelIcon 
//                             : resKey === 'fuel' 
//                             ? FuelIcon 
//                             // : resKey === 'rare_earths' 
//                             // ? rareEarthsIcon 
//                             : null;

//                         return (
//                             <div key={resKey} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.9rem', color: 'var(--color-text)' }}>
//                                 <span style={{ display: 'flex', alignItems: 'center', gap: '6px', textTransform: 'capitalize' }}>
//                                     {iconSrc && (
//                                         <span style={{ display: 'inline-flex', alignItems: 'center', width: '16px', height: '16px' }}>
//                                             <img src={iconSrc} alt={resKey} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
//                                         </span>
//                                     )}
//                                     {resKey.replace('_', ' ')}:
//                                 </span>
//                                 <span>{(amount as number).toLocaleString()}</span>
//                             </div>
//                         );
//                     })}
//                 </div>

//                 {/* Instant Repair Toggle Switch */}
//                 <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)', padding: '12px 16px', borderRadius: '8px' }}>
//                     <span style={{ color: 'var(--color-text)' }}>Instant Repair </span>
//                     <input
//                         type="checkbox"
//                         checked={isInstantRepairToggled}
//                         onChange={(e) => setIsInstantRepairToggled(e.target.checked)}
//                         style={{ width: '18px', height: '18px', cursor: 'pointer' }}
//                     />
//                 </div>

//                 {/* Action Buttons */}
//                 <div style={{ display: 'flex', gap: '12px', marginTop: 'auto' }}>
//                     <button
//                         disabled={!hasSufficientResources || isPending}
//                         style={{ 
//                             flex: 1, 
//                             padding: '12px', 
//                             backgroundColor: hasSufficientResources ? 'var(--accent-color)' : 'var(--color-text-muted)', 
//                             color: 'var(--btn-primary-text)', 
//                             border: 'none', 
//                             borderRadius: '6px', 
//                             fontWeight: 'bold', 
//                             cursor: hasSufficientResources ? 'pointer' : 'not-allowed' 
//                         }}
//                         onClick={onConfirm}
//                     >
//                         {isPending ? 'Processing...' : 'Initiate Repair'}
//                     </button>
//                     <button
//                         style={{ padding: '12px 16px', backgroundColor: 'transparent', color: 'var(--color-text)', border: '1px solid var(--border-color)', borderRadius: '6px', cursor: 'pointer' }}
//                         onClick={onClose}
//                     >
//                         Cancel
//                     </button>
//                 </div>
//             </div>
//         </div>
//     );
// };