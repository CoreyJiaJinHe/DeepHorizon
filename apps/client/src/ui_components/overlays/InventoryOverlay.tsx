import styles from './InventoryOverlay.module.css';
import React from 'react';
import { useGameInventoryData} from '../../context/InventoryDataContext';
import {INVENTORY_RESOURCES} from '@deephorizon/shared'

interface InventoryShelfProps {
    onBack: () => void;
}

export const InventoryShelf: React.FC<InventoryShelfProps> = () => {
    const { inventory, isInventoryLoading } = useGameInventoryData();

    if (isInventoryLoading) {
        return <div className={styles.inventoryLoader}>Querying global storage registers...</div>;
    }

    return (
        <div className={styles.inventoryOverlayBody}>
            {/* ==========================================
                TEMPORARY DEBUGGER: REMOVE ONCE FIXED 
               ========================================== */}
            {/* <div style={{ background: '#000', color: '#00ffcc', padding: '10px', fontFamily: 'monospace', fontSize: '11px', border: '1px solid #333' }}>
                <strong>Raw Global Inventory State:</strong>
                {JSON.stringify(inventory, null, 2)}
            </div> */}
            {/* ========================================== */}

            <div className={styles.inventoryShelfContainer}>
                <div className={styles.inventoryGridShelf}>
                    {INVENTORY_RESOURCES.map((itemKey) => {
                        const amount = inventory[itemKey] ?? 0;
                        const readableName = itemKey.replace(/_/g, ' ').toUpperCase();

                        if (amount === 0) {
                            return (
                                <div key={itemKey} className={`${styles.shelfSlot} ${styles.emptySilhouette}`}>
                                    <div className={styles.silhouetteInner}>?</div>
                                    <span className={styles.tooltipText}>LOCKED: {readableName}</span>
                                </div>
                            );
                        }

                        return (
                            <div key={itemKey} className={`${styles.shelfSlot} ${styles.itemActive}`}>
                                <div className={styles.itemImageWrapper}>
                                    <img 
                                        src={`/assets/items/${itemKey}.png`} 
                                        alt={readableName} 
                                        onError={(e) => {
                                            // Safely hide the browser's default broken asset icon
                                            (e.target as HTMLImageElement).style.display = 'none';
                                        }}
                                    />
                                    {/* Placeholder styling text so your active data can be read easily */}
                                    <div className={styles.fallbackTextDisplay}>
                                        {itemKey.slice(0, 3).toUpperCase()}
                                    </div>
                                </div>
                                <span className={styles.badgeCount}>{amount.toLocaleString()}</span>
                                <span className={styles.tooltipText}>{readableName}</span>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};