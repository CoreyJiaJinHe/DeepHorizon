



import { useState } from 'react'
import styles from './ShipInfoPanel.module.css'
import { isAircraftEquipment, SHIP_STAT_MATRIX, type PlayerRoster, type PlayerRosterEntry } from '@deephorizon/shared'
import { StarRating } from './StarRatingComponent'
import { HealthBar } from './HealthBarComponent'
import React from 'react'
import { useEffectiveShipStats } from '../../hooks/useEffectiveShipStats'
import { getStatIcon, } from './stat_icons/IconMatrix'
import { EquipmentSlot } from './EquipmentSlot'
import { ShipImageContainer } from './ShipImageContainer'
import { ExpBar } from './ExpBar'


interface ShipInfoPanelExtendedProps {
    shipData: PlayerRosterEntry | null,

}

export const ShipInfoPanelExtended: React.FC<ShipInfoPanelExtendedProps> = ({ shipData }) => {
    console.log("This is shipinfopanel:", shipData)

    const [imageError, setImageError] = useState(false);

    if (!shipData) {
        return (
            <div>
                How did you get here?
            </div>
        );
    }

    const { effectiveStats, effectiveSpeed, effectiveRange, equipmentBonuses } = useEffectiveShipStats(shipData);
    // console.log(effectiveSpeed)

    return (
        <div className={styles.ShipInfoPanelOverlayExtended}>
            {/* ================= LEFT COLUMN: Metadata, Stats & Equipment ================= */}
            <div className={styles.ShipInfoPanelLeftColumn}>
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
                                <span>{shipData.currentHp}/{shipData.maxHp}</span>
                            </div>
                            <HealthBar
                                currentHp={shipData.currentHp}
                                maxHp={shipData.maxHp}
                                height={15}
                                showText={false}
                            />
                        </div>
                        <div style={{ gridColumn: 'span 2' }}>
                            <ExpBar
                                level={shipData.level}
                                currentExp={shipData.currentExp ?? 0}
                                requiredExp={shipData.requiredExp} // Pass if supplied by DB, otherwise falls back to formula
                                height={10}
                            />
                        </div>
                        <div className={styles.ShipInfoPanelLimitBreak}>
                            <label className={styles.ShipInfoPanelLimitBreakLabel}>Limit Break:</label>
                            <StarRating rating={5} />
                        </div>
                    </div>
                </div>

                {/* Equipment Slots */}
                <div className={styles.ShipInfoPanelEquipmentSlotsContainer}>
                    {Array.from({ length: 6 }).map((_, index) => {
                        const slot = shipData?.equipment?.find((s: any) => s.slotIndex === index);
                        const isUnlockedSlot = index < (shipData?.slotCount ?? 0);
                        // Determine if plane allocation controls should render for this slot
                        const hasAircraft = isAircraftEquipment(slot);
                        console.log(slot,"Has Aircraft", hasAircraft)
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

                {/* Basic Stats & Resources (2 Stat-Pair Column Layout) */}
                <div className={styles.ShipInfoPanelBasicStatsContainerExtended}>
                    <div className={styles.ShipInfoPanelBasicStatsExtended}>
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

                            return allStats.map(({ key, label, value, icon: StatIcon }) => (
                                <React.Fragment key={key}>
                                    <div className={styles.StatItemLabelGroup}>
                                        {StatIcon && <StatIcon className={styles.StatIcon} size={20} />}
                                        <span className={styles.StatLabel}>{label}</span>
                                    </div>
                                    <div className={styles.StatItemValueGroup}>
                                        <span>{value}</span>
                                    </div>
                                </React.Fragment>
                            ));
                        })()}
                    </div>
                </div>
            </div>

            {/* ================= RIGHT COLUMN: Large Image & Class Banner ================= */}
            <div className={styles.ShipInfoPanelRightColumn}>
                <ShipImageContainer
                    imageUrl={shipData?.imageUrl}
                    alt="Ship Artwork"
                    imageClassName={styles.ShipInfoPanelArtworkImage}
                />

                {/* Ship Class Banner Stub */}
                <div className={styles.ShipInfoPanelShipTypeBanner}>
                    {shipData.shipType ?? 'Unknown Class'}
                </div>
            </div>
        </div>
    );
};
