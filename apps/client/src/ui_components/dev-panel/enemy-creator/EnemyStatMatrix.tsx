import { SHIP_STAT_MATRIX } from "@deephorizon/shared";
import { useState } from "react";
import { IncrementalInput } from "../../shared_components/IncrementalInput";
import moduleStyles from './EnemyCreatorPanel.module.css'

const styles = {
    EnemyCreatorPanelLabel: moduleStyles.EnemyCreatorPanelLabel,
    EnemyCreatorPanelHeading2: moduleStyles.EnemyCreatorPanelHeading2,
    EnemyCreatorPanelHeading3: moduleStyles.EnemyCreatorPanelHeading3,
    EnemyCreatorPanelInput: moduleStyles.EnemyCreatorPanelInput,
    EnemyStatMatrixRoot: {
        width: '100%',
        minWidth: '700px',
        color: 'var(--dev-text, #f3f4f6)'
    },
    EnemyStatMatrixHeader: {
        margin: '25px 0 10px 0',
        color: 'var(--dev-card-title, #3182ce)',
        borderBottom: '1px solid var(--dev-border, #4b5563)',
        paddingBottom: '0.25rem'
    },
    EnemyStatMatrixToolbar: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '10px',
        gap: '15px',
        backgroundColor: 'var(--dev-panel-bg, #1f2937)',
        borderRadius: '4px',
        border: '1px solid var(--dev-border, #374151)'
    },
    EnemyStatMatrixRow: {
        display: 'flex',
        flexDirection: 'row' as const,
        alignItems: 'center',
        gap: '10%'
    },
    EnemyStatMatrixLabel: {
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        color: 'var(--dev-text, #f3f4f6)',
        whiteSpace: 'nowrap' as const
    },
    EnemyStatMatrixButtonContainer: {
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        position: 'relative' as const
    },
    EnemyStatMatrixGrid: {
        width: '100%',
        marginTop: '10px'
    },
    EnemyStatMatrixCardGrid: {
        display: 'grid',
        gap: '10px'
    },
    EnemyStatMatrixCard: {
        background: 'var(--dev-panel-bg, #1f2937)',
        border: '1px solid var(--dev-border, #4b5563)',
        padding: '10px',
        borderRadius: '4px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between'
    },
    EnemyStatMatrixCardLabel: {
        fontSize: '14px',
        color: 'var(--dev-text, #f3f4f6)'
    },
    EnemyStatMatrixIncrementalWrapper: {
        overflowX: 'hidden' as const,
        whiteSpace: 'nowrap' as const
    },
    EnemyStatMatrixCapDivider: {
        padding: '0 4px',
        color: 'var(--dev-text-muted, #9ca3af)',
        fontSize: '12px'
    },
    EnemyStatMatrixButton: {
        background: 'var(--btn-secondary-bg, #374151)',
        color: 'var(--btn-secondary-text, #ffffff)',
        border: '1px solid var(--dev-border, #4b5563)',
        padding: '4px 8px',
        fontSize: '11px',
        borderRadius: '3px',
        cursor: 'pointer',
        fontWeight: 'bold',
        whiteSpace: 'nowrap' as const
    },
    EnemyStatMatrixCustomTray: {
        position: 'absolute' as const,
        top: '110%',
        right: 0,
        background: 'var(--dev-panel-bg, #1f2937)',
        border: '1px solid var(--dev-border, #4b5563)',
        padding: '8px',
        borderRadius: '4px',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        zIndex: 10,
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.25)'
    },
    EnemyStatMatrixCustomInput: {
        width: '35px',
        background: 'var(--input-bg, #111827)',
        color: 'var(--input-text, #f3f4f6)',
        border: '1px solid var(--input-border, #4b5563)',
        fontSize: '11px',
        padding: '2px',
        textAlign: 'center' as const
    },
    EnemyStatMatrixApplyButton: {
        background: 'var(--btn-success-bg, #38a169)',
        color: 'var(--btn-success-text, #fff)',
        padding: '2px 6px',
        border: 'none',
        borderRadius: '3px',
        cursor: 'pointer',
        fontSize: '11px',
        fontWeight: 'bold'
    },
    EnemyStatMatrixTrayLabel: {
        fontSize: '11px',
        color: 'var(--dev-text, #f3f4f6)'
    },
    EnemyStatMatrixBatchLabel: {
        fontSize: '11px',
        color: 'var(--dev-text-muted, #9ca3af)',
        whiteSpace: 'nowrap' as const
    }
};

// --- Types & Constants ---
interface EnemyStatMatrixProps {
    stats: Record<string, number>;
    onChange: (name: string, value: number) => void;
    title?: string;
    baselineStats?: Record<string, number>;
    showCapStats?: boolean;
    allowHpCapEdit?: boolean;
    onBatchChange: (updates: Record<string, number>) => void;
}


