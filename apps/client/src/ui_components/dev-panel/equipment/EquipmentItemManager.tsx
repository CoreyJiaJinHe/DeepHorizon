import React, { useState } from 'react';
import { EquipmentItemCard } from './EquipmentItemCard'

import {type EquipmentData,} from './types'

interface EquipmentItemManagerProps {
    equipmentData: EquipmentData[];
    equipmentFamily: any;
    schema: any;
    setEquipmentData: (updater: (prevItems: EquipmentData[]) => EquipmentData[]) => void;
    handleRemoveEquipment: (vIdx: number) => void;
}

export function EquipmentItemManager({ equipmentData, equipmentFamily, schema, setEquipmentData, handleRemoveEquipment }: EquipmentItemManagerProps) {
    const handleUpdateCard = (index: number, updatedFields: Partial<EquipmentData>) => {
        setEquipmentData((prev) => prev.map((item, i) => i === index ? { ...item, ...updatedFields } : item));
    };

    const handleAddDefaultEquipment = () => {
        setEquipmentData((prev) => [...prev, {
            code: '',
            name: '',
            description: '',
            rarity: 1,
            isCraftable: true,
            stats: {},
            recipe: { fuel: 0, ammo: 0, steel: 0, bauxite: 0 },
            upgrades: [] // Properly maps to explicit array initialization without dropping type signatures
        }]);
    };

    // console.log("Schema")
    // console.log(schema)

    return (
        <div style={{ background: '#161622', padding: '20px', borderRadius: '6px', border: '1px solid #2d3748' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '15px', alignItems: 'center' }}>
                <h5 style={{ margin: 0, color: '#fc8181', fontSize: '14px' }}>Active Family Tree Variants</h5>
                <button type="button" onClick={handleAddDefaultEquipment} style={{ background: '#3182ce', color: '#fff', border: 'none', padding: '6px 16px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>
                    + Add Variant Item
                </button>
            </div>
            
            {equipmentData.map((v, vIdx) => (
                <EquipmentItemCard
                    key={`equipment-item-${vIdx}`}
                    equipment={v}
                    equipmentFamily ={equipmentFamily}
                    schema={schema}
                    vIdx={vIdx}
                    onUpdateEquipment={(fields: Partial<EquipmentData>) => handleUpdateCard(vIdx, fields)}
                    onRemoveEquipment={() => handleRemoveEquipment(vIdx)}
                />
            ))}
        </div>
    );
}