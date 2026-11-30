import React from 'react';
import { EQUIPMENT_STAT_COMBINED_KEYS, EQUIPMENT_STAT_MATRIX } from "@deephorizon/shared"
import { IncrementalInput } from '../../shared_components/IncrementalInput';
import styles from '../ship-class/BaseStatMatrix.module.css'

interface BaseStatsMatrixProps {
    stats: Record<string, number>;
    onChange: (name: string, value: number) => void;
    onBatchChange?: (newStats: Record<string, number>) => void;
    title?: string;
    baselineStats?: Record<string, number>;
}

export function BaseStatsMatrix({
    stats,
    onChange,
    onBatchChange,
    title = 'Stats Matrix',
    baselineStats,
}: BaseStatsMatrixProps) {
    // State to toggle the custom adjustment input sub-panel inline without windows prompts
    const [showCustomTray, setShowCustomTray] = React.useState(false);
    const [customBase, setCustomBase] = React.useState(0);

    // Snapshot initial stats on mount so the baseline is completely immutable and isolated from live edits
    const baselineRef = React.useRef<Record<string, number>>(
        baselineStats && Object.keys(baselineStats).length > 0
            ? baselineStats
            : { ...stats }
    );
    const effectiveBaseline = baselineRef.current;

    // Helper function to apply adjustments to all base stats simultaneously
    const adjustAllStats = (baseDelta: number) => {
        const updatedStats = { ...stats };
        EQUIPMENT_STAT_COMBINED_KEYS.forEach((stat) => {
            const currentValue = updatedStats[stat] ?? 0;
            if (currentValue === 0 && baseDelta < 0) return;
            updatedStats[stat] = currentValue + baseDelta;
        });

        if (onBatchChange) {
            onBatchChange(updatedStats);
        } else {
            Object.entries(updatedStats).forEach(([stat, val]) => onChange(stat, val));
        }
    };

    // Reset loop built atomically against the immutable mount snapshot
    const resetToBaseline = () => {
        if (!effectiveBaseline) return;

        const updatedStats = { ...stats };
        EQUIPMENT_STAT_COMBINED_KEYS.forEach((stat) => {
            const fallbackValue = effectiveBaseline[stat] ?? 0;
            updatedStats[stat] = fallbackValue;
        });

        if (onBatchChange) {
            onBatchChange(updatedStats);
        } else {
            Object.entries(updatedStats).forEach(([stat, val]) => onChange(stat, val));
        }
    };

    return (
        <div className={styles.baseStatMatrixRoot}>
            <h4 className={styles.baseStatMatrixTitle}>
                {title}
            </h4>
            {/* Adjusted container to split the HP layout and the buttons layout */}
            <div className={styles.baseStatMatrixHeaderPanel}>
                {/* Right Side: Micro Tool Panel (Keeps horizontal alignment static) */}
                <div className={styles.baseStatMatrixToolPanel}>
                    <span className={styles.baseStatMatrixBatchLabel}>Batch Adjust (Base):</span>
                    <button
                        type="button"
                        className={styles.baseStatMatrixBtn}
                        onClick={() => adjustAllStats(2)}
                    >
                        +2
                    </button>
                    <button
                        type="button"
                        className={styles.baseStatMatrixBtn}
                        onClick={() => adjustAllStats(4)}
                    >
                        +4
                    </button>
                    <button
                        type="button"
                        className={`${styles.baseStatMatrixBtn} ${showCustomTray ? styles.baseStatMatrixBtnCustomActive : styles.baseStatMatrixBtnCustomInactive}`}
                        onClick={() => setShowCustomTray(!showCustomTray)}
                    >
                        {showCustomTray ? '✕ Close Custom' : '+X Custom'}
                    </button>
                    {/* The Reset Button */}
                    <button
                        type="button"
                        className={`${styles.baseStatMatrixBtn} ${styles.baseStatMatrixBtnReset}`}
                        onClick={resetToBaseline}
                        disabled={!effectiveBaseline}
                        title={!effectiveBaseline ? 'No baseline dataset available to reset to' : 'Reset all values to baseline stats'}
                    >
                        ↺ Reset to Base
                    </button>
                    {/* Inline Dropdown Tray for entering Custom values right in UI context */}
                    {showCustomTray && (
                        <div className={styles.baseStatMatrixCustomTray}>
                            <span className={styles.baseStatMatrixTrayLabel}>Base:</span>
                            <input
                                type="number"
                                value={customBase}
                                onChange={(e) => setCustomBase(Number(e.target.value))}
                                className={styles.baseStatMatrixTrayInput}
                            />
                            <button
                                type="button"
                                className={`${styles.baseStatMatrixBtn} ${styles.baseStatMatrixTrayApplyBtn}`}
                                onClick={() => {
                                    adjustAllStats(customBase);
                                    setShowCustomTray(false);
                                }}
                            >
                                Apply
                            </button>
                        </div>
                    )}
                </div>
            </div>
            <div>
                {/* 1. Independent Row for HP */}
                {EQUIPMENT_STAT_MATRIX.filter((field) => field.statKey === 'hp').map(({ statKey, label }) => (
                    <div key={statKey} className={styles.baseStatMatrixCard} style={{ marginBottom: '15px' }}>
                        <span className={styles.baseStatMatrixLabel}>{label}:</span>
                        <div>
                            <IncrementalInput
                                value={stats[statKey] ?? 0}
                                onChange={(val) => onChange(statKey, val)}
                                baselineValue={effectiveBaseline?.[statKey] || 0}
                            />
                        </div>
                    </div>
                ))}

                {/* 2. Grid for the remaining stats */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px' }}>
                    {EQUIPMENT_STAT_MATRIX.filter((field) => field.statKey !== 'hp').map(({ statKey, label }) => (
                        <div key={statKey} className={styles.baseStatMatrixCard}>
                            <span className={styles.baseStatMatrixLabel}>{label}:</span>
                            <div>
                                <IncrementalInput
                                    value={stats[statKey] ?? 0}
                                    onChange={(val) => onChange(statKey, val)}
                                    baselineValue={effectiveBaseline?.[statKey] || 0}
                                />
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}