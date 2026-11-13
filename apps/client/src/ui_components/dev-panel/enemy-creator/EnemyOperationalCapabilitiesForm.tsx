import moduleStyles from './EnemyCreatorPanel.module.css'

const styles = {
    EnemyCreatorPanelLabel: moduleStyles.EnemyCreatorPanelLabel,
    EnemyCreatorPanelHeading3: moduleStyles.EnemyCreatorPanelHeading3,
    EnemyCreatorPanelInput: moduleStyles.EnemyCreatorPanelInput,
    EnemyOperationalCapabilitiesRow:{
        display: 'flex', 
        flexDirection: 'column' as const,
        gap: '6px', color: 'var(--dev-text, inherit)', whiteSpace: 'nowrap', minWidth: '180px'
    },
    EnemyOperationalCapabilitiesSelect:{
        width: '100%',
        padding: '6px',
        backgroundColor: 'var(--input-bg, #111827)',
        color: 'var(--input-text, #ffffff)',
        border: '1px solid var(--input-border, #4b5563)',
        boxSizing: 'border-box' as const,
        height: '31px',
        borderRadius: '4px'
    },
    EnemyOperationalCapabilitiesGrid:{
        display: 'grid',
        gridTemplateColumns: 'repeat(4, max-content)',
        gap: '20px 24px',
        marginTop: '15px'
    }
}


interface EnemyOperationalCapabilitiesFormProps {
    values: {
        rarity: number;
        slotCount: number;
        aircraftCount: number;
        speed: string;
        range: string;
        totalFuel?: number;
        totalAmmo?: number;
        weight?: number;
    };
    schema: {
        speeds: string[];
        ranges: string[];
    };
    onChange: (name: string, value: any) => void;
}
export function EnemyOperationalCapabilitiesForm({ values, schema, onChange }: EnemyOperationalCapabilitiesFormProps) {
    return (
        <div style={styles.EnemyOperationalCapabilitiesGrid}>
            <div style={styles.EnemyOperationalCapabilitiesRow}>
                <span>Rarity Tier:</span>
                <select
                    value={values.rarity}
                    onChange={(e) => onChange('rarity', Number(e.target.value))}
                    style={styles.EnemyOperationalCapabilitiesSelect}
                >
                    {[1, 2, 3, 4, 5, 6].map(v => <option key={v} value={v}>★ {v}</option>)}
                </select>
            </div>
            <div style={styles.EnemyOperationalCapabilitiesRow}>
                <span>Hardpoint Count:</span>
                <select
                    value={values.slotCount}
                    onChange={(e) => onChange('slotCount', Number(e.target.value))}
                    style={styles.EnemyOperationalCapabilitiesSelect}
                >
                    {[1, 2, 3, 4, 5, 6].map(v => <option key={v} value={v}>{v} Fitting Slots</option>)}
                </select>
            </div>

            <div style={styles.EnemyOperationalCapabilitiesRow}>
                <span>Aircraft Count:</span>
                <input
                    type="number"
                    value={values.aircraftCount}
                    onChange={(e) => onChange('aircraftCount', Number(e.target.value))}
                    style={styles.EnemyOperationalCapabilitiesSelect}
                    />
            </div>

            <div style={styles.EnemyOperationalCapabilitiesRow}>
                <span>Speed Profile:</span>
                <select
                    value={values.speed}
                    onChange={(e) => onChange('speed', e.target.value)}
                    style={styles.EnemyOperationalCapabilitiesSelect}
                    >
                    {schema.speeds.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
            </div>

            <div style={styles.EnemyOperationalCapabilitiesRow}>
                <span>Fire Range Profile:</span>
                <select
                    value={values.range}
                    onChange={(e) => onChange('range', e.target.value)}
                    style={styles.EnemyOperationalCapabilitiesSelect}
                    >
                    {schema.ranges.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
            </div>
        </div>
    );
}
