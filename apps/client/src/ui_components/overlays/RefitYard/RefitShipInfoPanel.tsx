import { calculateBulkModernization, calculateLuckBulkModernization, calculateShipModernization, isAircraftEquipment, SHIP_STAT_MATRIX, STAT_CAP_KEYS, type BaseStatKey, type PlayerRoster, type PlayerRosterEntry, } from '@deephorizon/shared'
import { useEffectiveShipStats } from '../../../hooks/useEffectiveShipStats.tsx';
import { HealthBar } from '../components/HealthBarComponent.tsx';
import { getStatIcon } from '../components/IconMatrix.ts';
import { StarRating } from '../components/StarRatingComponent.tsx';
import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import { DraggableEquipmentSlot } from '../components/DraggableEquipmentSlot.tsx';
import React, { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ShipRosterTable } from '../components/ShipRosterTable.tsx';
import { ModalBackdrop } from '../components/ModalBackdrop.tsx';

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
                {/* ================= LEFT COLUMN: Metadata, Stats & Equipment ================= */}
                <div
                    style={{
                        flex: '1',
                        display: 'flex',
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
                                        {shipData.currentHp}/{shipData.maxHp}
                                    </span>
                                </div>
                                <HealthBar currentHp={shipData.currentHp} maxHp={shipData.maxHp} height={15} showText={false} />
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
                                    ...SHIP_STAT_MATRIX.map(({ baseKey, abbreviation }) => {
                                        const currentStatKey = `current${baseKey.charAt(0).toUpperCase()}${baseKey.slice(1)}`;
                                        return {
                                            key: baseKey,
                                            label: abbreviation,
                                            value: effectiveStats[currentStatKey] ?? 0,
                                            icon: getStatIcon(baseKey),
                                        };
                                    }),
                                    {
                                        key: 'airplaneCount',
                                        label: 'Aircraft',
                                        value: shipData?.maxAirplaneCount ?? 0,
                                        icon: getStatIcon('airplaneCount'),
                                        // Added properties for step 3
                                        isClickable: (shipData?.maxAirplaneCount ?? 0) > 0,
                                        onClick: (onOpenHangarExpansionModal),
                                        valueColor: 'var(--color-airplane-highlight, lightblue)'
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
                            disabled={!canLimitBreak}
                            style={{
                                flex: 1,
                                padding: '10px 16px',
                                fontSize: '0.9rem',
                                fontWeight: 'bold',
                                borderRadius: '6px',
                                transition: 'all 0.15s ease-in-out',
                                textTransform: 'uppercase',
                                letterSpacing: '0.5px',
                                ...(canLimitBreak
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
                        backgroundColor: 'rgba(203, 213, 225, 0.2)',
                    }}
                >
                    {shipData.imageUrl && !imageError ? (
                        <img
                            src={shipData.imageUrl}
                            alt="Ship Artwork"
                            onError={() => setImageError(true)}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                    ) : null}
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




export const formatShipType = (type?: string | null): string => {
    if (!type) return 'Unknown Class';

    return type
        .split('_')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
        .join(' ');
};

export interface ModernizationYieldItem {
    stats: BaseStatKey;
    amount: number;
}

export interface FodderShipCardProps {
    shipData: PlayerRosterEntry
    onClick?: () => void;
    isSelected?: boolean;
}

export const FodderShipCard: React.FC<FodderShipCardProps> = ({
    shipData,
    onClick,
    isSelected = false,
}) => {
    const [imageError, setImageError] = useState(false);

    if (!shipData) return null;
    console.log("FodderShipCard", shipData)

    // 1. Calculate the dynamic yield for this fodder ship
    const shipYields = calculateShipModernization(
        shipData.shipType,
        shipData.level
    );

    // 2. Map calculated yields to SHIP_STAT_MATRIX metadata for abbreviations
    const activeYields = shipYields
        .map((yieldItem) => {
            const statMeta = SHIP_STAT_MATRIX.find(
                (stat) => stat.baseKey === yieldItem.stats
            );
            return {
                baseKey: yieldItem.stats,
                abbreviation: statMeta?.abbreviation ?? yieldItem.stats.toUpperCase(),
                amount: yieldItem.amount,
            };
        })
        .filter((stat) => stat.amount > 0);


    return (
        <div
            onClick={onClick}
            style={{
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'center',
                boxSizing: 'border-box',
                width: '100%',
                height: '90px',
                padding: '8px',
                gap: '10px',
                border: isSelected ? '2px solid #3b82f6' : '1px solid #cbd5e1',
                borderRadius: '8px',
                backgroundColor: isSelected ? 'rgba(59, 130, 246, 0.12)' : 'rgba(241, 245, 249, 0.6)',
                cursor: onClick ? 'pointer' : 'default',
                transition: 'all 0.15s ease',
                userSelect: 'none',
            }}
        >
            {/* ================= LEFT: Image Container ================= */}
            <div
                style={{
                    width: '72px',
                    height: '100%',
                    flexShrink: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: '6px',
                    overflow: 'hidden',
                    backgroundColor: 'rgba(203, 213, 225, 0.4)',
                }}
            >
                {shipData.imageUrl && !imageError ? (
                    <img
                        src={shipData.imageUrl}
                        alt={shipData.name}
                        onError={() => setImageError(true)}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                ) : (
                    <span style={{ fontSize: '0.7rem', color: '#64748b' }}>No Image</span>
                )}
            </div>

            {/* ================= RIGHT: Ship Details & Modernization Yield ================= */}
            <div
                style={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    height: '100%',
                    minWidth: 0,
                }}
            >
                {/* Header Row: Name & Level */}
                <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '6px' }}>
                    <span
                        style={{
                            fontWeight: '600',
                            fontSize: '0.8rem',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                            minWidth: 0,
                        }}
                        title={shipData.name}
                    >
                        {shipData.name}
                    </span>
                    <span
                        style={{
                            fontSize: '0.75rem',
                            fontWeight: '600',
                            color: '#64748b',
                            flexShrink: 0,
                            whiteSpace: 'nowrap',
                        }}
                    >
                        Lvl {shipData.level}
                    </span>
                </div>

                {/* Star Rating */}
                <div style={{ display: 'flex', alignItems: 'center' }}>
                    <StarRating rating={shipData.limitBreakCount} size={10} />
                </div>

                {/* Modernization Stat Yields Container */}
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        flexWrap: 'wrap',
                        fontSize: '0.7rem',
                        fontWeight: '600',
                        color: '#10b981',
                        marginTop: 'auto',
                        overflow: 'hidden',
                        maxHeight: '20px',
                    }}
                >
                    {activeYields.length > 0 ? (
                        activeYields.map(({ baseKey, abbreviation, amount }) => (
                            <span key={baseKey}>
                                +{amount} {abbreviation}
                            </span>
                        ))
                    ) : (
                        <span style={{ color: '#94a3b8' }}>No Yield</span>
                    )}
                </div>
            </div>
        </div>
    );
};



