import type { UnifiedJsonEnemyClass } from "@deephorizon/shared/index";
import type { SchemaConfig } from "../types";

interface EnemyHardpointFittingsSectionProps {
    formData: UnifiedJsonEnemyClass;
    schema: SchemaConfig;
    dispatch: React.Dispatch<any>;
    setActiveSlotIndex: (idx: number | null) => void;
    setEquipmentBrowserOpen: (isOpen: boolean) => void;
    allowedEquipmentTypes?: string[];
}

export function EnemyHardpointFittingsSection({
    formData,
    schema,
    dispatch,
    setActiveSlotIndex,
    setEquipmentBrowserOpen,
    allowedEquipmentTypes
}: EnemyHardpointFittingsSectionProps) {
    return (
        <div style={{ marginTop: '2rem', padding: '1rem', backgroundColor: 'var(--input-bg, #111827)', border: '1px solid var(--dev-border, #374151)', borderRadius: '0.25rem' }}>
            <h3 style={{ fontSize: '1.125rem', fontWeight: 'bold', color: 'var(--dev-text-heading, #d1d5db)', borderBottom: '1px solid var(--dev-border, #374151)', paddingBottom: '0.5rem', marginBottom: '1rem' }}>
                Hardpoint Layout ({formData.slotCount} Slots)
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {[...Array(formData.slotCount || 0)].map((_, idx) => {
                    const current = formData.defaultEquipmentSlots.find(s => s.slotIndex === idx);
                    return (
                        <div key={idx} style={{ display: 'grid', gridTemplateColumns: '120px 1fr', alignItems: 'center', gap: '1rem' }}>
                            <span style={{ fontSize: '0.875rem', color: 'var(--dev-text-muted, #9ca3af)', fontWeight: 'bold' }}>Slot {idx + 1}:</span>
                            <select
                                value={current?.equipmentCode || ''}
                                onChange={(e) => {
                                    if (e.target.value === '__SEARCH__') {
                                        setActiveSlotIndex(idx);
                                        setEquipmentBrowserOpen(true);
                                    } else {
                                        dispatch({ type: 'UPDATE_SLOT', slotIndex: idx, equipmentCode: e.target.value });
                                    }
                                }}
                                style={{ padding: '0.5rem', backgroundColor: 'var(--dev-panel-bg, #1f2937)', border: '1px solid var(--input-border, #4b5563)', borderRadius: '0.25rem', color: 'var(--input-text, #fff)', width: '100%' }}
                            >
                                <option value="">-- Unassigned Empty Slot --</option>
                                <option value="__SEARCH__">🔍 Open Template Browser...</option>
                                {/* Standard Inline Options */}
                                {/* Filtered and sorted equipment templates */}
                                {(schema.equipmentTemplates || [])
                                    .filter(template => {
                                        // Must include _aby_
                                        if (!template.code.includes('_aby_')) return false;

                                        // Apply allowedEquipmentTypes filter only if the array exists/is provided
                                        if (allowedEquipmentTypes && Array.isArray(allowedEquipmentTypes)) {
                                            return allowedEquipmentTypes.includes(template.type);
                                        }

                                        return true;
                                    })
                                    .sort((a, b) => a.code.localeCompare(b.code))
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