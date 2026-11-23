
import { useEffect, useState } from 'react'
import styles from './ShipInfoPanel.module.css'
import { isAircraftEquipment, type PlayerRosterEntry, RANGE_OPTIONS, SHIP_STAT_MATRIX, SPEED_OPTIONS } from '@deephorizon/shared'
import { StarRating } from './StarRatingComponent'
import { HealthBar } from './HealthBarComponent'
import React from 'react'
import { ResourceMeterBar } from './ResourceMeterBar'
import fuelIcon from '@assets/icons/fuel.png';
import ammoIcon from '@assets/icons/ammo.png';
import { EquipmentSlot } from './EquipmentSlot'
import { ShipImageContainer } from './ShipImageContainer'
import { ExpBar } from './ExpBar'
import { useEffectiveShipStats } from '../../hooks/useEffectiveShipStats'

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

    const { effectiveStats, effectiveSpeed, effectiveRange, equipmentBonuses } = useEffectiveShipStats(shipData);

    if (!shipData) {
        return (
            <div>
                How did you get here?
            </div>
        );
    }

    // const [effectiveSpeed, setEffectiveSpeed] = useState<string>(shipData?.speed ?? '');
    // const [effectiveRange, setEffectiveRange] = useState<string>(shipData?.range ?? '');

    // useEffect(() => {
    //     if (!shipData) return;

    //     // 1. Initialize with base ship stats
    //     let highestSpeed = shipData.speed;
    //     let highestSpeedRank = getRank(shipData.speed, SPEED_OPTIONS);

    //     let highestRange = shipData.range;
    //     let highestRangeRank = getRank(shipData.range, RANGE_OPTIONS);

    //     const totals: Record<string, number> = {};

    //     if (shipData.equipment) {
    //         shipData.equipment.forEach((slot) => {
    //             if (!slot.template) return;

    //             const template = slot.template;
    //             const upgradeLevel = slot.upgradeLevel ?? 0;

    //             // 2. Check for Speed Upgrade
    //             if (template.speed) {
    //                 const itemSpeedRank = getRank(template.speed, SPEED_OPTIONS);
    //                 if (itemSpeedRank > highestSpeedRank) {
    //                     highestSpeedRank = itemSpeedRank;
    //                     highestSpeed = template.speed;
    //                 }
    //             }

    //             // 3. Check for Range Upgrade
    //             if (template.range) {
    //                 const itemRangeRank = getRank(template.range, RANGE_OPTIONS);
    //                 if (itemRangeRank > highestRangeRank) {
    //                     highestRangeRank = itemRangeRank;
    //                     highestRange = template.range;
    //                 }
    //             }

    //             // 4. Base Stats + Upgrade Scaling
    //             if (template.baseStats) {
    //                 Object.entries(template.baseStats).forEach(([statKey, baseVal]) => {
    //                     if (typeof baseVal !== 'number') return;
    //                     const scaledVal = baseVal + (baseVal * upgradeLevel * (template.statMultiplierPerLevel ?? 0));
    //                     totals[statKey] = (totals[statKey] || 0) + scaledVal;
    //                 });
    //             }

    //             // 5. Stat Milestones
    //             if (Array.isArray(template.statMilestones)) {
    //                 template.statMilestones.forEach((milestone: any) => {
    //                     const reqLevel = milestone.level ?? milestone.requiredLevel ?? 0;
    //                     if (upgradeLevel >= reqLevel) {
    //                         const bonusMap = milestone.stats || milestone.bonusStats || {};
    //                         Object.entries(bonusMap).forEach(([statKey, bonusVal]) => {
    //                             if (typeof bonusVal === 'number') {
    //                                 totals[statKey] = (totals[statKey] || 0) + bonusVal;
    //                             }
    //                         });
    //                     }
    //                 });
    //             }
    //         });
    //     }

    //     const finalStats = Object.entries(totals).reduce((acc, [key, val]) => {
    //         acc[key] = Math.round(val * 100) / 100;
    //         return acc;
    //     }, {} as Record<string, number>);

    //     setEquipmentStats(finalStats);
    //     setEffectiveSpeed(highestSpeed);
    //     setEffectiveRange(highestRange);
    // }, [shipData]);


    return (
        <div className={styles.ShipInfoPanelOverlay}>
            <div className={styles.ShipInfoPanelContent}>
                {/* Header */}
                <div className={styles.ShipInfoPanelHeader}>
                    <div className={styles.ShipInfoPanelHeaderGrid}>
                        <label className={styles.ShipInfoPanelShipNameLabel}>
                            {shipData.name}
                        </label>
                        <label className={styles.ShipInfoPanelNationalityLabel}>
                            {shipData.nationality}
                        </label>
                        <label className={styles.ShipInfoPanelLevelLabel}>
                            Level {shipData.level}
                        </label>
                        <div className={styles.ShipInfoPanelHealthBar}>
                            <div className={styles.ShipInfoPanelHealthBarLabel}>
                                <span>HP</span>
                                <span>{effectiveStats.effectiveCurrentHp}/{effectiveStats.effectiveMaxHp}</span>
                            </div>
                            <HealthBar
                                currentHp={effectiveStats.effectiveCurrentHp}
                                maxHp={effectiveStats.effectiveMaxHp}
                                height={15}
                                showText={false}
                            />
                        </div>
                        {/* EXP Bar (Visual only, no numbers) */}
                        <div style={{ gridColumn: 'span 2' }}>
                            <ExpBar
                                level={shipData.level}
                                currentExp={shipData.currentExp ?? 0}
                                requiredExp={shipData.requiredExp}
                                showValues={false}
                                height={8}
                            />
                        </div>
                        <div className={styles.ShipInfoPanelLimitBreak}>
                            <label className={styles.ShipInfoPanelLimitBreakLabel}>Limit Break:</label>
                            <StarRating rating={5} />
                        </div>
                    </div>
                </div>

                {/* Image Container */}
                <ShipImageContainer
                    imageUrl={shipData?.imageUrl}
                    alt={shipData?.name ?? 'Ship'}
                    className={styles.ShipInfoPanelImageContainer}
                    imageClassName={styles.ShipInfoPanelArtworkImage}
                />

                {/* Equipment Slots */}
                <div className={styles.ShipInfoPanelEquipmentSlotsContainer}>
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
                <div className={styles.ShipInfoPanelBasicStatsContainer}>
                    <div className={styles.ShipInfoPanelBasicStats}>
                        {SHIP_STAT_MATRIX.slice(1, 5).map(({ baseKey, currentKey, abbreviation }) => {
                            const currentStatKey = currentKey as keyof PlayerRosterEntry
                            //const currentStatKey = `current${baseKey.charAt(0).toUpperCase()}${baseKey.slice(1)}` as keyof PlayerRosterEntry;
                            const baseValue = shipData[currentStatKey] ?? 0;
                            const equipBonus = equipmentBonuses[baseKey];
                            return (
                                <React.Fragment key={baseKey}>
                                    {/* Column 1: Label */}
                                    <span className={styles.StatLabel}>{abbreviation}</span>

                                    {/* Column 2: Aligned Base Value + Attached Bonus */}
                                    <div className={styles.StatItemValueGroup}>
                                        <span className={styles.StatValue}>
                                            {String(baseValue)}
                                        </span>
                                        <span className={styles.EquipBonus}>
                                            {equipBonus ? `+${equipBonus}` : ''}
                                        </span>
                                    </div>
                                </React.Fragment>
                            );
                        })}
                    </div>
                    <div className={styles.ShipInfoPanelCurrentResources}>
                        {/* Fuel Meter */}
                        <ResourceMeterBar
                            label="Fuel"
                            icon={<img src={fuelIcon} alt="Fuel" className={styles.ResourceIconImage} />}
                            current={shipData.currentFuel}
                            showValues={false}
                            total={shipData.totalFuel}
                            height="100%"
                        />

                        {/* Ammo Meter */}
                        <ResourceMeterBar
                            label="Ammo"
                            icon={<img src={ammoIcon} alt="Ammo" className={styles.ResourceIconImage} />}
                            current={shipData.currentAmmo}
                            showValues={false}
                            total={shipData.totalAmmo}
                            height="100%"
                        />
                    </div>
                </div>

                {/* Swap Button */}
                <button
                    className={styles.ShipInfoPanelSwapButton}
                    onClick={() => modifyFleetCallback(shipData)}
                >
                    Swap
                </button>
            </div>
        </div>
    );
}


