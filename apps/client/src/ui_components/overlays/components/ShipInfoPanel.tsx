
import styles from './ShipInfoPanel.module.css'

interface ShipInfoPanelExtendedProps {
    shipData: any,
    equipmentSlots: any,
    callbackfunction1: (shipId: number) => void
    callbackfunction2: any
}

export const ShipInfoPanel: React.FC<ShipInfoPanelExtendedProps> = (props) => {




    return (
        <div>
            <div className={styles.ShipInfoPanelHeader}>
                <div className={styles.ShipInfoPanelHeaderGrid}>
                    <label className={styles.ShipInfoPanelShipNameLabel}>


                    </label>
                    <label className={styles.ShipInfoPanelLevelLabel}>

                    </label>
                    <div className={styles.ShipInfoPanelHealthBar}>

                        <label className={styles.ShipInfoPanelHealthBarLabel}>

                        </label>
                    </div>
                </div>

            </div>
            <div className={styles.ShipInfoPanelImageContainer}>


            </div>
            <div className={styles.ShipInfoPanelEquipmentSlotsContainer}>



            </div>
            <div className={styles.ShipInfoPanelBasicStatsContainer}>
                <div className={styles.ShipInfoPanelBasicStats}>

                </div>
                <div className={styles.ShipInfoPanelCurrentResources}>

                </div>
            </div>
            <button className={styles.ShipInfoPanelSwapButton}>

            </button>

        </div>
    )


}
