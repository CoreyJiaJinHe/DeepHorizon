



import { useState } from 'react'
import styles from './ShipInfoPanel.module.css'
import { isAircraftEquipment, SHIP_STAT_MATRIX, type PlayerRoster, type PlayerRosterEntry } from '@deephorizon/shared'
import { StarRating } from './StarRatingComponent'
import { HealthBar } from './HealthBarComponent'
import React from 'react'
import { useEffectiveShipStats } from '../../../hooks/useEffectiveShipStats'
import { getStatIcon, } from './IconMatrix'
import { EquipmentSlot } from './EquipmentSlot'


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
        <div style={{
            zIndex: '1001',
            position: 'fixed',
            top: '0',
            right: '0',
            width: '900px', // Widened to accommodate the two-column split comfortably
            height: '100%',
            display: 'flex',
            background: 'var(--bg-overlay)',
            margin: 0,
            padding: '24px',
            boxSizing: 'border-box',
            gap: '24px',
        }}>
            {/* ================= LEFT COLUMN: Metadata, Stats & Equipment ================= */}
            <div style={{
                flex: '1',
                display: 'flex',
                flexDirection: 'column',
                gap: '16px',
                overflowY: 'auto',
                paddingRight: '8px',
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
                        <label className={styles.ShipInfoPanelShipNameLabel} style={{ fontWeight: 'bold', fontSize: '1.2rem', gridColumn: 'span 2' }}>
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
                {/* Equipment Slots */}
                <div className={styles.ShipInfoPanelEquipmentSlotsContainer} style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '8px' }}>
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

                {/* Basic Stats & Resources (2-Column Grid Layout) */}
                <div className={styles.ShipInfoPanelBasicStatsContainer} style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div
                        className={styles.ShipInfoPanelBasicStats}
                        style={{
                            display: 'grid',
                            gridTemplateColumns: 'max-content auto max-content auto',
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
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginRight: 'auto' }}>
                                        {StatIcon && <StatIcon className={styles.StatIcon} size={20} />}
                                        <span className={styles.StatLabel}>{label}</span>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
                                        <span>{value}</span>
                                    </div>
                                </React.Fragment>
                            ));
                        })()}
                    </div>
                </div>


            </div>

            {/* ================= RIGHT COLUMN: Large Image & Class Banner ================= */}
            <div style={{
                flex: '1.2',
                height: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative',
                borderRadius: '8px',
                overflow: 'hidden',
                backgroundColor: 'rgba(203, 213, 225, 0.2)',
            }}>
                {shipData.imageUrl && !imageError ? (
                    <img
                        src={shipData.imageUrl}
                        alt="Ship Artwork"
                        onError={() => setImageError(true)}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                ) : null}

                {/* Ship Class Banner Stub (Overlapping bottom-left of the image) */}
                <div style={{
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
                }}>
                    {shipData.shipType ?? 'Unknown Class'}
                </div>
            </div>
        </div>
    );
};