import { calculateShipModernization, isAircraftEquipment, SHIP_STAT_MATRIX, type BaseStatKey, type PlayerRosterEntry, } from '@deephorizon/shared'
import { useEffectiveShipStats } from '../../../hooks/useEffectiveShipStats.tsx';
import { HealthBar } from '../../shared_components/HealthBarComponent.tsx';
import { getStatIcon } from '../../shared_components/stat_icons/IconMatrix.ts';
import { StarRating } from '../../shared_components/StarRatingComponent.tsx';
import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import { DraggableEquipmentSlot } from '../../shared_components/DraggableEquipmentSlot.tsx';
import React, { useState } from 'react';
import { formatShipType } from '../../../hooks/formatShipType.ts';

interface RefitShipInfoPanelProps {
    shipData: PlayerRosterEntry | null,
    onSlotClickCallback: (slotIndex: number) => void;
    onSwapEquipmentCallback: (slotIndex: number, equipmentId: number) => void;
    isUpdating?: boolean; // Passed from mutation.isPending
    onOpenHangarExpansionModal?: () => void;
    onOpenPlaneAllocationModal?: () => void;
    onUnequipSlotCallback: (slotIndex: number) => void;
    onUnequipAllCallback: () => void;
    onModernizeCallback?: () => void;
    onLimitBreakCallback?: () => void;
}

