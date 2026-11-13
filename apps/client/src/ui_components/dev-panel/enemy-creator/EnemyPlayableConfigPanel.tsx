import { EnemyStatMatrix } from "./EnemyStatMatrix";
import moduleStyles from './EnemyCreatorPanel.module.css'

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
            {/* Must be a label or the span is not clickable. */}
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
                    <h3 className={styles.EnemyCreatorPanelHeading3}>
                            {title}
                    </h3>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem'}}>
                        <div>
                            <label className={styles.EnemyCreatorPanelLabel}>Total Fuel</label>
                            <input
                                type="number"
                                value={fuel ?? 0}
                                onChange={(e) => onFieldChange('totalFuel', parseInt(e.target.value) || 0)}
                                className={styles.EnemyCreatorPanelInput}
                            />
                        </div>
                        <div>
                            <label className={styles.EnemyCreatorPanelLabel}>Total Ammo</label>
                            <input
                                type="number"
                                value={ammo ?? 0}
                                onChange={(e) => onFieldChange('totalAmmo', parseInt(e.target.value) || 0)}
                                className={styles.EnemyCreatorPanelInput}
                            />
                        </div>
                        <div>
                            <label className={styles.EnemyCreatorPanelLabel}>Weight</label>
                            <input
                                type="number"
                                value={weight ?? 0}
                                onChange={(e) => onFieldChange('weight', parseInt(e.target.value) || 0)}
                                className={styles.EnemyCreatorPanelInput}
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