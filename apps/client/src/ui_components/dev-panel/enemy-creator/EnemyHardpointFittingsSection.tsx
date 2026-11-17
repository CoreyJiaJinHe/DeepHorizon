import type { SchemaConfig, UnifiedJsonEnemyClass } from "@deephorizon/shared/index";
import moduleStyles from './EnemyCreatorPanel.module.css'
import { useMemo, useState } from "react";

const styles = {
    EnemyCreatorPanelLabel: moduleStyles.EnemyCreatorPanelLabel,
    EnemyCreatorPanelHeading3: moduleStyles.EnemyCreatorPanelHeading3,
    borderless: moduleStyles.borderless,
    EnemyCreatorPanelInput: moduleStyles.EnemyCreatorPanelInput,
    EnemyHardpointFittingsSectionRoot: {
        marginTop: '2rem',
        padding: '1rem',
        backgroundColor: 'var(--input-bg, #111827)',
        border: '1px solid var(--dev-border, #374151)',
        borderRadius: '0.25rem'
    },
    EnemyHardpointFittingsSectionSelect: {
        padding: '0.5rem',
        backgroundColor: 'var(--dev-panel-bg, #1f2937)',
        border: '1px solid var(--input-border, #4b5563)',
        borderRadius: '0.25rem',
        color: 'var(--input-text, #fff)',
        width: '100%'
    }
}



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
    const [isMinimized, setIsMinimized] = useState<boolean>(false);

    const slotStats = useMemo(() => {
        const slots = Array.isArray(formData.defaultEquipmentSlots) ? formData.defaultEquipmentSlots : [];
        const totalSlots = formData.slotCount || slots.length;

        // Count slots that have a valid, non-empty equipment assignment
        const occupied = slots.filter(s => s && s.equipmentCode && s.equipmentCode.trim() !== '').length;

        // Unoccupied slots derived from total slotCount minus occupied slots
        const unoccupied = Math.max(0, totalSlots - occupied);

        return { occupied, unoccupied, total: totalSlots };
    }, [formData.defaultEquipmentSlots, formData.slotCount]);

    const handleAddSlot = () => {
        // Increase slot count and maintain existing assignments
        dispatch({ type: 'UPDATE_FIELD', field: 'slotCount', value: (formData.slotCount || 0) + 1 });
    };
    const handleRemoveSlot = (removeIdx: number) => {
        const slots = Array.isArray(formData.defaultEquipmentSlots) ? formData.defaultEquipmentSlots : [];

        // Filter out the deleted slot and reindex the remaining ones sequentially
        const updatedSlots = slots
            .filter(s => s.slotIndex !== removeIdx)
            .map(s => ({
                ...s,
                slotIndex: s.slotIndex > removeIdx ? s.slotIndex - 1 : s.slotIndex
            }));

        // Update both the slots array and decrement the total slotCount
        dispatch({ type: 'UPDATE_FIELD', field: 'defaultEquipmentSlots', value: updatedSlots });
        dispatch({ type: 'UPDATE_FIELD', field: 'slotCount', value: Math.max(0, (formData.slotCount || 1) - 1) });
    };

    return (
        <div style={styles.EnemyHardpointFittingsSectionRoot}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center', marginBottom: '0.75rem' , borderBottom: '1px solid var(--dev-border, #374151)'}}>
                {/* Left spacer to balance out the right button width */}
                <div />

                {/* Centered Heading */}
                <h3 className={`${styles.EnemyCreatorPanelHeading3} ${styles.borderless}`} onClick={() => setIsMinimized(!isMinimized)} style={{ cursor: 'pointer', margin: 0, justifySelf: 'center', textAlign: 'center' }}>
                    <span style={{ fontSize: '0.75rem' }}>{isMinimized ? '▶ ' : '▼ '}</span> 
                    Hardpoint Layout {isMinimized? `${slotStats.occupied} Occupied /${slotStats.total} Total Slots`: `(${slotStats.total} Slots)`}
                </h3>

                {/* Far Right Button */}
                <button
                    type="button"
                    onClick={handleAddSlot}
                    style={{ justifySelf: 'end', background: 'var(--btn-primary-bg, #2563eb)', color: '#ffffff', border: 'none', padding: '4px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold', cursor: 'pointer' }}
                >
                    + Add Slot
                </button>
            </div>

            {!isMinimized && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    {[...Array(formData.slotCount || 0)].map((_, idx) => {
                        const current = formData.defaultEquipmentSlots?.find(s => s.slotIndex === idx);
                        return (
                            <div key={idx} style={{ display: 'grid', gridTemplateColumns: '90px 1fr 70px', alignItems: 'center', gap: '0.75rem' }}>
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
                                    style={styles.EnemyHardpointFittingsSectionSelect}
                                >
                                    <option value="">-- Unassigned Empty Slot --</option>
                                    <option value="__SEARCH__">🔍 Open Template Browser...</option>
                                    {(schema.equipmentTemplates || [])
                                        .filter(template => {
                                            if (!template.code.includes('_aby_')) return false;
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
                                <button
                                    type="button"
                                    onClick={() => handleRemoveSlot(idx)}
                                    style={{ background: 'var(--stat-down-bg, #dc2626)', color: '#ffffff', border: 'none', padding: '6px 8px', fontSize: '11px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}
                                    title={`Remove Slot ${idx + 1}`}
                                >
                                    Remove
                                </button>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}