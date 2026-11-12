import { EnemyStatMatrix } from "./EnemyStatMatrix";
import styles from './EnemyCreatorPanel.module.css'

interface PlayableConfigPanelProps {
    title?: string;
    playableStats?: Record<string, number>;
    baselineStats: Record<string, number>;
    fuel?: number;
    ammo?: number;
    weight?: number;
    onToggle: (checked: boolean) => void;
    onStatChange: (name: string, value: number) => void;
    onBatchStatChange: (updates: Record<string, number>) => void; // Mandatory
    onFieldChange: (field: 'totalFuel' | 'totalAmmo' | 'weight', value: number) => void;
}

export function PlayableConfigPanel({
    title = "Captured / Playable Variant Configuration",
    playableStats,
    baselineStats,
    fuel,
    ammo,
    weight,
    onToggle,
    onStatChange,
    onBatchStatChange,
    onFieldChange,
}: PlayableConfigPanelProps) {
    const isPlayable = Boolean(playableStats);

    return (
        <div style={{ marginTop: '1.5rem' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', marginBottom: '1rem' }} title="This will generate playableStats array on the base class to be inherited by Variants">
                <input
                    type="checkbox"
                    checked={isPlayable}
                    onChange={(e) => onToggle(e.target.checked)}
                    style={{ width: '1.25rem', height: '1.25rem', accentColor: 'var(--playable-panel-title-text, #ef4444)' }}
                />
                <span style={{ fontWeight: 'bold', color: 'var(--playable-panel-title-text, #fca5a5)' }} >
                    Is Playable?
                </span>
            </label>

            {isPlayable && playableStats && (
                <div style={{ padding: '1rem', backgroundColor: 'var(--playable-panel-bg, #111827)', border: '1px solid var(--playable-panel-border, #374151)', borderRadius: '0.25rem' }}>
                    <h3 style={{ fontSize: '1.125rem', fontWeight: 'bold', color: 'var(-dev-text-muted, #fca5a5)', marginTop: 0, marginBottom: '1rem' }}>
                        {title}
                    </h3>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', marginBottom: '1rem' }}>
                        <div>
                            <label className={styles.EnemyCreatorPanelLabel}>Total Fuel</label>
                            <input
                                type="number"
                                value={fuel ?? 0}
                                onChange={(e) => onFieldChange('totalFuel', parseInt(e.target.value) || 0)}
                                style={{ width: '100%', padding: '0.5rem', backgroundColor: 'var(--input-bg, #1f2937)', border: '1px solid var(--input-border, #4b5563)', borderRadius: '0.25rem', color: 'var(--input-text, #ffffff)', boxSizing: 'border-box' }}
                            />
                        </div>
                        <div>
                            <label className={styles.EnemyCreatorPanelLabel}>Total Ammo</label>
                            <input
                                type="number"
                                value={ammo ?? 0}
                                onChange={(e) => onFieldChange('totalAmmo', parseInt(e.target.value) || 0)}
                                style={{ width: '100%', padding: '0.5rem', backgroundColor: 'var(--input-bg, #1f2937)', border: '1px solid var(--input-border, #4b5563)', borderRadius: '0.25rem', color: 'var(--input-text, #ffffff)', boxSizing: 'border-box' }}
                            />
                        </div>
                        <div>
                            <label className={styles.EnemyCreatorPanelLabel}>Weight</label>
                            <input
                                type="number"
                                value={weight ?? 0}
                                onChange={(e) => onFieldChange('weight', parseInt(e.target.value) || 0)}
                                style={{ width: '100%', padding: '0.5rem', backgroundColor: 'var(--input-bg, #1f2937)', border: '1px solid var(--input-border, #4b5563)', borderRadius: '0.25rem', color: 'var(--input-text, #ffffff)', boxSizing: 'border-box' }}
                            />
                        </div>
                    </div>

                    <EnemyStatMatrix
                        title="Playable Stats (vs Baseline)"
                        stats={playableStats}
                        showCapStats={true}
                        allowHpCapEdit={true}
                        baselineStats={baselineStats}
                        onChange={onStatChange}
                        onBatchChange={onBatchStatChange}
                    />
                </div>
            )}
        </div>
    );
}