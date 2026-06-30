import React from 'react';

interface JsonSlotAssignment {
    slotIndex: number;
    equipmentCode: string;
}

interface HardpointLayoutManagerProps {
    slotCount: number;
    equipmentSlots: JsonSlotAssignment[];
    equipmentTemplates: string[];
    onSlotChange: (slotIndex: number, equipmentCode: string) => void;
    title?: string;
}

export function HardpointLayoutManager({
    slotCount,
    equipmentSlots,
    equipmentTemplates,
    onSlotChange,
    title = "Hardpoint Layout Assignments"
}: HardpointLayoutManagerProps) {
    return (
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'stretch' }}>
            {title && title.trim() !== "" && (
                <h4 style={{ margin: '25px 0 10px 0', color: '#9f7aea', borderBottom: '1px solid #2d3748', paddingBottom: '5px' }}>
                    {title}
                </h4>)}
            <div style={{ background: '#161622', padding: '15px', borderRadius: '6px', border: '1px solid #2d3748', flexGrow: '1' }}>
                {[...Array(slotCount)].map((_, idx) => {
                    const current = equipmentSlots.find(s => s.slotIndex === idx);
                    return (
                        <div key={idx} style={{ marginBottom: '10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <span style={{ fontSize: '13px' }}>Hardpoint Fitting {idx + 1}:</span>
                            <select
                                value={current?.equipmentCode || ''}
                                onChange={(e) => onSlotChange(idx, e.target.value)}
                                style={{ width: '65%', padding: '5px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568' }}
                            >
                                <option value="">-- Unassigned Empty Slot --</option>
                                {equipmentTemplates.map(code => (
                                    <option key={code} value={code}>{code}</option>
                                ))}
                            </select>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}