export interface ModernizeShipInfoPanelProps {
    apiUrl: string;
    shipRoster: PlayerRoster;
    shipData: PlayerRosterEntry | null;
    isSubmitting?: boolean;
    closeModal: any;
    onSuccess?: () => void;
}
const CAP_HIGHLIGHT_COLOR = '#f97316'; // Orange-red for maxed/capped stats
const CAP_BLOCKED_COLOR = '#ef4444';   // Red for capped stat yield (+0)

export const ModernizeShipInfoPanel: React.FC<ModernizeShipInfoPanelProps> = ({
    apiUrl,
    shipRoster,
    shipData,
    isSubmitting: isExternalUpdating,
    closeModal,
    onSuccess,
}) => {
    console.log("This is ModernizeShipInfoPanel:", shipData);

    const queryClient = useQueryClient();

    const [imageError, setImageError] = useState(false);
    const [selectedFodder, setSelectedFodder] = useState<PlayerRosterEntry[]>([]);
    const [hoveredSlotIndex, setHoveredSlotIndex] = useState<number | null>(null);
    const [isShipSelectionPanelOpen, setIsShipSelectionPanelOpen] = useState<boolean>(false);
    const [isLuckIncreaseMode, setIsLuckIncreaseMode] = useState(false);

    const { effectiveStats, effectiveSpeed, effectiveRange } = useEffectiveShipStats(shipData);

    // Compute modernizable preview stats dynamically based on selected fodder ships
    const previewStats = useMemo(() => {
        if (!shipData || !effectiveStats) return {};

        const updated = { ...effectiveStats };
        if (selectedFodder.length === 0) return updated;

        const targetRecord = shipData as Record<string, any>;

        if (isLuckIncreaseMode) {
            // Luck modernization mode: +1 luck per duplicate ship fodder
            // Pure Duplicate Luck Mode
            const luckYield = calculateLuckBulkModernization(
                selectedFodder.map((fodder) => ({
                    shipType: fodder.shipType,
                    level: fodder.level ?? 1,
                    originalShipCode: fodder.originalShipCode,
                    isDuplicate:
                        fodder.originalShipCode === shipData.originalShipCode ||
                        fodder.name === shipData.name,
                })),
                shipData.originalShipCode
            );

            const baseLuck = targetRecord.currentLuck ?? 0;
            const capLuck = targetRecord[STAT_CAP_KEYS.luck] ?? 99;

            // Calculate allowed gain on base luck
            const newBaseLuck = Math.min(capLuck, baseLuck + luckYield.amount);
            const actualGain = newBaseLuck - baseLuck;

            const currentEffectiveLuck = updated.currentLuck ?? baseLuck;
            updated.currentLuck = currentEffectiveLuck + actualGain;
        } else {
            // Standard stat modernization yield calculation
            const bulkYields = calculateBulkModernization(
                selectedFodder.map((fodder) => ({
                    shipType: fodder.shipType,
                    level: fodder.level ?? 1,
                }))
            );

            bulkYields.forEach(({ stats, amount }) => {
                if (amount <= 0) return;

                const statKey = stats as BaseStatKey;
                const capKey = STAT_CAP_KEYS[statKey];

                // Resolve base stat field on shipData ('hp' maps to 'bonusCapHP', others map to 'current<Stat>')
                const baseField =
                    statKey === 'hp'
                        ? 'bonusCapHP'
                        : `current${statKey.charAt(0).toUpperCase()}${statKey.slice(1)}`;

                const rawBaseVal = targetRecord[baseField] ?? 0;
                const maxCapVal = targetRecord[capKey] ?? 999;

                // 1. Calculate the actual net gain allowed on the base stat
                const newBaseVal = Math.min(maxCapVal, rawBaseVal + amount);
                const actualGain = newBaseVal - rawBaseVal;

                if (actualGain <= 0) return;

                // 2. Add net gain to effectiveStats key (preserving equipment bonuses)
                const effectiveField =
                    statKey === 'hp'
                        ? (updated.maxHp !== undefined ? 'maxHp' : 'bonusCapHP')
                        : baseField;

                if (updated[effectiveField] !== undefined) {
                    updated[effectiveField] = (updated[effectiveField] ?? 0) + actualGain;
                }
            });
        }

        return updated;
    }, [shipData, effectiveStats, selectedFodder, isLuckIncreaseMode]);

    // Co-located API route call
    const modernizeMutation = useMutation({
        mutationFn: async (unequipFirst: boolean) => {
            if (!shipData) return;
            const response = await fetch(`${apiUrl}/api/player/ship-modernization-request`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({
                    targetPlayerShipId: shipData.playerShipId,
                    targetPlayerFodderShipIds: selectedFodder.map((s) => s.playerShipId),
                    isLuckMode: isLuckIncreaseMode,
                    unequipFirst,
                }),
            });
            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.message || 'Failed to modernize ship.');
            }

            return response.json();
        },
        onSuccess: () => {
            // 1. Invalidate queries to trigger background sync across fleets & roster
            queryClient.invalidateQueries({ queryKey: ['playerFleetsData'] });
            queryClient.invalidateQueries({ queryKey: ['playerRosterData'] });

            // 2. Clear selected fodder slots
            //setSelectedFodder([]);

            // 3. Pass updated ship object to parent callback so local state updates immediately
            onSuccess?.();
        },
    });

    if (!shipData) {
        return (
            <div
                style={{
                    zIndex: '1001',
                    position: 'fixed',
                    top: '0',
                    right: '0',
                    width: '1200px',
                    height: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'var(--bg-overlay, rgba(15, 23, 42, 0.95))',
                    margin: 0,
                    padding: '24px',
                    boxSizing: 'border-box',
                    borderLeft: '1px solid #334155',
                }}
            >
                <h1 style={{ color: 'var(--color-text, #f8fafc)', fontSize: '1.25rem' }}>
                    There is no active ship data.
                </h1>
            </div>
        );
    }

    const handleRemoveFodder = (indexToRemove: number) => {
        setSelectedFodder((prev) => prev.filter((_, idx) => idx !== indexToRemove));
    };

    const handleAddFodder = (shipToAdd: PlayerRosterEntry) => {
        setSelectedFodder((prev) => {
            // Stop if maximum 5 slots are already filled
            if (prev.length >= 5) return prev;

            // Optional: Prevent adding the exact same ship instance twice
            if (prev.some((ship) => ship.playerShipId === shipToAdd.playerShipId)) {
                return prev;
            }

            return [...prev, shipToAdd];
        });

        setIsShipSelectionPanelOpen(false)
    };
    // Compute disabled ship IDs for the selection panel/roster table
    const disabledShipIds = useMemo(() => {
        if (!shipRoster) return [];

        const selectedFodderIds = new Set<number>(
            selectedFodder.map((ship) => ship.playerShipId)
        );

        return shipRoster
            .filter((ship) => {
                // Rule 1: The ship being modernized cannot feed into itself
                const isTargetShip = shipData ? ship.playerShipId === shipData.playerShipId : false;

                // Rule 2: Locked ships
                const isLocked = ship.isLocked;

                // Rule 3: Ships assigned to a fleet
                const isAssigned = ship.assignedFleetNumber !== undefined && ship.assignedFleetNumber !== null;

                // Rule 4: Ships already added to fodder slots
                const isAlreadySelected = selectedFodderIds.has(ship.playerShipId);
                // Rule 5: Luck Mode restriction - disable non-duplicate ships
                const isNonDuplicateInLuckMode = isLuckIncreaseMode && shipData
                    ? ship.originalShipCode !== shipData.originalShipCode
                    : false;
                return isTargetShip || isLocked || isAssigned || isAlreadySelected || isNonDuplicateInLuckMode;
            })
            .map((ship) => ship.playerShipId);
    }, [shipRoster, shipData, selectedFodder, isLuckIncreaseMode]);

    const handleLuckModeToggle = (enableLuckMode: boolean) => {
        setIsLuckIncreaseMode(enableLuckMode);

        // When enabling Luck Mode, automatically strip out non-duplicate ships from selectedFodder
        if (enableLuckMode && shipData) {
            setSelectedFodder((prev) =>
                prev.filter((ship) => ship.originalShipCode === shipData.originalShipCode)
            );
        }
    };

    const areAllDuplicates = selectedFodder.length > 0 && selectedFodder.every(
        (fodder) => fodder.originalShipCode === shipData.originalShipCode || fodder.name === shipData.name
    );

    const isUpdating = modernizeMutation.isPending || Boolean(isExternalUpdating);

    return (
        <ModalBackdrop
            onClose={closeModal}
            // Central source of truth: dismissal is blocked while submitting form.
            dismissible={!isUpdating}
            // Standardizing backdrop appearance via base refit context style tokens.
            style={{ zIndex: 1000 }} // Refit context z-index token override.
        >
            <div
                style={{
                    zIndex: '1001',
                    position: 'fixed',
                    top: '0',
                    right: '0',
                    width: '1200px',
                    height: '100%',
                    display: 'flex',
                    background: 'var(--bg-overlay, #0f172a)',
                    color: '#f8fafc',
                    margin: 0,
                    padding: '24px',
                    boxSizing: 'border-box',
                    gap: '24px',
                    borderLeft: '1px solid #334155',
                    boxShadow: '-8px 0 24px rgba(0, 0, 0, 0.5)',
                    opacity: isUpdating ? 0.6 : 1,
                    pointerEvents: isUpdating ? 'none' : 'auto',
                    transition: 'opacity 0.2s ease',
                }}
            >
                {/* ========================================================================= */}
                {/* LEFT SIDE: Artwork & Stats Sub-panels (~70% width)                        */}
                {/* ========================================================================= */}
                <div
                    style={{
                        flex: '7',
                        minWidth: 0,
                        display: 'flex',
                        gap: '16px',
                        alignItems: 'stretch', // Fills artwork to match stats box height cleanly
                        overflowY: 'auto',
                        overflowX: 'hidden',
                        paddingRight: '12px',
                        boxSizing: 'border-box',
                    }}
                >
                    {/* Sub-column 1: Full-Height Image Container with Bottom Overlay */}
                    <div
                        style={{
                            flex: '1',
                            minWidth: 0,
                            position: 'relative',
                            borderRadius: '8px',
                            overflow: 'hidden',
                            backgroundColor: 'rgba(30, 41, 59, 0.4)',
                            border: '1px solid rgba(255, 255, 255, 0.15)',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'flex-end',
                            minHeight: '100%',
                            boxSizing: 'border-box',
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

                        {/* Overlaid Info Panel (Pinned at Bottom) */}
                        <div
                            style={{
                                position: 'relative',
                                zIndex: 2,
                                margin: '12px',
                                padding: '12px 14px',
                                backgroundColor: 'rgba(15, 23, 42, 0.85)',
                                backdropFilter: 'blur(8px)',
                                borderRadius: '6px',
                                border: '1px solid rgba(255, 255, 255, 0.2)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '6px',
                                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.4)',
                                boxSizing: 'border-box',
                            }}
                        >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ fontWeight: 'bold', fontSize: '1.1rem', color: '#f8fafc' }}>
                                    {shipData.name}
                                </span>
                                <span style={{ fontWeight: '600', color: '#38bdf8' }}>Level {shipData.level}</span>
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '4px',
                                        fontSize: '0.8rem',
                                        opacity: 0.8,
                                        lineHeight: 1,
                                    }}
                                >
                                    <span>LB:</span>
                                    <StarRating rating={shipData.limitBreakCount ?? 0} size={14} />
                                </span>
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ color: '#cbd5e1' }}>{shipData.nationality}</span>
                                <span
                                    style={{
                                        backgroundColor: 'rgba(0, 0, 0, 0.6)',
                                        color: '#ffffff',
                                        padding: '2px 8px',
                                        borderRadius: '4px',
                                        fontSize: '0.75rem',
                                        fontWeight: 'bold',
                                        border: '1px solid rgba(255, 255, 255, 0.15)',
                                    }}
                                >
                                    {formatShipType(shipData.shipType)}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Sub-column 2: Current Stats & Modernization Preview Stack */}
                    <div
                        style={{
                            flex: '1',
                            minWidth: 0,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '10px',
                            boxSizing: 'border-box',
                        }}
                    >
                        {/* 1. Baseline Current Stats Box */}
                        <div
                            className="RefitShipInfoPanelBasicStats"
                            style={{
                                display: 'grid',
                                gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr) auto',
                                gap: '8px 12px',
                                alignItems: 'center',
                                width: '100%',
                                boxSizing: 'border-box',
                                backgroundColor: 'rgba(30, 41, 59, 0.5)',
                                padding: '12px',
                                borderRadius: '8px',
                                border: '1px solid rgba(255, 255, 255, 0.08)',
                            }}
                        >
                            {(() => {
                                // Configurable color and glow for maxed/capped stat numbers
                                const CAP_HIGHLIGHT_COLOR = '#f97316'; // Orange-red for maxed stat number

                                const currentStats = [
                                    ...SHIP_STAT_MATRIX.map(({ baseKey, abbreviation }) => {
                                        const currentStatKey = `current${baseKey.charAt(0).toUpperCase()}${baseKey.slice(1)}`;

                                        // Cap detection on raw base stat
                                        const statKey = baseKey as BaseStatKey;
                                        const capKey = STAT_CAP_KEYS?.[statKey];
                                        const baseField = statKey === 'hp' ? 'bonusCapHP' : currentStatKey;
                                        const targetRecord = (shipData ?? {}) as Record<string, any>;
                                        const rawBaseVal = targetRecord[baseField] ?? 0;
                                        const maxCapVal = capKey ? (targetRecord[capKey] ?? 999) : 999;
                                        const isAtMaxCap = capKey ? rawBaseVal >= maxCapVal : false;

                                        return {
                                            key: baseKey,
                                            label: abbreviation,
                                            value: effectiveStats[currentStatKey] ?? 0,
                                            icon: getStatIcon(baseKey),
                                            isAtMaxCap,
                                        };
                                    }),
                                    {
                                        key: 'airplaneCount',
                                        label: 'Aircraft',
                                        value: shipData?.maxAirplaneCount ?? 0,
                                        icon: getStatIcon('airplaneCount'),
                                        isAtMaxCap: false,
                                    },
                                    {
                                        key: 'speed',
                                        label: 'Speed',
                                        value: effectiveSpeed ?? shipData?.speed,
                                        icon: getStatIcon('speed'),
                                        isAtMaxCap: false,
                                    },
                                    {
                                        key: 'range',
                                        label: 'Range',
                                        value: effectiveRange ?? shipData?.range,
                                        icon: getStatIcon('range'),
                                        isAtMaxCap: false,
                                    },
                                ];

                                return currentStats.map(({ key, label, value, icon: StatIcon, valueColor, isAtMaxCap }: any) => (
                                    <React.Fragment key={key}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                                            {StatIcon && <StatIcon className={StatIcon} size={16} />}
                                            <span style={{ fontSize: '0.8rem', color: '#cbd5e1', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                {label}
                                            </span>
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', paddingRight: '4px' }}>
                                            <span
                                                style={{
                                                    fontSize: '0.85rem',
                                                    fontWeight: '600',
                                                    color: isAtMaxCap ? CAP_HIGHLIGHT_COLOR : (valueColor ?? 'inherit'),
                                                    fontVariantNumeric: 'tabular-nums'
                                                }}
                                            >
                                                {value}
                                            </span>
                                        </div>
                                    </React.Fragment>
                                ));
                            })()}
                        </div>

                        {/* Transition Divider */}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', padding: '2px 0' }}>
                            <div style={{ flex: 1, height: '1px', backgroundColor: 'rgba(255, 255, 255, 0.1)' }} />
                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#38bdf8', fontSize: '0.72rem', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                <span>↓ Modernized Stats Preview</span>
                            </div>
                            <div style={{ flex: 1, height: '1px', backgroundColor: 'rgba(255, 255, 255, 0.1)' }} />
                        </div>

                        {/* 2. Modernized Preview Stats Box */}
                        <div
                            className="RefitShipInfoPanelModernizedStats"
                            style={{
                                display: 'grid',
                                gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr) auto',
                                gap: '8px 12px',
                                alignItems: 'center',
                                width: '100%',
                                boxSizing: 'border-box',
                                backgroundColor: 'rgba(15, 23, 42, 0.6)',
                                padding: '12px',
                                borderRadius: '8px',
                                border: selectedFodder.length > 0 ? '1px solid rgba(56, 189, 248, 0.35)' : '1px solid rgba(255, 255, 255, 0.08)',
                            }}
                        >
                            {(() => {
                                const CAP_BLOCKED_COLOR = '#ef4444'; // Red color indicating stat capped / (+0)
                                const CAP_HIGHLIGHT_COLOR = '#f97316'; // Orange-red for baseline maxed/capped stat
                                // Calculate potential yield from selected fodder
                                let potentialYields: Record<string, number> = {};
                                if (selectedFodder.length > 0) {
                                    if (isLuckIncreaseMode) {
                                        const luckYield = calculateLuckBulkModernization(
                                            selectedFodder.map((fodder) => ({
                                                shipType: fodder.shipType,
                                                level: fodder.level ?? 1,
                                                originalShipCode: fodder.originalShipCode,
                                                isDuplicate:
                                                    fodder.originalShipCode === shipData?.originalShipCode ||
                                                    fodder.name === shipData?.name,
                                            })),
                                            shipData?.originalShipCode
                                        );
                                        potentialYields['luck'] = luckYield.amount;
                                    } else {
                                        const bulkYields = calculateBulkModernization(
                                            selectedFodder.map((fodder) => ({
                                                shipType: fodder.shipType,
                                                level: fodder.level ?? 1,
                                            }))
                                        );
                                        bulkYields.forEach(({ stats, amount }) => {
                                            potentialYields[stats] = amount;
                                        });
                                    }
                                }

                                const modernizedStatsList = [
                                    // Standard modernizable stats (Firepower, Torpedo, Anti-Air, Armor, Luck, etc.)
                                    ...SHIP_STAT_MATRIX.map(({ baseKey, abbreviation }) => {
                                        const currentStatKey = `current${baseKey.charAt(0).toUpperCase()}${baseKey.slice(1)}`;
                                        const currVal = effectiveStats[currentStatKey] ?? 0;
                                        const previewVal = previewStats[currentStatKey] ?? currVal;
                                        const isImproved = previewVal > currVal;

                                        // Cap detection
                                        const statKey = baseKey as BaseStatKey;
                                        const capKey = STAT_CAP_KEYS?.[statKey];
                                        const baseField = statKey === 'hp' ? 'bonusCapHP' : currentStatKey;
                                        const targetRecord = (shipData ?? {}) as Record<string, any>;
                                        const rawBaseVal = targetRecord[baseField] ?? 0;
                                        const maxCapVal = capKey ? (targetRecord[capKey] ?? 999) : 999;
                                        const isAtMaxCap = capKey ? rawBaseVal >= maxCapVal : false;

                                        const potential = potentialYields[baseKey] ?? 0;
                                        const isCappedBlocked = selectedFodder.length > 0 && potential > 0 && !isImproved;

                                        let diff = null;
                                        let valueColor = 'inherit';
                                        let diffColor = '#4ade80';

                                        if (isImproved) {
                                            diff = `+${previewVal - currVal}`;
                                            valueColor = '#4ade80';
                                            diffColor = '#4ade80';
                                        } else if (isCappedBlocked) {
                                            // Triggered by fodder selection -> Pure Red (+0)
                                            diff = '+0';
                                            valueColor = CAP_BLOCKED_COLOR;
                                            diffColor = CAP_BLOCKED_COLOR;
                                        } else if (isAtMaxCap) {
                                            // Already at cap baseline -> Orange-Red
                                            valueColor = CAP_HIGHLIGHT_COLOR;
                                        }

                                        return {
                                            key: `mod-${baseKey}`,
                                            label: abbreviation,
                                            value: previewVal,
                                            diff,
                                            icon: getStatIcon(baseKey),
                                            valueColor,
                                            diffColor,
                                        };
                                    }),
                                    // Static attributes that CANNOT be modernized
                                    {
                                        key: 'mod-airplaneCount',
                                        label: 'Aircraft',
                                        value: shipData?.maxAirplaneCount ?? 0,
                                        diff: null,
                                        icon: getStatIcon('airplaneCount'),
                                        valueColor: 'var(--color-airplane-highlight, lightblue)',
                                        diffColor: 'inherit',
                                    },
                                    {
                                        key: 'mod-speed',
                                        label: 'Speed',
                                        value: effectiveSpeed ?? shipData?.speed,
                                        diff: null,
                                        icon: getStatIcon('speed'),
                                        valueColor: 'inherit',
                                        diffColor: 'inherit',
                                    },
                                    {
                                        key: 'mod-range',
                                        label: 'Range',
                                        value: effectiveRange ?? shipData?.range,
                                        diff: null,
                                        icon: getStatIcon('range'),
                                        valueColor: 'inherit',
                                        diffColor: 'inherit',
                                    },
                                ];

                                return modernizedStatsList.map(({ key, label, value, diff, icon: StatIcon, valueColor, diffColor }: any) => (
                                    <React.Fragment key={key}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                                            {StatIcon && <StatIcon className={StatIcon} size={16} />}
                                            <span style={{ fontSize: '0.8rem', color: '#cbd5e1', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                {label}
                                            </span>
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '4px', paddingRight: '4px' }}>
                                            <span
                                                style={{
                                                    fontSize: '0.85rem',
                                                    fontWeight: '600',
                                                    color: valueColor ?? 'inherit',
                                                    fontVariantNumeric: 'tabular-nums',
                                                }}
                                            >
                                                {value}
                                            </span>
                                            {diff && (
                                                <span style={{ fontSize: '0.7rem', fontWeight: 'bold', color: diffColor ?? '#4ade80' }}>
                                                    ({diff})
                                                </span>
                                            )}
                                        </div>
                                    </React.Fragment>
                                ));
                            })()}
                        </div>
                    </div>
                </div>

                {/* ========================================================================= */}
                {/* RIGHT SIDE: Fodder Slots (5) & Modernize Controls (~30% width)            */}
                {/* ========================================================================= */}
                <div
                    style={{
                        flex: '3',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: '16px',
                    }}
                >
                    {/* Header Title */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontWeight: 'bold', fontSize: '1.05rem', color: '#e2e8f0' }}>
                            Modernization Material ({selectedFodder.length}/5)
                        </span>
                        {selectedFodder.length > 0 && (
                            <button
                                onClick={() => !isUpdating && setSelectedFodder([])}
                                style={{
                                    background: 'transparent',
                                    border: 'none',
                                    color: isUpdating ? '#64748b' : '#ef4444',
                                    fontSize: '0.8rem',
                                    cursor: isUpdating ? 'not-allowed' : 'pointer',
                                    textDecoration: 'underline',
                                    opacity: isUpdating ? 0.5 : 1,
                                }}
                            >
                                Clear All
                            </button>
                        )}
                    </div>

                    {/* Fodder Slots */}
                    <div
                        style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '12px',
                            flex: 1,
                            overflowY: 'auto',
                            position: 'relative',
                        }}
                    >
                        {Array.from({ length: 5 }).map((_, index) => {
                            const fodderShip = selectedFodder[index] ?? null;

                            return (
                                <div
                                    key={index}
                                    onMouseEnter={() => setHoveredSlotIndex(index)}
                                    onMouseLeave={() => setHoveredSlotIndex(null)}
                                    style={{
                                        position: 'relative',
                                        width: '100%',
                                        height: '90px',
                                    }}
                                >
                                    {fodderShip ? (
                                        <div
                                            onClick={() => !isUpdating && handleRemoveFodder(index)}
                                            style={{
                                                position: 'relative',
                                                width: '100%',
                                                height: '100%',
                                                cursor: isUpdating ? 'not-allowed' : 'pointer',
                                            }}
                                        >
                                            <FodderShipCard
                                                shipData={fodderShip}
                                                isSelected={false}
                                                onClick={() => !isUpdating && handleRemoveFodder(index)}
                                            />


                                            {/* Centered Hover Overlay with REMOVE Button */}
                                            {hoveredSlotIndex === index && (
                                                <div
                                                    style={{
                                                        position: 'absolute',
                                                        top: 0,
                                                        left: 0,
                                                        width: '100%',
                                                        height: '100%',
                                                        backgroundColor: 'rgba(15, 23, 42, 0.75)',
                                                        borderRadius: '8px',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        zIndex: 5,
                                                        transition: 'all 0.15s ease',
                                                    }}
                                                >
                                                    <button
                                                        style={{
                                                            backgroundColor: '#ef4444',
                                                            color: '#ffffff',
                                                            border: 'none',
                                                            borderRadius: '6px',
                                                            padding: '6px 18px',
                                                            fontSize: '0.8rem',
                                                            fontWeight: '700',
                                                            letterSpacing: '0.05em',
                                                            textTransform: 'uppercase',
                                                            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.4)',
                                                            pointerEvents: 'none', // Allows clicks to pass through to the parent container
                                                        }}
                                                    >
                                                        REMOVE
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <div
                                            onClick={() => !isUpdating && setIsShipSelectionPanelOpen(true)}
                                            style={{
                                                width: '100%',
                                                height: '100%',
                                                boxSizing: 'border-box',
                                                border: '1px dashed rgba(255, 255, 255, 0.2)',
                                                borderRadius: '8px',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                gap: '8px',
                                                backgroundColor: 'rgba(30, 41, 59, 0.3)',
                                                color: '#94a3b8',
                                                transition: 'all 0.15s ease',
                                                cursor: isUpdating ? 'not-allowed' : 'pointer',
                                                opacity: isUpdating ? 0.6 : 1,
                                            }}
                                            onMouseEnter={(e) => {
                                                e.currentTarget.style.borderColor = 'rgba(96, 165, 250, 0.6)';
                                                e.currentTarget.style.color = '#60a5fa';
                                            }}
                                            onMouseLeave={(e) => {
                                                e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.2)';
                                                e.currentTarget.style.color = '#94a3b8';
                                            }}
                                        >
                                            <span style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>+</span>
                                            <span style={{ fontSize: '0.85rem', fontWeight: '500' }}>
                                                Select Fodder Ship #{index + 1}
                                            </span>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    {/* Bottom Controls */}
                    <div
                        style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '12px',
                            marginTop: 'auto',
                            paddingTop: '12px',
                        }}
                    >
                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                backgroundColor: 'rgba(30, 41, 59, 0.6)',
                                padding: '8px 12px',
                                borderRadius: '6px',
                                border: '1px solid rgba(255, 255, 255, 0.1)',
                            }}
                        >
                            <div style={{ display: 'flex', flexDirection: 'column', width: '250px' }}>
                                <span style={{ fontSize: '0.85rem', fontWeight: '600', color: '#f1f5f9' }}>
                                    Luck Modernization Mode
                                </span>
                                <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
                                    {areAllDuplicates
                                        ? 'Luck upgrade eligible'
                                        : 'Requires duplicate ship selections'}
                                </span>
                            </div>

                            <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', gap: '8px' }}>
                                <span style={{ fontSize: '0.8rem', color: isLuckIncreaseMode ? '#fbbf24' : '#cbd5e1' }}>
                                    {isLuckIncreaseMode ? 'ON' : 'OFF'}
                                </span>
                                <input
                                    type="checkbox"
                                    checked={isLuckIncreaseMode}
                                    disabled={isUpdating}
                                    onChange={(e) => handleLuckModeToggle(e.target.checked)}
                                    style={{ cursor: isUpdating ? 'not-allowed' : 'pointer', width: '16px', height: '16px' }}
                                />
                            </label>
                        </div>

                        <div style={{ display: 'flex', gap: '12px' }}>
                            <button
                                disabled={selectedFodder.length === 0 || isUpdating}
                                onClick={() => modernizeMutation.mutate(false)}
                                style={{
                                    flex: 1,
                                    padding: '12px 14px',
                                    fontSize: '0.85rem',
                                    fontWeight: 'bold',
                                    color: '#ffffff',
                                    background: selectedFodder.length > 0
                                        ? 'linear-gradient(135deg, rgba(30, 58, 138, 0.9), rgba(15, 23, 42, 0.95))'
                                        : 'rgba(51, 65, 85, 0.4)',
                                    border: selectedFodder.length > 0
                                        ? '1px solid rgba(96, 165, 250, 0.6)'
                                        : '1px solid rgba(255, 255, 255, 0.1)',
                                    borderRadius: '6px',
                                    cursor: selectedFodder.length > 0 && !isUpdating ? 'pointer' : 'not-allowed',
                                    opacity: selectedFodder.length > 0 && !isUpdating ? 1 : 0.5,
                                    boxShadow: selectedFodder.length > 0 ? '0 2px 6px rgba(0, 0, 0, 0.3)' : 'none',
                                    transition: 'all 0.15s ease-in-out',
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.5px',
                                }}
                            >
                                Modernize (Scrap All)
                            </button>

                            <button
                                disabled={selectedFodder.length === 0 || isUpdating}
                                onClick={() => modernizeMutation.mutate(true)}
                                style={{
                                    flex: 1,
                                    padding: '12px 14px',
                                    fontSize: '0.85rem',
                                    fontWeight: 'bold',
                                    color: '#ffffff',
                                    background: selectedFodder.length > 0
                                        ? 'linear-gradient(135deg, rgba(16, 185, 129, 0.85), rgba(6, 78, 59, 0.95))'
                                        : 'rgba(52, 211, 153, 0.6)',
                                    border: selectedFodder.length > 0
                                        ? '1px solid rgba(52, 211, 153, 0.6)'
                                        : '1px solid rgba(255, 255, 255, 0.1)',
                                    borderRadius: '6px',
                                    cursor: selectedFodder.length > 0 && !isUpdating ? 'pointer' : 'not-allowed',
                                    opacity: selectedFodder.length > 0 && !isUpdating ? 1 : 0.5,
                                    boxShadow: selectedFodder.length > 0 ? '0 2px 6px rgba(0, 0, 0, 0.3)' : 'none',
                                    transition: 'all 0.15s ease-in-out',
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.5px',
                                }}
                            >
                                Modernize (Unequip First)
                            </button>
                        </div>
                    </div>
                </div>
                <div
                    className="closable-overlay"
                    onClick={() => {
                        if (!isUpdating) setIsShipSelectionPanelOpen(false);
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
                        pointerEvents: isShipSelectionPanelOpen && !isUpdating ? 'auto' : 'none',
                        transition: 'opacity 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
                    }}
                >
                    <div
                        onClick={(e) => e.stopPropagation()} // Prevent backdrop click from closing when clicking inside panel
                        style={{
                            position: 'fixed',
                            top: '0',
                            bottom: '0',
                            right: '0',
                            width: 'max-content' /* Increased canvas size width */,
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
                            roster={shipRoster}
                            onShipClick={(ship) => {
                                if (!isUpdating) handleAddFodder(ship);
                            }}
                            ignoreLock={false}
                            disabledShipIds={disabledShipIds}
                        />
                    </div>
                </div>
            </div>
        </ModalBackdrop>
    );
};