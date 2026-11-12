import {type JsonSlotAssignment} from "@deephorizon/shared"
import styles from './HardpointLayoutManager.module.css';

import { useState } from "react";
import { EquipmentTemplateBrowser } from "../../shared_components/EquipmentTemplateBrowser";

interface HardpointLayoutManagerProps {
    slotCount: number;
    equipmentSlots: JsonSlotAssignment[];
    equipmentTemplates: { code: string; type: string }[];
    allowedEquipmentTypes: string[];
    onSlotChange: (slotIndex: number, equipmentCode: string) => void;
    title?: string;
}

export function HardpointLayoutManager({
    slotCount,
    equipmentSlots,
    equipmentTemplates,
    allowedEquipmentTypes,
    onSlotChange,
    title = "Hardpoint Layout Assignments"
}: HardpointLayoutManagerProps) {
    const [equipmentBrowserOpen, setEquipmentBrowserOpen] = useState(false);
    const [activeSlotIndex, setActiveSlotIndex] = useState<number | null>(null);
    
    return (
        <div className={styles.hardpointLayoutManagerRoot}>
            {title && title.trim() !== "" && (
                <h4 className={styles.hardpointLayoutManagerTitle}>
                    {title}
                </h4>
            )}
            <div className={styles.hardpointLayoutManagerContainer}>
                {[...Array(slotCount)].map((_, idx) => {
                    const current = equipmentSlots.find(s => s.slotIndex === idx);
                    return (
                        <div key={idx} className={styles.hardpointLayoutManagerRow}>
                            <span className={styles.hardpointLayoutManagerLabel}>Hardpoint Fitting {idx + 1}:</span>
                            <select
                                value={current?.equipmentCode || ''}
                                onChange={(e) => {
                                    if (e.target.value === '__SEARCH__') {
                                        setActiveSlotIndex(idx);
                                        setEquipmentBrowserOpen(true);
                                    } else {
                                        onSlotChange(idx, e.target.value);
                                    }
                                }}
                                className={styles.hardpointLayoutManagerSelect}
                            >
                                <option value="">-- Unassigned Empty Slot --</option>
                                <option value="__SEARCH__">🔍 Open Template Browser...</option>
                                
                                {equipmentTemplates
                                    // Filter options so only templates with a matching type are shown
                                    .filter(template => allowedEquipmentTypes.includes(template.type))
                                    .map(template => (
                                        <option key={template.code} value={template.code}>
                                            {template.code} ({template.type})
                                        </option>
                                    ))
                                }
                            </select>
                        </div>
                    );
                })}
            </div>

            <EquipmentTemplateBrowser
                isOpen={equipmentBrowserOpen}
                schema={equipmentTemplates}
                onClose={() => {
                    setEquipmentBrowserOpen(false);
                    setActiveSlotIndex(null);
                }}
                onSelect={(code) => {
                    if (activeSlotIndex !== null) {
                        onSlotChange(activeSlotIndex, code);
                    }
                    setEquipmentBrowserOpen(false);
                    setActiveSlotIndex(null);
                }}
            />
        </div>
    );
}