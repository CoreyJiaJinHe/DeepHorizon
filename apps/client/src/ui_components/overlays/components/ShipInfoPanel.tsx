
import { useEffect, useState } from 'react'
import styles from './ShipInfoPanel.module.css'
import { type FlattenedEquipmentSlot, type PlayerRosterEntry, RANGE_OPTIONS, SHIP_STAT_MATRIX, SPEED_OPTIONS } from '@deephorizon/shared'
import { StarRating } from './StarRatingComponent'
import { HealthBar } from './HealthBarComponent'
import React from 'react'
import { ResourceMeterBar } from './ResourceMeterBar'
import fuelIcon from '@assets/icons/fuel.png';
import ammoIcon from '@assets/icons/ammo.png';

interface ShipInfoPanelProps {
    shipData: PlayerRosterEntry | null,
    modifyFleetCallback: (ship: PlayerRosterEntry) => void
    callbackfunction2: any
}
// Rank helper: returns array index as rank (-1 if null/undefined/not found)
export const getRank = <T extends string>(
    value: string | null | undefined,
    options: readonly T[]
): number => {
    return value ? options.indexOf(value as T) : -1;
};

export const ShipInfoPanel: React.FC<ShipInfoPanelProps> = ({ shipData, modifyFleetCallback, callbackfunction2 }) => {
    console.log("This is shipinfopanel:", shipData)

    const [imageError, setImageError] = useState(false);
    const [equipmentStats, setEquipmentStats] = useState<Record<string, number>>({});
    if (!shipData) {
        return (
            <div>
                How did you get here?
            </div>
        );
    }

    const [effectiveSpeed, setEffectiveSpeed] = useState<string>(shipData?.speed ?? '');
    const [effectiveRange, setEffectiveRange] = useState<string>(shipData?.range ?? '');

    // In your useEffect:
    useEffect(() => {
        if (!shipData) return;

        // 1. Initialize with base ship stats
        let highestSpeed = shipData.speed;
        let highestSpeedRank = getRank(shipData.speed, SPEED_OPTIONS);

        let highestRange = shipData.range;
        let highestRangeRank = getRank(shipData.range, RANGE_OPTIONS);

        const totals: Record<string, number> = {};

        if (shipData.equipment) {
            shipData.equipment.forEach((slot) => {
                if (!slot.template) return;

                const template = slot.template;
                const upgradeLevel = slot.upgradeLevel ?? 0;

                // 2. Check for Speed Upgrade
                if (template.speed) {
                    const itemSpeedRank = getRank(template.speed, SPEED_OPTIONS);
                    if (itemSpeedRank > highestSpeedRank) {
                        highestSpeedRank = itemSpeedRank;
                        highestSpeed = template.speed;
                    }
                }

                // 3. Check for Range Upgrade
                if (template.range) {
                    const itemRangeRank = getRank(template.range, RANGE_OPTIONS);
                    if (itemRangeRank > highestRangeRank) {
                        highestRangeRank = itemRangeRank;
                        highestRange = template.range;
                    }
                }

                // 4. Base Stats + Upgrade Scaling
                if (template.baseStats) {
                    Object.entries(template.baseStats).forEach(([statKey, baseVal]) => {
                        if (typeof baseVal !== 'number') return;
                        const scaledVal = baseVal + (baseVal * upgradeLevel * (template.statMultiplierPerLevel ?? 0));
                        totals[statKey] = (totals[statKey] || 0) + scaledVal;
                    });
                }

                // 5. Stat Milestones
                if (Array.isArray(template.statMilestones)) {
                    template.statMilestones.forEach((milestone: any) => {
                        const reqLevel = milestone.level ?? milestone.requiredLevel ?? 0;
                        if (upgradeLevel >= reqLevel) {
                            const bonusMap = milestone.stats || milestone.bonusStats || {};
                            Object.entries(bonusMap).forEach(([statKey, bonusVal]) => {
                                if (typeof bonusVal === 'number') {
                                    totals[statKey] = (totals[statKey] || 0) + bonusVal;
                                }
                            });
                        }
                    });
                }
            });
        }

        const finalStats = Object.entries(totals).reduce((acc, [key, val]) => {
            acc[key] = Math.round(val * 100) / 100;
            return acc;
        }, {} as Record<string, number>);

        setEquipmentStats(finalStats);
        setEffectiveSpeed(highestSpeed);
        setEffectiveRange(highestRange);
    }, [shipData]);


    return (
        <div style={{
            zIndex: '1001',
            position: 'fixed',
            top: '0',
            right: '0',
            width: '400px',
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'var(--bg-overlay)',
            margin: 0,
            padding: '16px',
            boxSizing: 'border-box',
        }}>
            <div style={{
                display: 'flex',
                flexDirection: 'column',
                width: '100%',
                height: '100%',
                gap: '12px',
                boxSizing: 'border-box',
            }}>
                {/* Header */}
                <div className={styles.ShipInfoPanelHeader} style={{ width: '100%', display: 'flex', flexDirection: 'column' }}>
                    <div className={styles.ShipInfoPanelHeaderGrid} style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gap: '8px',
                        alignItems: 'center',
                        width: '100%',
                    }}>
                        <label className={styles.ShipInfoPanelShipNameLabel} style={{ fontWeight: 'bold', fontSize: '1.1rem', gridColumn: 'span 2' }}>
                            {shipData.name}
                        </label>
                        <label className={styles.ShipInfoPanelNationalityLabel} style={{ fontSize: '0.9rem', opacity: 0.8 }}>
                            {shipData.nationality}
                        </label>
                        <label className={styles.ShipInfoPanelLevelLabel} style={{ fontSize: '0.9rem', textAlign: 'right' }}>
                            Level {shipData.level}
                        </label>
                        <div className={styles.ShipInfoPanelHealthBar} style={{ gridColumn: 'span 2', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            <div className={styles.ShipInfoPanelHealthBarLabel} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                                <span>HP</span>
                                <span>{shipData.currentHp}/{shipData.maxHp}</span>
                            </div>
                            <HealthBar
                                currentHp={shipData.currentHp}
                                maxHp={shipData.maxHp}
                                height={15}
                                showText={false}
                            />
                        </div>
                        <div className={styles.ShipInfoPanelLimitBreak} style={{ gridColumn: 'span 2', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <label style={{ fontSize: '0.85rem' }}>Limit Break:</label>
                            <StarRating rating={5} />
                        </div>
                    </div>
                </div>

                {/* Image Container */}
                <div className={styles.ShipInfoPanelImageContainer} style={{
                    width: '100%',
                    flex: 1,
                    minHeight: '200px',
                    maxHeight: '200px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: '6px',
                    overflow: 'hidden',
                    backgroundColor: 'rgba(203, 213, 225, 0.3)',
                    position: 'relative',
                }}>
                    {shipData.imageUrl && !imageError ? (
                        <img
                            src={shipData.imageUrl}
                            alt="Ship"
                            onError={() => setImageError(true)}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                    ) : null}
                </div>

                {/* Equipment Slots */}
                <div className={styles.ShipInfoPanelEquipmentSlotsContainer} style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {Array.from({ length: 6 }).map((_, index) => {
                        const slot = shipData?.equipment?.find((s: any) => s.slotIndex === index);
                        const isUnlockedSlot = index < (shipData?.slotCount ?? 0);
                        return (
                            <EquipmentSlot
                                key={index}
                                equipmentData={slot ?? null}

                                isSlotUsable={isUnlockedSlot}
                                isClickable={false}
                                showPlaneAllocation={true}
                                onSlotClick={() => {
                                    console.log(`Clicked slot index ${index}`);
                                }}
                            />
                        );
                    })}
                </div>

                {/* Basic Stats & Resources */}
                <div className={styles.ShipInfoPanelBasicStatsContainer} style={{ width: '100%', display: 'flex', flexDirection: 'row', gap: '8px', }}>
                    <div
                        className={styles.ShipInfoPanelBasicStats}
                        style={{
                            display: 'grid',
                            gridTemplateColumns: 'max-content auto',
                            gap: '4px 16px',
                            alignItems: 'center',
                            width: '50%',
                            justifyContent: 'space-between'
                        }}
                    >
                        {SHIP_STAT_MATRIX.slice(1, 5).map(({ baseKey, abbreviation }) => {
                            const currentStatKey = `current${baseKey.charAt(0).toUpperCase()}${baseKey.slice(1)}` as keyof PlayerRosterEntry;
                            const baseValue = shipData[currentStatKey] ?? 0;
                            const equipBonus = equipmentStats[baseKey];

                            return (
                                <React.Fragment key={baseKey}>
                                    {/* Column 1: Label */}
                                    <span className={styles.StatLabel} style={{ marginRight: 'auto' }}>{abbreviation}</span>

                                    {/* Column 2: Aligned Base Value + Attached Bonus */}
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
                                        <span
                                            className={styles.StatValue}
                                            style={{ width: '28px', textAlign: 'right' }}
                                        >
                                            {String(baseValue)}
                                        </span>
                                        <span
                                            className={styles.EquipBonus}
                                            style={{ color: 'cyan', minWidth: '28px', paddingLeft: '4px' }}
                                        >
                                            {equipBonus ? `+${equipBonus}` : ''}
                                        </span>
                                    </div>
                                </React.Fragment>
                            );
                        })}
                    </div>
                    <div className={styles.ShipInfoPanelCurrentResources} style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '50%' }}>
                        {/* Fuel Meter */}
                        <ResourceMeterBar
                            label="Fuel"
                            icon={<img src={fuelIcon} alt="Fuel" style={{ width: '100%', height: '100%' }} />}
                            current={shipData.currentFuel}
                            showValues={false}
                            total={shipData.totalFuel}
                        />

                        {/* Ammo Meter */}
                        <ResourceMeterBar
                            label="Ammo"
                            icon={<img src={ammoIcon} alt="Ammo" style={{ width: '100%', height: '100%' }} />}
                            current={shipData.currentAmmo}
                            showValues={false}
                            total={shipData.totalAmmo}
                        />


                    </div>
                </div>

                {/* Swap Button */}
                <button className={styles.ShipInfoPanelSwapButton}
                    onClick={() => modifyFleetCallback(shipData)}
                    style={{
                        width: '100%',
                        padding: '10px 16px',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        marginTop: 'auto',
                    }}
                >
                    Swap
                </button>
            </div>
        </div>
    );
}



