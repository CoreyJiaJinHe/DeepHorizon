
import styles from './ShipInfoPanel.module.css'
import {type PlayerRoster, type PlayerRosterEntry} from '@deephorizon/shared'
interface ShipInfoPanelExtendedProps {
    shipData: PlayerRosterEntry,
    callbackfunction1: (shipId: number) => void
    callbackfunction2: any
}

export const ShipInfoPanel: React.FC<ShipInfoPanelExtendedProps> = ({shipData, callbackfunction1, callbackfunction2}) => {




    return (
        <div>
            <div className={styles.ShipInfoPanelHeader}>
                <div className={styles.ShipInfoPanelHeaderGrid}>
                    <label className={styles.ShipInfoPanelShipNameLabel}>
                        {shipData.name}
                    </label>
                    <label className={styles.ShipInfoPanelNationalityLabel}>
                        {shipData.nationality}
                    </label>
                    <label className={styles.ShipInfoPanelLevelLabel}>
                        {shipData.level}
                    </label>
                    <div className={styles.ShipInfoPanelHealthBar}>
                        <label className={styles.ShipInfoPanelHealthBarLabel}>
                            {shipData.currentHp}/{shipData.maxHp}
                        </label>
                    </div>
                    <div className={styles.ShipInfoPanelLimitBreak}>
                    <label>
                            Limit Break: {shipData.limitBreakCount}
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
