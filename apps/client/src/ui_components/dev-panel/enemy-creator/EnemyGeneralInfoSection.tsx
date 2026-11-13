import type { SchemaConfig, UnifiedJsonEnemyClass } from "@deephorizon/shared/index";
import moduleStyles from './EnemyCreatorPanel.module.css'
import type { CSSProperties } from "react";

interface EnemyGeneralInfoSectionProps {
    formData: UnifiedJsonEnemyClass;
    schema: SchemaConfig;
    dispatch: React.Dispatch<any>;
}

const styles = {
    EnemyCreatorPanelLabel: moduleStyles.EnemyCreatorPanelLabel,
    EnemyCreatorPanelHeading3: moduleStyles.EnemyCreatorPanelHeading3,
    EnemyCreatorPanelInput: moduleStyles.EnemyCreatorPanelInput,
    EnemyGeneralInfoSectionGrid:{
        display: 'grid',
        gridTemplateColumns: 'repeat(2, 1fr)',
        gap: '1rem'
    },
}


export function EnemyGeneralInfoSection({ formData, schema, dispatch }: EnemyGeneralInfoSectionProps) {
    return (
        <div>
            <h3 className={styles.EnemyCreatorPanelHeading3}>
                General Info
            </h3>
            <div style={styles.EnemyGeneralInfoSectionGrid}>
                <div>
                    <label className={styles.EnemyCreatorPanelLabel}>
                        Ship Class Name<span style={{ color: 'var(--boss-tag-text, #ef4444)' }}>*</span>
                    </label>
                    <input
                        type="text"
                        value={formData.shipClass}
                        onChange={(e) => dispatch({ type: 'UPDATE_FIELD', field: 'shipClass', value: e.target.value })}
                        className={styles.EnemyCreatorPanelInput}
                        style={{
                            fontSize: '0.875rem',
                        }}
                        required
                        placeholder="Abyssal XXX"
                    />
                </div>
                <div>
                    <label className={styles.EnemyCreatorPanelLabel}>
                        Ship Type<span style={{ color: 'var(--boss-tag-text, #ef4444)' }}>*</span>
                    </label>
                    <select
                        value={formData.shipType}
                        onChange={(e) => dispatch({ type: 'UPDATE_FIELD', field: 'shipType', value: e.target.value })}
                        className={styles.EnemyCreatorPanelInput}
                        style={{
                            fontSize: '0.875rem',
                        }}
                        required
                    >
                        <option value="">Select Type...</option>
                        {schema.shipTypes.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                </div>
                <div>
                    <label className={styles.EnemyCreatorPanelLabel}>
                        Nationality
                    </label>
                    <input
                        type="text"
                        value="Abyssal"
                        readOnly
                        className={styles.EnemyCreatorPanelInput}
                        style={{
                            fontSize: '0.875rem',
                            cursor: 'not-allowed'
                        }}
                    />
                </div>
                <div>
                    <label className={styles.EnemyCreatorPanelLabel}>
                        Base EXP Worth
                    </label>
                    <input
                        type="number"
                        value={formData.baseExpWorth}
                        onChange={(e) => dispatch({ type: 'UPDATE_FIELD', field: 'baseExpWorth', value: parseInt(e.target.value) || 0 })}
                        className={styles.EnemyCreatorPanelInput}
                        style={{
                            fontSize: '0.875rem'
                        }}
                    />
                </div>
            </div>
        </div>
    );
}

