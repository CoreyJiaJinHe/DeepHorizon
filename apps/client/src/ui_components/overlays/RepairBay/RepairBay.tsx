import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { PlayerRosterEntry } from '@deephorizon/shared';
import { useGameInventoryData } from '../../../context/InventoryDataContext.tsx';
import { PadlockIcon } from '../../shared_components/PadlockIcon.tsx';
import {StarRating} from '../../shared_components/StarRatingComponent.tsx';
import {HealthBar} from '../../shared_components/HealthBarComponent.tsx';
import {SlotTimer} from '../../shared_components/SlotTimer.tsx'

// Simple modal styling helpers
const modalBackdropStyle: React.CSSProperties = {
    position: 'fixed',
    inset: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 100,
};

const modalContentStyle: React.CSSProperties = {
    backgroundColor: '#1e293b',
    padding: '24px',
    borderRadius: '8px',
    width: '400px',
    color: '#fff',
    boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
};

export const formatShipType = (type?: string | null): string => {
    if (!type) return 'Unknown Class';
    return type
        .split('_')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
        .join(' ');
};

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
    const { fetchResources, fetchInventory } = useGameInventoryData();

    // --- Local UI State ---
    const [selectedDockIndex, setSelectedDockIndex] = useState<number | null>(null);
    const [isInstantFinishModalOpen, setIsInstantFinishModalOpen] = useState<boolean>(false);
    const [isRosterModalOpen, setIsRosterModalOpen] = useState<boolean>(false);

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
            return data?.success ? (data.data?.roster || data.roster || []) : [];
        },
    });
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

    if (isSlotsLoading) {
        return <div style={{ padding: '32px', textAlign: 'center', color: '#888' }}>Loading Repair Bays...</div>;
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
        }}>
            <h2
                style={{
                    fontSize: '1.25rem',
                    fontWeight: '700',
                    padding: '0.5rem 0',
                    flexShrink: '0',
                    color: 'var(--color-text, #0f172a)',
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
                {/* Directly Mapped Dock Slots (0-9) */}
                {slots.map((slot) => (
                    <RepairBayShipCard
                        key={`repair-slot-${slot.dockIndex}`}
                        slot={slot}
                        onClick={() => handleSlotClick(slot)}
                    />
                ))}
            </div>

            {/* STUB: Instant Finish Modal */}
            {isInstantFinishModalOpen && (
                <div style={modalBackdropStyle} onClick={() => setIsInstantFinishModalOpen(false)}>
                    <div style={modalContentStyle} onClick={(e) => e.stopPropagation()}>
                        <h3>Instant Finish Repair</h3>
                        <p>Do you want to immediately finish this repair at the cost of one "instant_repair"?</p>
                        <div style={{ display: 'flex', gap: '8px', marginTop: '16px' }}>
                            <button onClick={() => {
                                // TODO: Hook up instantFinishRepair API call
                                setIsInstantFinishModalOpen(false);
                            }}>Confirm</button>
                            <button onClick={() => setIsInstantFinishModalOpen(false)}>Cancel</button>
                        </div>
                    </div>
                </div>
            )}

            {/* STUB: ShipRosterTable Modal */}
            {isRosterModalOpen && (
                <div style={modalBackdropStyle} onClick={() => setIsRosterModalOpen(false)}>
                    <div style={modalContentStyle} onClick={(e) => e.stopPropagation()}>
                        <h3>Select Ship to Repair</h3>
                        {/* ShipRosterTable stub component hook */}
                        <div style={{ padding: '24px', border: '1px dashed #ccc', margin: '12px 0' }}>
                            [ ShipRosterTable Stub Component ]
                        </div>
                        <button onClick={() => setIsRosterModalOpen(false)}>Close</button>
                    </div>
                </div>
            )}
        </div>
    );
};

interface RepairBayShipCardProps {
    slot: RepairDockSlotData;
    onClick: () => void;
}

