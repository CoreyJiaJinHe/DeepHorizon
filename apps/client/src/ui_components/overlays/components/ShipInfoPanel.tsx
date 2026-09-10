
import { useEffect, useState } from 'react'
import styles from './ShipInfoPanel.module.css'
import { isAircraftEquipment, type PlayerRosterEntry, RANGE_OPTIONS, SHIP_STAT_MATRIX, SPEED_OPTIONS} from '@deephorizon/shared'
import { StarRating } from './StarRatingComponent'
import { HealthBar } from './HealthBarComponent'
import React from 'react'
import { ResourceMeterBar } from './ResourceMeterBar'
import fuelIcon from '@assets/icons/fuel.png';
import ammoIcon from '@assets/icons/ammo.png';
import { EquipmentSlot } from './EquipmentSlot'

interface ShipInfoPanelProps {
    shipData: PlayerRosterEntry | null,
    modifyFleetCallback: (ship: PlayerRosterEntry) => void
}
// Rank helper: returns array index as rank (-1 if null/undefined/not found)
export const getRank = <T extends string>(
    value: string | null | undefined,
    options: readonly T[]
): number => {
    return value ? options.indexOf(value as T) : -1;
};

export const ShipInfoPanel: React.FC<ShipInfoPanelProps> = ({ shipData, modifyFleetCallback }) => {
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

                        
                        // Determine if plane allocation controls should render for this slot
                        const hasAircraft = isAircraftEquipment(slot);

                        return (
                            <EquipmentSlot
                                key={index}
                                equipmentData={slot ?? null}

                                isSlotUsable={isUnlockedSlot}
                                isClickable={false}
                                showPlaneAllocation={hasAircraft}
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


