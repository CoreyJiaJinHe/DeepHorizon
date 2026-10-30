import { useState } from "react";
import { HealthBar } from "../../shared_components/HealthBarComponent";
import { PadlockIcon } from "../../shared_components/stat_icons/PadlockIcon";
import { SlotTimer } from "../../shared_components/SlotTimer";
import { StarRating } from "../../shared_components/StarRatingComponent";
import { ShipImageContainer } from "../../shared_components/ShipImageContainer";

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

interface RepairBayShipCardProps {
    slot: RepairDockSlotData;
    onClick: () => void;
}

export const RepairBayShipCard: React.FC<RepairBayShipCardProps> = ({ slot, onClick }) => {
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
                    {/* Left: Image Container */}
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
                        {isOccupied ? (
                            <ShipImageContainer
                                imageUrl={slot.imageUrl}
                                alt={slot.shipName ?? 'Ship'}
                                style={{
                                    width: '100%',
                                    height: '100%',
                                }}
                            />
                        ) : (
                            /* Unoccupied Slot Placeholder displaying 'empty' */
                            <div
                                style={{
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
                        height: '150px',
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
                                        <span style={{ fontSize: '1rem', opacity: 0.8 }}>Lv. {slot.level ?? 1}</span>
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
                            <SlotTimer fontSize={30} endsAt={slot.endsAt} />
                        ) : null}
                    </div>
                </>
            )}
        </div>
    );
};