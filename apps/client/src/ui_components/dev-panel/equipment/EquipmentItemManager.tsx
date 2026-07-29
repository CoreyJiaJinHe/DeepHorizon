import React from 'react';
import { EquipmentItemCard } from './EquipmentItemCard'
import {type EquipmentData, type EquipmentFamilyData} from '@deephorizon/shared';
import {  type SchemaConfig } from '../types';
import styles from './EquipmentItemManager.module.css';

interface EquipmentItemManagerProps {
    equipmentData: EquipmentData[];
    equipmentFamily: EquipmentFamilyData;
    schema: SchemaConfig;
    setEquipmentData: (updater: (prevItems: EquipmentData[]) => EquipmentData[]) => void;
    handleRemoveEquipment: (vIdx: number) => void;
}

export function EquipmentItemManager({ equipmentData, equipmentFamily, schema, setEquipmentData, handleRemoveEquipment }: EquipmentItemManagerProps) {
    // Updates a single item's field mapping safely 
    const handleUpdateCard = (index: number, updatedFields: Partial<EquipmentData>) => {
        setEquipmentData((prev) => prev.map((item, i) => (i === index ? { ...item, ...updatedFields } : item)));
    };

    // Implements structural default seed mapping matching the new V2 definitions 
    const handleAddDefaultEquipment = () => {
        setEquipmentData((prev) => [
            ...prev,
            {
                code: '',
                name: '',
                description: '',
                type: equipmentFamily.type || '', // Inherits family type by default if available
                rarity: 1,
                isCraftable: true,
                isAbyssalGear: false,
                maxUpgradeLevel: 10,
                statMultiplierPerLevel: 0,
                baseStats: {},               // ✅ New: EquipmentStatsMap
                statMilestones: [],          // ✅ New: StatMilestone[]
                upgradeTiers: [],            // ✅ New: UpgradeTierRequirement[]
                recipeCosts: {},             // ✅ New: ResourceCostRequirement[]
                fodderCosts: [],             // ✅ New: FodderCostRequirement[]
            },
        ]);
    };

    return (
        <div className={styles.equipmentItemManagerRoot}>
            <div className={styles.equipmentItemManagerHeader}>
                <h5 className={styles.equipmentItemManagerTitle}>
                    Active Family Tree Variants
                </h5>
                <button
                    type="button"
                    onClick={handleAddDefaultEquipment}
                    className={styles.equipmentItemManagerAddBtn}
                >
                    + Add Variant Item
                </button>
            </div>

            {/* Loop rendering children mapping inputs */}
            <div className={styles.equipmentItemManagerGrid}>
                {equipmentData.map((v, vIdx) => (
                    <EquipmentItemCard
                        key={`equipment-item-${vIdx}`} // Uses code fallback to prevent re-render glitches
                        equipment={v}
                        equipmentFamily={equipmentFamily} // Safely propagates ranges, speeds, overrides down
                        schema={schema}
                        vIdx={vIdx}
                        onUpdateEquipment={(fields: Partial<EquipmentData>) =>
                            handleUpdateCard(vIdx, fields)
                        }
                        onRemoveEquipment={() => handleRemoveEquipment(vIdx)}
                    />
                ))}
            </div>
        </div>
    );
};