export const RefitShipInfoPanel: React.FC<RefitShipInfoPanelProps> = ({
    shipData,
    onSlotClickCallback,
    onSwapEquipmentCallback,
    isUpdating = false,
    onOpenHangarExpansionModal,
    onOpenPlaneAllocationModal,
    onUnequipSlotCallback,
    onUnequipAllCallback,
    onModernizeCallback,
    onLimitBreakCallback
}) => {
    console.log("This is RefitShipInfoPanel:", shipData)

    const [imageError, setImageError] = useState(false);
    const { effectiveStats, effectiveSpeed, effectiveRange, equipmentBonuses } = useEffectiveShipStats(shipData);
    // console.log(effectiveSpeed)


    if (!shipData) {
        return (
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
                <h1 style={{ color: 'var(--color-text, #0f172a)' }}>There is no active ship data.</h1>
            </div>
        );
    }

    const canLimitBreak = shipData.level === shipData.maxLevel;
    return (
        <DndProvider backend={HTML5Backend}>
            <div
                style={{
                    zIndex: '1001',
                    position: 'fixed',
                    top: '0',
                    right: '0',
//                    width: '900px',
                    width: '70%',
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
                        minWidth:'fit-content',
                        flexDirection: 'column',
                        gap: '16px',
                        overflowY: 'auto',
                        paddingRight: '8px',
                    }}
                >
                    {/* Header */}
                    <div className={'RefitShipInfoPanelHeader'} style={{ width: '100%', display: 'flex', flexDirection: 'column' }}>
                        <div
                            className={'RefitShipInfoPanelHeaderGrid'}
                            style={{
                                display: 'grid',
                                gridTemplateColumns: '1fr 1fr',
                                gap: '8px',
                                alignItems: 'center',
                                width: '100%',
                            }}
                        >
                            <label className={'RefitShipInfoPanelShipNameLabel'} style={{ fontWeight: 'bold', fontSize: '1.2rem', gridColumn: 'span 2' }}>
                                {shipData.name}
                            </label>
                            <label className={'RefitShipInfoPanelNationalityLabel'} style={{ fontSize: '0.9rem', opacity: 0.8 }}>
                                {shipData.nationality}
                            </label>
                            <label className={'RefitShipInfoPanelLevelLabel'} style={{ fontSize: '0.9rem', textAlign: 'right' }}>
                                Level {shipData.level}
                            </label>
                            <div className={'RefitShipInfoPanelHealthBar'} style={{ gridColumn: 'span 2', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                <div className={'RefitShipInfoPanelHealthBarLabel'} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                                    <span>HP</span>
                                    <span>
                                        {effectiveStats.effectiveCurrentHp}/{shipData.maxHp}
                                    </span>
                                </div>
                                <HealthBar currentHp={effectiveStats.effectiveCurrentHp} maxHp={shipData.maxHp} height={15} showText={false} />
                            </div>
                            <div className={'RefitShipInfoPanelLimitBreak'} style={{ gridColumn: 'span 2', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <label style={{ fontSize: '0.85rem' }}>Limit Break:</label>
                                <StarRating rating={5} />
                            </div>
                        </div>
                    </div>

                    {/* Draggable Equipment Slots with Loading Overlay */}
                    <div
                        className={'RefitShipInfoPanelEquipmentSlotsContainer'}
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
                        {(() => {
                            // Determine the split point between unlocked and locked slots
                            const unlockedCount = Math.min(shipData?.slotCount ?? 0, 6);
                            const lockedCount = 6 - unlockedCount;

                            return (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', width: '100%' }}>

                                    {/* Unlocked Slots + Remove All Sidebar */}
                                    {unlockedCount > 0 && (
                                        <div style={{ display: 'flex', flexDirection: 'row', gap: '8px', width: '100%' }}>
                                            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                                {Array.from({ length: unlockedCount }).map((_, index) => {
                                                    const slot = shipData?.equipment?.find((s: any) => s.slotIndex === index);
                                                    const hasAircraft = isAircraftEquipment(slot);

                                                    return (
                                                        <DraggableEquipmentSlot
                                                            key={index}
                                                            index={index}
                                                            equipmentData={slot ?? null}
                                                            isSlotUsable={true}
                                                            isClickable={!isUpdating}
                                                            showPlaneAllocation={hasAircraft}
                                                            onSlotClick={onSlotClickCallback}
                                                            onSwapSlots={onSwapEquipmentCallback}
                                                            onUnequipSlot={onUnequipSlotCallback}
                                                            onModifyPlaneAllocation={onOpenPlaneAllocationModal}
                                                        />
                                                    );
                                                })}
                                            </div>

                                            {/* Dynamic Sidebar - spans only the height of the unlocked flex container */}
                                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '24px', paddingBottom: '4px' }}>
                                                <div style={{ flex: 1, width: '2px', backgroundColor: 'rgba(255, 255, 255, 0.2)', marginBottom: '6px' }} />
                                                <button
                                                    onClick={onUnequipAllCallback}
                                                    style={{
                                                        background: 'transparent',
                                                        border: '1px solid rgba(255, 255, 255, 0.4)',
                                                        color: 'var(--color-text, #fff)',
                                                        borderRadius: '4px',
                                                        width: '24px',
                                                        height: '24px',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        cursor: 'pointer',
                                                        fontSize: '0.8rem'
                                                    }}
                                                    title="Unequip All"
                                                >
                                                    ✕
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                    {/* Locked Slots */}
                                    {lockedCount > 0 && (
                                        <div style={{ display: 'flex', flexDirection: 'row', gap: '8px', width: '100%' }}>
                                            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                                {Array.from({ length: lockedCount - 1 }).map((_, i) => {
                                                    const index = unlockedCount + i;
                                                    const slot = shipData?.equipment?.find((s: any) => s.slotIndex === index);
                                                    return (
                                                        <DraggableEquipmentSlot
                                                            key={index}
                                                            index={index}
                                                            equipmentData={slot ?? null}
                                                            isSlotUsable={false}
                                                            isClickable={false}
                                                            showPlaneAllocation={true}
                                                            onSlotClick={onSlotClickCallback}
                                                            onSwapSlots={onSwapEquipmentCallback}
                                                            onUnequipSlot={(slotIndex) => console.log('Stub: Unequip slot', slotIndex)}
                                                        />
                                                    );
                                                })}
                                            </div>
                                            {/* Invisible spacer to maintain perfect width alignment with the row above */}
                                            <div style={{ width: '24px' }} />
                                        </div>
                                    )}
                                </div>
                            );
                        })()}
                    </div>

                    {/* Basic Stats Container */}
                    <div className={'RefitShipInfoPanelBasicStatsContainer'} style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        <div
                            className={'RefitShipInfoPanelBasicStats'}
                            style={{
                                display: 'grid',
                                gridTemplateColumns: 'auto minmax(0, 1fr) auto minmax(0, 1fr)',
                                gap: '4px 16px',
                                alignItems: 'center',
                                width: '100%',
                            }}
                        >
                            {(() => {
                                const allStats = [
                                    ...SHIP_STAT_MATRIX.map(({ baseKey, currentKey, abbreviation }) => {
                                        const currentStatKey = currentKey
                                        //const currentStatKey = `current${baseKey.charAt(0).toUpperCase()}${baseKey.slice(1)}`;
                                        return {
                                            key: baseKey,
                                            label: abbreviation,
                                            value: effectiveStats[currentStatKey] ?? 0,
                                            icon: getStatIcon(baseKey),
                                        };
                                    }),
                                    {
                                        key: 'aircraftCount',
                                        label: 'Aircraft',
                                        value: shipData?.maxAircraftCount ?? 0,
                                        icon: getStatIcon('aircraftCount'),
                                        // Added properties for step 3
                                        isClickable: (shipData?.maxAircraftCount ?? 0) > 0,
                                        onClick: (onOpenHangarExpansionModal),
                                        valueColor: 'var(--color-aircraft-highlight, lightblue)'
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

                                // Added destructuring for the new custom properties
                                return allStats.map(({ key, label, value, icon: StatIcon, isClickable, onClick, valueColor }: any) => (
                                    <React.Fragment key={key}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginRight: 'auto' }}>
                                            {StatIcon && <StatIcon className={StatIcon} size={20} />}
                                            <span className={'StatLabel'}>{label}</span>
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
                                            <span
                                                onClick={isClickable ? onClick : undefined}
                                                style={{
                                                    color: isClickable && valueColor ? valueColor : 'inherit',
                                                    cursor: isClickable ? 'pointer' : 'inherit',
                                                    textDecoration: isClickable ? 'underline' : 'none',
                                                    fontVariantNumeric: 'tabular-nums', // Keeps numeric characters at a fixed width so digits don't jitter
                                                    transition: 'color 0.15s ease' // Optional: smooth transition if it updates dynamically
                                                }}
                                            >
                                                {value}
                                            </span>
                                        </div>
                                    </React.Fragment>
                                ));
                            })()}
                        </div>
                    </div>

                    {/* Action Buttons: Modernize & Limit Break */}
                    <div
                        className={'RefitShipInfoPanelEquipmentSlotsContainer'}
                        style={{
                            width: '100%',
                            display: 'flex',
                            flexDirection: 'row',
                            gap: '12px',
                            justifyContent: 'center',
                            marginTop: 'auto',
                            paddingTop: '8px'
                        }}
                    >
                        {/* Modernize Button - Always Selectable */}
                        <button
                            onClick={(onModernizeCallback)}
                            style={{
                                flex: 1,
                                padding: '10px 16px',
                                fontSize: '0.9rem',
                                fontWeight: 'bold',
                                color: '#ffffff',
                                background: 'linear-gradient(135deg, rgba(30, 58, 138, 0.85), rgba(15, 23, 42, 0.95))',
                                border: '1px solid rgba(96, 165, 250, 0.6)',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                boxShadow: '0 2px 6px rgba(0, 0, 0, 0.3)',
                                transition: 'all 0.15s ease-in-out',
                                textTransform: 'uppercase',
                                letterSpacing: '0.5px',

                            }}
                        >
                            Modernize
                        </button>

                        {/* Limit Break Button - Enabled only when Level == MaxLevel */}
                        <button
                            onClick={(onLimitBreakCallback)}
                            disabled={canLimitBreak}
                            style={{
                                flex: 1,
                                padding: '10px 16px',
                                fontSize: '0.9rem',
                                fontWeight: 'bold',
                                borderRadius: '6px',
                                transition: 'all 0.15s ease-in-out',
                                textTransform: 'uppercase',
                                letterSpacing: '0.5px',
                                ...(!canLimitBreak
                                    ? {
                                        color: '#ffffff',
                                        background: 'linear-gradient(135deg, rgba(180, 83, 9, 0.85), rgba(120, 53, 15, 0.95))',
                                        border: '1px solid rgba(251, 191, 36, 0.7)',
                                        cursor: 'pointer',
                                        boxShadow: '0 2px 6px rgba(0, 0, 0, 0.3)',
                                    }
                                    : {
                                        color: 'rgba(255, 255, 255, 0.35)',
                                        background: 'rgba(51, 65, 85, 0.3)',
                                        border: '1px solid rgba(255, 255, 255, 0.1)',
                                        cursor: 'not-allowed',
                                        opacity: 0.6,
                                        boxShadow: 'none',
                                    }),
                            }}
                        >
                            Limit Break
                        </button>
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
                        backgroundColor: 'rgba(30, 41, 59, 0.4)',
                        border: '1px solid rgba(255, 255, 255, 0.15)',
                        //backgroundColor: 'rgba(203, 213, 225, 0.2)',
                    }}
                >
                    {/* Artwork Image or Full-Bleed Fallback Placeholder */}
                        {shipData?.imageUrl && !imageError ? (
                            <>
                                <img
                                    key={shipData.imageUrl}
                                    src={shipData.imageUrl}
                                    alt={shipData.name ?? 'Ship Artwork'}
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
                                {/* Bottom Gradient Overlay for Readability */}
                                <div
                                    style={{
                                        position: 'absolute',
                                        bottom: 0,
                                        left: 0,
                                        right: 0,
                                        height: '40%',
                                        background: 'linear-gradient(to top, rgba(15, 23, 42, 0.95) 0%, transparent 100%)',
                                        pointerEvents: 'none',
                                    }}
                                />
                            </>
                        ) : (
                            <div
                                style={{
                                    position: 'absolute',
                                    top: 0,
                                    left: 0,
                                    width: '100%',
                                    height: '100%',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    backgroundColor: 'rgba(15, 23, 42, 0.6)',
                                    backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.08) 1px, transparent 1px)',
                                    backgroundSize: '16px 16px',
                                    color: '#64748b',
                                }}
                            >
                                <span style={{ fontSize: '0.85rem', fontWeight: '500', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                    No Artwork Available
                                </span>
                            </div>
                        )}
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