export const RepairBayShipCard: React.FC<RepairBayShipCardProps> = ({ slot, onClick }) => {
    const [imageError, setImageError] = useState<boolean>(false);
    const isLocked = slot.availability === 'locked';
    const isOccupied = slot.availability === 'repairing' || slot.availability === 'completed';

    return (
        <div
            onClick={onClick}
            style={{
                minHeight: '200px',
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '16px 24px',
                borderRadius: '8px',
                boxSizing: 'border-box',
                cursor: isLocked ? 'not-allowed' : 'pointer',
                border: '2px solid rgba(0,0,0,0.2)',
                backgroundColor: isLocked 
                    ? 'rgba(100, 100, 100, 0.1)' 
                    : 'var(--bg-main, #1e293b)',
                opacity: isLocked ? 0.6 : 1,
                transition: 'all 0.15s ease-in-out',
            }}
            title={isLocked ? "Slot locked. Fulfill requirements to unlock." : undefined}
        >
            {isLocked ? (
                <div style={{ 
                    width: '100%', 
                    textAlign: 'center', 
                    color: '#888', 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center', 
                    gap: '8px', 
                    fontSize: '1rem' 
                }}>
                    <span style={{ 
                        display: 'inline-flex', 
                        alignItems: 'center', 
                        verticalAlign: 'middle', 
                        lineHeight: 1, 
                        transform: 'translateY(-1px)' 
                    }}>
                        <PadlockIcon style={{ width: '18px', height: '18px', fill: 'currentColor' }} />
                    </span>
                    <span>Locked Slot</span>
                </div>
            ) : (
                <>
                    {/* Left: Image Container (~80% remaining height / fixed dimensions fitting 200px card) */}
                    <div
                        style={{
                            width: '250px',
                            height: '150px',
                            position: 'relative',
                            borderRadius: '6px',
                            overflow: 'hidden',
                            backgroundColor: 'var(--bg-main, white)',
                            border: '1px solid var(--modal-backdrop-bg, black)',
                            boxSizing: 'border-box',
                            flexShrink: 0,
                        }}
                    >
                        {isOccupied && slot.imageUrl && !imageError ? (
                            <>
                                <img
                                    key={slot.imageUrl}
                                    src={slot.imageUrl}
                                    alt={slot.shipName ?? 'Ship'}
                                    onError={() => setImageError(true)}
                                    style={{
                                        position: 'absolute',
                                        top: 0,
                                        left: 0,
                                        width: '100%',
                                        height: '100%',
                                        objectFit: 'cover',
                                        objectPosition: 'top center',
                                    }}
                                />
                                {/* Bottom Gradient Overlay */}
                                <div
                                    style={{
                                        position: 'absolute',
                                        bottom: 0,
                                        left: 0,
                                        right: 0,
                                        height: '35%',
                                        background: 'linear-gradient(to top, var(--modal-dialog-text, rgba(15, 23, 42, 0.85)) 0%, transparent 100%)',
                                        pointerEvents: 'none',
                                    }}
                                />
                            </>
                        ) : isOccupied ? (
                            /* Fallback when occupied but no art / image error */
                            <div
                                style={{
                                    position: 'absolute',
                                    top: 0,
                                    left: 0,
                                    width: '100%',
                                    height: '100%',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    backgroundColor: 'rgba(15, 23, 42, 0.6)',
                                    backgroundImage: 'radial-gradient(var(--modal-dialog-text, rgba(255, 255, 255, 0.08)) 1px, transparent 1px)',
                                    backgroundSize: '12px 12px',
                                    color: 'var(--modal-dialog-text, #64748b)',
                                }}
                            >
                                <span style={{ fontSize: '0.75rem', fontWeight: '500', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                    No Art
                                </span>
                            </div>
                        ) : (
                            /* Unoccupied Slot Placeholder displaying 'empty' */
                            <div
                                style={{
                                    position: 'absolute',
                                    top: 0,
                                    left: 0,
                                    width: '100%',
                                    height: '100%',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    backgroundColor: 'rgba(203, 213, 225, 0.08)',
                                    border: '1px dashed rgba(255, 255, 255, 0.2)',
                                }}
                            >
                                <span style={{ 
                                    color: 'var(--color-text, black)', 
                                    fontStyle: 'italic', 
                                    fontSize: '0.85rem', 
                                    letterSpacing: '1px' 
                                }}>
                                    Empty
                                </span>
                            </div>
                        )}
                    </div>

                    {/* Middle: Compact Centered Details Box (Name, Level, Limit Break Stars & Health Bar) */}
                    <div style={{
                        display: 'flex',
                        flexDirection: 'column',
                        flex: 1, 
                        height:'150px',
                        width: '250px',
                        maxWidth: '400px',
                        margin: '0 auto',
                        padding: '12px 16px',
                        
                        border: '1px solid var(--modal-backdrop-bg, black)',
                        borderRadius: '8px',
                        gap: '10px',
                        justifyContent: 'center',
                        boxSizing: 'border-box'
                    }}>
                        {isOccupied ? (
                            <>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <div style={{ display: 'flex', gap: '10px', fontSize: '1rem', fontWeight: 'bold', color: 'var(--color-text, white)', alignItems: 'center' }}>
                                        <span>{slot.shipName ?? 'Unknown Ship'}</span>
                                        <span style={{ fontSize: '0.85rem', opacity: 0.8 }}>Lv. {slot.level ?? 1}</span>
                                    </div>
                                    <StarRating rating={slot.limitBreakCount ?? 0} />
                                </div>
                                <HealthBar currentHp={slot.currentHp ?? 0} maxHp={slot.maxHp ?? 100} />
                            </>
                        ) : (
                            <div style={{ height: '30px' }} />
                        )}
                    </div>

                    {/* Right: SlotTimer Component */}
                    <div style={{ minWidth: '140px', display: 'flex', justifyContent: 'flex-end' }}>
                        {isOccupied ? (
                            <SlotTimer endsAt={slot.endsAt} />
                        ) : null}
                    </div>
                </>
            )}
        </div>
    );
};