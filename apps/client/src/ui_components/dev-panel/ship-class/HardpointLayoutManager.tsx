import {type JsonSlotAssignment} from "../types"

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
    return (
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'stretch' }}>
            {title && title.trim() !== "" && (
                <h4 style={{ margin: '25px 0 10px 0', color: '#9f7aea', borderBottom: '1px solid #2d3748', paddingBottom: '5px' }}>
                    {title}
                </h4>)}
            <div style={{ background: '#161622', padding: '15px', borderRadius: '6px', border: '1px solid #2d3748', flexGrow: '1', marginBottom:'10px'}}>
                {[...Array(slotCount)].map((_, idx) => {
                    const current = equipmentSlots.find(s => s.slotIndex === idx);
                    return (
                        <div key={idx} style={{ marginBottom: '10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <span style={{ fontSize: '13px', whiteSpace:'nowrap',marginRight:'10px'}}>Hardpoint Fitting {idx + 1}:</span>
                            <select
                                value={current?.equipmentCode || ''}
                                onChange={(e) => onSlotChange(idx, e.target.value)}
                                style={{ width: 'auto', padding: '5px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568' }}
                            >
                                <option value="">-- Unassigned Empty Slot --</option>
                                
                                {equipmentTemplates
                                    // 👇 Filter options so only templates with a matching type are shown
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
        </div>
    );
}