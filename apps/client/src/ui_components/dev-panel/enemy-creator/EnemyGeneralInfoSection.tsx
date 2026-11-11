import type { UnifiedJsonEnemyClass } from "@deephorizon/shared/index";
import type { SchemaConfig } from "../types";

interface EnemyGeneralInfoSectionProps {
    formData: UnifiedJsonEnemyClass;
    schema: SchemaConfig;
    dispatch: React.Dispatch<any>;
}

export function EnemyGeneralInfoSection({ formData, schema, dispatch }: EnemyGeneralInfoSectionProps) {
    return (
        <div>
            <h3 style={{
                fontSize: '1.125rem',
                fontWeight: 'bold',
                color: 'var(--dev-text-heading, #d1d5db)',
                borderBottom: '1px solid var(--dev-border, #374151)',
                paddingBottom: '0.25rem',
                marginBottom: '1rem'
            }}>
                General Info
            </h3>
            <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, 1fr)',
                gap: '1rem'
            }}>
                <div>
                    <label style={{
                        display: 'block',
                        fontSize: '0.75rem',
                        color: 'var(--dev-text-muted, #9ca3af)',
                        marginBottom: '0.25rem'
                    }}>
                        Ship Class Name<span style={{ color: 'var(--boss-tag-text, #ef4444)' }}>*</span>
                    </label>
                    <input
                        type="text"
                        value={formData.shipClass}
                        onChange={(e) => dispatch({ type: 'UPDATE_FIELD', field: 'shipClass', value: e.target.value })}
                        style={{
                            width: '100%',
                            padding: '0.5rem',
                            backgroundColor: 'var(--input-bg, #111827)',
                            border: '1px solid var(--input-border, #4b5563)',
                            borderRadius: '0.25rem',
                            fontSize: '0.875rem',
                            color: 'var(--input-text, #fff)',
                            boxSizing: 'border-box'
                        }}
                        required
                        placeholder="Abyssal XXX"
                    />
                </div>
                <div>
                    <label style={{
                        display: 'block',
                        fontSize: '0.75rem',
                        color: 'var(--dev-text-muted, #9ca3af)',
                        marginBottom: '0.25rem'
                    }}>
                        Ship Type<span style={{ color: 'var(--boss-tag-text, #ef4444)' }}>*</span>
                    </label>
                    <select
                        value={formData.shipType}
                        onChange={(e) => dispatch({ type: 'UPDATE_FIELD', field: 'shipType', value: e.target.value })}
                        style={{
                            width: '100%',
                            padding: '0.5rem',
                            backgroundColor: 'var(--input-bg, #111827)',
                            border: '1px solid var(--input-border, #4b5563)',
                            borderRadius: '0.25rem',
                            fontSize: '0.875rem',
                            color: 'var(--input-text, #fff)',
                            boxSizing: 'border-box'
                        }}
                        required
                    >
                        <option value="">Select Type...</option>
                        {schema.shipTypes.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                </div>
                <div>
                    <label style={{
                        display: 'block',
                        fontSize: '0.75rem',
                        color: 'var(--dev-text-muted, #9ca3af)',
                        marginBottom: '0.25rem'
                    }}>
                        Nationality
                    </label>
                    <input
                        type="text"
                        value="Abyssal"
                        readOnly
                        style={{
                            width: '100%',
                            padding: '0.5rem',
                            backgroundColor: 'var(--input-bg, #111827)',
                            border: '1px solid var(--input-border, #4b5563)',
                            borderRadius: '0.25rem',
                            fontSize: '0.875rem',
                            color: 'var(--dev-text-muted, #9ca3af)',
                            boxSizing: 'border-box',
                            cursor: 'not-allowed'
                        }}
                    />
                </div>
                <div>
                    <label style={{
                        display: 'block',
                        fontSize: '0.75rem',
                        color: 'var(--dev-text-muted, #9ca3af)',
                        marginBottom: '0.25rem'
                    }}>
                        Base EXP Worth
                    </label>
                    <input
                        type="number"
                        value={formData.baseExpWorth}
                        onChange={(e) => dispatch({ type: 'UPDATE_FIELD', field: 'baseExpWorth', value: parseInt(e.target.value) || 0 })}
                        style={{
                            width: '100%',
                            padding: '0.5rem',
                            backgroundColor: 'var(--input-bg, #111827)',
                            border: '1px solid var(--input-border, #4b5563)',
                            borderRadius: '0.25rem',
                            fontSize: '0.875rem',
                            color: 'var(--input-text, #fff)',
                            boxSizing: 'border-box'
                        }}
                    />
                </div>
            </div>
        </div>
    );
}

