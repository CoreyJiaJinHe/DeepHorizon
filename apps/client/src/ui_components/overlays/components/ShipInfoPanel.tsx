
import { useState } from 'react'
import styles from './ShipInfoPanel.module.css'
import { type PlayerRoster, type PlayerRosterEntry } from '@deephorizon/shared'
import { StarRating } from './StarRatingComponent'
import { HealthBar } from './HealthBarComponent'
interface ShipInfoPanelProps {
    shipData: PlayerRosterEntry | null,
    modifyFleetCallback: (ship: PlayerRosterEntry) => void
    callbackfunction2: any
}

export const ShipInfoPanel: React.FC<ShipInfoPanelProps> = ({ shipData, modifyFleetCallback, callbackfunction2 }) => {
    console.log("This is shipinfopanel:", shipData)

    const [imageError, setImageError] = useState(false);

    if (!shipData) {
        return (
            <div>
                How did you get here?
            </div>
        );
    }

    return (
        <div style={{
            zIndex:'1001',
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
                    minHeight:'200px',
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
                    {[...(shipData?.equipment ?? [])]
                    .sort((a, b) => a.slotIndex - b.slotIndex)
                    .map((slot) => (
                        <div key={slot.slotIndex}>
                            {slot.template != null && slot.template.name}
                        </div>
                    ))}
                </div>

                {/* Basic Stats & Resources */}
                <div className={styles.ShipInfoPanelBasicStatsContainer} style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div className={styles.ShipInfoPanelBasicStats} style={{ display: 'flex', justifyContent: 'space-between' }}>
                    </div>
                    <div className={styles.ShipInfoPanelCurrentResources} style={{ display: 'flex', justifyContent: 'space-between' }}>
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