export function EnemyStatMatrix({ stats, onChange, onBatchChange, title = "Enemy Stats Matrix", baselineStats, showCapStats = false, allowHpCapEdit = false }: EnemyStatMatrixProps) {
    const [showCustomTray, setShowCustomTray] = useState(false);
    const [customBase, setCustomBase] = useState(0);
    const [customCap, setCustomCap] = useState(0);

    const adjustAllStats = (baseDelta: number, capDelta: number = 0) => {
        const updates: Record<string, number> = {};

        // HP minimum 1
        const hpVal = stats['hp'] ?? 0;
        if (hpVal !== 0) {
            const newVal = hpVal + baseDelta;
            updates['hp'] = newVal < 1 ? 1 : newVal;
        }

        // SHIP_STAT_MATRIX base keys can go to 0 (minimum 0)
        SHIP_STAT_MATRIX.map(s => s.baseKey).forEach(stat => {
            const currentValue = stats[stat] ?? 0;
            if (currentValue === 0) return;
            const newVal = currentValue + baseDelta;
            updates[stat] = newVal < 0 ? 0 : newVal;
        });

        if (showCapStats) {
            // maxBonusCapHP minimum 1 (HP-related)
            const capHpVal = stats['maxBonusCapHP'] ?? 0;
            if (capHpVal !== 0) {
                const newVal = capHpVal + capDelta;
                updates['maxBonusCapHP'] = newVal < 1 ? 1 : newVal;
            }

            // SHIP_STAT_MATRIX cap keys can go to 0 (minimum 0)
            SHIP_STAT_MATRIX.map(s => s.capKey).forEach(cap => {
                const currentValue = stats[cap] ?? 0;
                if (currentValue === 0) return;
                const newVal = currentValue + capDelta;
                updates[cap] = newVal < 0 ? 0 : newVal;
            });
        }

        // ✅ Single callback carrying all changed stats at once
        if (onBatchChange) {
            onBatchChange(updates);
        }
    };

    const equalizeCapsToBase = () => {
        const updates: Record<string, number> = {};


        // SHIP_STAT_MATRIX cap keys equalization to their current base values
        SHIP_STAT_MATRIX.forEach(s => {
            if (s.baseKey === 'hp' || s.capKey === 'maxBonusCapHP') return;

            const currentBaseVal = stats[s.baseKey];
            if (currentBaseVal !== undefined) {
                updates[s.capKey] = currentBaseVal;
            }
        });

        if (onBatchChange) {
            onBatchChange(updates);
        }
    };

    const resetToBaseline = () => {
        if (!baselineStats) return;
        const updates: Record<string, number> = {};

        // HP minimum 1
        const hpVal = baselineStats['hp'] ?? 1;
        updates['hp'] = hpVal < 1 ? 1 : hpVal;

        // SHIP_STAT_MATRIX base keys can go to 0
        SHIP_STAT_MATRIX.map(s => s.baseKey).forEach(stat => {
            if (stat === "hp") return;
            const val = baselineStats[stat] ?? 0;
            updates[stat] = val < 0 ? 0 : val;
        });

        if (showCapStats) {
            SHIP_STAT_MATRIX.forEach(s => {
                // EXPLICIT EXCEPTION: If the capKey is maxBonusCapHP, DO NOT fall back to s.baseKey (hp). 
                // Use its own baseline, otherwise default to 0.
                const val = s.capKey === 'maxBonusCapHP'
                    ? (baselineStats['maxBonusCapHP'] ?? 0)
                    : (baselineStats[s.capKey] ?? baselineStats[s.baseKey] ?? 0);

                updates[s.capKey] = val < 0 ? 0 : val;
            });
        }

        onBatchChange(updates);
    };

    // Computes colors for HP field directly based on baseline using theme variables
    const getHpStyle = (isCap = false) => {
        const baseStyle = {
            minWidth: '40px',
            width:'20%',
            background: 'var(--input-bg, #111827)',
            color: 'var(--input-text, #ffffff)',
            border: '1px solid var(--input-border, #4b5563)',
            textAlign: 'center' as const,
            height: '24px',
            boxSizing: 'border-box' as const,
            MozAppearance: 'textfield' as const
        };

        const statKey = isCap ? 'maxBonusCapHP' : 'hp';
        if (!baselineStats || baselineStats[statKey] === undefined) return baseStyle;

        const currentVal = stats[statKey] ?? 0;
        const baseVal = baselineStats[statKey] ?? 0;

        if (currentVal > baseVal) {
            return {
                ...baseStyle,
                background: 'var(--stat-up-bg, #22c55e)',
                border: '1px solid var(--stat-up-border, #15803d)',
                color: 'var(--stat-up-text, #ffffff)'
            };
        } else if (currentVal < baseVal) {
            return {
                ...baseStyle,
                background: 'var(--stat-down-bg, #ef4444)',
                border: '1px solid var(--stat-down-border, #991b1b)',
                color: 'var(--stat-down-text, #ffffff)'
            };
        }
        return baseStyle;
    };

    return (
    <div style={styles.EnemyStatMatrixRoot}>
        <h4 style={styles.EnemyStatMatrixHeader}>
            {title}
        </h4>

        <div style={styles.EnemyStatMatrixToolbar}>
            <div style={styles.EnemyStatMatrixRow}>
                <label style={styles.EnemyStatMatrixLabel}>
                    HP Hull:
                    <input
                        type="number"
                        min="1"
                        value={stats.hp ?? 1}
                        onChange={(e) => onChange('hp', Math.max(1, Number(e.target.value)))}
                        style={getHpStyle()}
                    />
                </label>
                {allowHpCapEdit && (
                    <label style={styles.EnemyStatMatrixLabel} title="Base HP Cap + Max Bonus Cap HP = True HP CAP">
                        Max Bonus Cap HP:
                        <IncrementalInput
                            value={stats.maxBonusCapHP ?? 0}
                            onChange={(val) => onChange('maxBonusCapHP', Math.max(0, val))}
                            baselineValue={baselineStats?.maxBonusCapHP}
                        />
                    </label>
                )}
            </div>

            <div style={styles.EnemyStatMatrixButtonContainer}>
                <button
                    type="button"
                    style={styles.EnemyStatMatrixButton}
                    onClick={equalizeCapsToBase}
                    title="Equalize all cap stats to current base values"
                >
                    Equalize Caps
                </button>
                <span style={styles.EnemyStatMatrixBatchLabel}>Batch Adjust{showCapStats ? ' (Base/Cap)' : ''}:</span>
                <button type="button" style={styles.EnemyStatMatrixButton} onClick={() => adjustAllStats(2, 4)}>+2{showCapStats && '/+4'}</button>
                <button type="button" style={styles.EnemyStatMatrixButton} onClick={() => adjustAllStats(4, 8)}>+4{showCapStats && '/+8'}</button>

                <button
                    type="button"
                    style={{
                        ...styles.EnemyStatMatrixButton,
                        background: showCustomTray ? 'var(--dev-border, #4b5563)' : 'var(--btn-secondary-bg, #374151)',
                        borderColor: showCustomTray ? 'var(--dev-tab-active, #3182ce)' : 'var(--dev-border, #4b5563)'
                    }}
                    onClick={() => setShowCustomTray(!showCustomTray)}
                >
                    {showCustomTray ? '✕ Close Custom' : '+X / +Y Custom'}
                </button>

                <button
                    type="button"
                    style={{
                        ...styles.EnemyStatMatrixButton,
                        background: 'var(--stat-down-bg, #dc2626)',
                        borderColor: 'var(--stat-down-border, #991b1b)',
                        color: 'var(--stat-down-text, #ffffff)'
                    }}
                    onClick={resetToBaseline}
                    disabled={!baselineStats}
                    title={!baselineStats ? "No baseline dataset available" : "Reset all values to baseline stats"}
                >
                    ↺ Reset
                </button>

                {showCustomTray && (
                    <div style={styles.EnemyStatMatrixCustomTray}>
                        <span style={styles.EnemyStatMatrixTrayLabel}>Base:</span>
                        <input
                            type="number"
                            value={customBase}
                            onChange={(e) => setCustomBase(Number(e.target.value))}
                            style={styles.EnemyStatMatrixCustomInput}
                        />
                        {showCapStats && (
                            <>
                                <span style={styles.EnemyStatMatrixTrayLabel}>Cap:</span>
                                <input
                                    type="number"
                                    value={customCap}
                                    onChange={(e) => setCustomCap(Number(e.target.value))}
                                    style={styles.EnemyStatMatrixCustomInput}
                                />
                            </>
                        )}
                        <button
                            type="button"
                            style={styles.EnemyStatMatrixApplyButton}
                            onClick={() => {
                                adjustAllStats(customBase, customCap);
                                setShowCustomTray(false);
                            }}
                        >
                            Apply
                        </button>
                    </div>
                )}
            </div>
        </div>

        <div style={styles.EnemyStatMatrixGrid}>
            <div style={{
                ...styles.EnemyStatMatrixCardGrid,
                gridTemplateColumns: showCapStats ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)'
            }}>
                {SHIP_STAT_MATRIX.filter(stat => stat.baseKey !== 'hp')
                    .map(({ baseKey, capKey, label }) => (
                        <div key={baseKey} style={styles.EnemyStatMatrixCard}>
                            <span style={styles.EnemyStatMatrixCardLabel}>{label}:</span>
                            <div style={styles.EnemyStatMatrixIncrementalWrapper}>
                                <IncrementalInput
                                    value={stats[baseKey] ?? 0}
                                    onChange={(val) => onChange(baseKey, Math.max(0, val))}
                                    baselineValue={baselineStats ? baselineStats[baseKey] : undefined}
                                />
                                {showCapStats && (
                                    <>
                                        <span style={styles.EnemyStatMatrixCapDivider}>/ Cap:</span>
                                        <IncrementalInput
                                            value={stats[capKey] ?? 0}
                                            onChange={(val) => onChange(capKey, Math.max(1, val))}
                                            baselineValue={baselineStats ? baselineStats[capKey] : undefined}
                                        />
                                    </>
                                )}
                            </div>
                        </div>
                    ))}
            </div>
        </div>
    </div>
);
}