export interface EquipmentSlotProps {
    equipmentData: FlattenedEquipmentSlot | null;
    isClickable: boolean;
    isSlotUsable: boolean; // <--- Determines if this slot index is usable by the ship
    showPlaneAllocation: boolean;
    onSlotClick: any;
    modifyPlaneAllocationCallback?: () => void; 
}

export const EquipmentSlot: React.FC<EquipmentSlotProps> = ({
    equipmentData,
    isSlotUsable = true,
    isClickable = false,
    showPlaneAllocation = false,
    onSlotClick,
    modifyPlaneAllocationCallback
}) => {
    // 1. Locked / Unusable Slot State (Exceeds ship's usable slot capacity)
    if (!isSlotUsable) {
        return (
            <div style={{
                display: 'flex',
                alignItems: 'center',
                height: '24px',
                width: '100%',
                padding: '0 8px',
                boxSizing: 'border-box',
                borderRadius: '4px',
                backgroundColor: 'rgba(0, 0, 0, 0.15)',
                opacity: 0.4,
                cursor: 'not-allowed',
            }}>
                <span style={{ color: '#94a3b8', fontStyle: 'italic', fontSize: '0.8rem' }}>Locked</span>
            </div>
        );
    }

    // State 2: Open / Empty Unlocked Slot
    if (!equipmentData || !equipmentData.template) {
        return (
            <div 
                onClick={isClickable ? onSlotClick : undefined}
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    height: '24px',
                    width: '100%',
                    padding: '0 8px',
                    boxSizing: 'border-box',
                    gap: '8px',
                    borderRadius: '4px',
                    backgroundColor: 'rgba(255, 255, 255, 0.03)',
                    border: '1px dashed rgba(255, 255, 255, 0.15)',
                    cursor: isClickable ? 'pointer' : 'default',
                }}
            >
                {showPlaneAllocation && (
                    <span style={{ fontSize: '0.85rem', minWidth: '20px', textAlign: 'right' }} />
                )}
                <div className={styles.IconContainer} style={{ width: '18px', height: '18px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <div style={{ width: '12px', height: '12px', backgroundColor: 'transparent', borderRadius: '2px' }} />
                </div>
                <span style={{ color: '#64748b', fontSize: '0.85rem' }}>Empty Slot</span>
            </div>
        );
    }
    const truncateThreshold = 30;

    // 3. Filled State Calculations
    const rawName = equipmentData.template.name ?? '';
    const truncatedName = rawName.length > truncateThreshold ? `${rawName.substring(0, truncateThreshold)}...` : rawName;
    const upgradeLevel = equipmentData.upgradeLevel;
    const showUpgrade = upgradeLevel != null && upgradeLevel !== 1;
    const showPlanes = showPlaneAllocation && equipmentData.planesAllocated != null && equipmentData.planesAllocated > 0;
    const isItemLocked = equipmentData.isLocked ?? false;

    return (
        <div 
            onClick={isClickable ? onSlotClick : undefined}
            style={{
                display: 'flex',
                alignItems: 'center',
                height: '24px',
                width: '100%',
                padding: '0 8px',
                boxSizing: 'border-box',
                gap: '8px',
                borderRadius: '4px',
                backgroundColor: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                cursor: isClickable ? 'pointer' : 'default',
            }}
        >
            {/* Plane Allocation (if enabled and applicable) */}
            {showPlaneAllocation && (
                <span 
                    onClick={(e) => {
                        // Only trigger if planes are allocated AND the callback was provided
                        if (showPlanes && modifyPlaneAllocationCallback) {
                            e.stopPropagation(); // Prevents triggering onSlotClick
                            modifyPlaneAllocationCallback();
                        }
                    }}
                    style={{ 
                        fontSize: '0.85rem', 
                        minWidth: '20px', 
                        textAlign: 'right', 
                        // Highlight color, underline, and pointer only if it's clickable
                        color: (showPlanes && modifyPlaneAllocationCallback) ? 'var(--color-airplane-highlight, lightblue)' : '#cbd5e1', 
                        fontWeight: 500,
                        cursor: (showPlanes && modifyPlaneAllocationCallback) ? 'pointer' : 'inherit',
                        textDecoration: (showPlanes && modifyPlaneAllocationCallback) ? 'underline' : 'none',
                    }}
                >
                    {showPlanes ? equipmentData.planesAllocated : ''}
                </span>
            )}

            {/* Img / Icon Slot */}
            <div className={styles.IconContainer} style={{ width: '18px', height: '18px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                {equipmentData ? (
                    <img src={"test.png"} alt="Equipment" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                ) : (
                    <div style={{ width: '12px', height: '12px', backgroundColor: '#cbd5e1', borderRadius: '2px' }} />
                )}
            </div>

            {/* Equipment Name (Truncated to 20 chars) */}
            <span title={rawName} style={{ fontSize: '0.9rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {truncatedName}
            </span>

            {/* Upgrade Level Star */}
            {showUpgrade && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '2px', fontSize: '0.8rem', color: '#eab308', flexShrink: 0 }}>
                    {upgradeLevel > 1 && (
                                    <span style={{ marginLeft: '0.4rem', color: 'currentColor', fontWeight: 'bold' }}>
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/>
                    </svg></span>
                    )}
                </div>
            )}

            {/* Item Lock SVG */}
            {isItemLocked && (
                <div title="Item Locked" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8', flexShrink: 0, marginLeft: showUpgrade ? '4px' : 'auto' }}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z"/>
                    </svg>
                </div>
            )}
        </div>
    );
};