import React from 'react';
import { SHIP_STAT_MATRIX,
  BASE_STAT_KEYS, 
  CAP_STAT_KEYS, } from '@deephorizon/shared';
import styles from './BaseStatMatrix.module.css'

export const ALL_SHIP_STATS = [...BASE_STAT_KEYS, ...CAP_STAT_KEYS] as const;

interface BaseStatsMatrixProps {
    stats: Record<string, number>;
    onChange: (name: string, value: number) => void;
    title?: string;
    baselineStats?: Record<string, number>;
        allowHpCapEdit?: boolean; // Controls rendering of Max Bonus Cap HP field
}

interface IncrementalInputProps {
    value: number;
    onChange: (val: number) => void;
    className: string;
}

function IncrementalInput({ value, onChange, className }: IncrementalInputProps) {
    return (
        <div className={styles.baseStatMatrixIncrementalRoot}>
            {/* Left Button: Increase (Green) */}
            <button
                type="button"
                onClick={() => onChange(value + 1)}
                className={`${styles.baseStatMatrixIncrementalBtn} ${styles.baseStatMatrixIncrementalBtnIncrease}`}
            >
                +
            </button>

            {/* Interactive Input Field */}
            <input
                type="number"
                value={value}
                onChange={(e) => onChange(Number(e.target.value))}
                className={`${className} ${styles.baseStatMatrixIncrementalInputField}`}
            />

            {/* Right Button: Decrease (Red) */}
            <button
                type="button"
                onClick={() => onChange(value - 1)}
                className={`${styles.baseStatMatrixIncrementalBtn} ${styles.baseStatMatrixIncrementalBtnDecrease}`}
            >
                −
            </button>
        </div>
    );
}

export function BaseStatsMatrix({ stats, onChange, title = "Stats Matrix", baselineStats, allowHpCapEdit = false // Defaults to hidden everywhere
}: BaseStatsMatrixProps) {
    // State to toggle the custom adjustment input sub-panel inline without windows prompts
    const [showCustomTray, setShowCustomTray] = React.useState(false);
    const [customBase, setCustomBase] = React.useState(0);
    const [customCap, setCustomCap] = React.useState(0);

    // const baseStats = ['hp', 'firepower', 'torpedo', 'aa', 'armor', 'evasion', 'asw', 'los', 'luck'];
    // const capStats = ['capFirepower', 'capTorpedo', 'capAA', 'capArmor', 'capEvasion', 'capASW', 'capLOS', 'capLuck'];
    // Helper function to apply adjustments to all base and cap stats simultaneously
    const adjustAllStats = (baseDelta: number, capDelta: number) => {

        // Batch updates back through your existing onChange pipeline
        BASE_STAT_KEYS.forEach(stat => {
            const currentValue = stats[stat] ?? 0;
            // Skip modifying if the current value is 0
            if (currentValue === 0) return;
            onChange(stat, currentValue + baseDelta);
        });

        CAP_STAT_KEYS.forEach(cap => {
            const currentValue = stats[cap] ?? 0;
            // Skip modifying if the current value is 0
            if (currentValue === 0) return;
            onChange(cap, currentValue + capDelta);
        });
    };
    // New Reset Loop: Pulls straight from baselineStats fallback values
    const resetToBaseline = () => {
        if (!baselineStats) return;

        // Reset all primary base fields
        BASE_STAT_KEYS.forEach(stat => {
            const fallbackValue = baselineStats[stat] ?? 0;
            onChange(stat, fallbackValue);
        });

        // Reset all companion cap fields
        CAP_STAT_KEYS.forEach(cap => {
            const fallbackValue = baselineStats[cap] ?? 0;
            onChange(cap, fallbackValue);
        });
    };

    // Computes the dynamic class name variations cleanly mapping to dot-notated styles
    const getInputClassName = (key: string, isHpOverride = false) => {
        let classList = styles.baseStatMatrixInput;

        if (isHpOverride) {
            classList = `${classList} ${styles.baseStatMatrixInputHpOvr}`;
        }

        if (!baselineStats || baselineStats[key] === undefined) {
            return classList;
        }

        const currentValue = stats[key] ?? 0;
        const baseValue = baselineStats[key] ?? 0;

        if (currentValue > baseValue) {
            return `${classList} ${styles.baseStatMatrixInputUpgrade}`;
        } else if (currentValue < baseValue) {
            return `${classList} ${styles.baseStatMatrixInputDowngrade}`;
        }

        return classList;
    };

    const EXCLUDED_KEYS = new Set(['accuracy', 'hp']);

    return (
        <div className={styles.baseStatMatrixRoot}>
            <h4 className={styles.baseStatMatrixTitle}>
                {title}
            </h4>
            {/* Adjusted container to split the HP layout and the buttons layout */}
            <div className={styles.baseStatMatrixHeaderPanel}>
                {/* HP Hull Label uses standard input look or its own custom layout */}
                {/* Left Side: HP Hull Field & Max Bonus Cap HP stacked vertically */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <label className={styles.baseStatMatrixHpHullLabel}>
                        HP Hull:
                        <input
                            type="number"
                            value={stats.hp ?? 0}
                            onChange={(e) => onChange('hp', Number(e.target.value))}
                            className={getInputClassName('hp', true)}
                        />
                    </label>

                    {allowHpCapEdit && (
                        <label className={styles.baseStatMatrixHpHullLabel}
                            title="The value that represents how much ADDITIONAL health you can add. Aka, Base HP Cap + Max Bonus Cap HP = True HP CAP">
                            Max Bonus Cap HP:
                            <IncrementalInput
                                value={stats.maxBonusCapHP ?? 0}
                                onChange={(val) => onChange('maxBonusCapHP', val)}
                                className={getInputClassName('maxBonusCapHP')}
                            />
                        </label>
                    )}
                </div>
                {/* Right Side: Micro Tool Panel (Keeps horizontal alignment static) */}
                <div className={styles.baseStatMatrixToolPanel}>
                    <span className={styles.baseStatMatrixBatchLabel}>Batch Adjust (Base/Cap):</span>
                    <button
                        type="button"
                        className={styles.baseStatMatrixBtn}
                        onClick={() => adjustAllStats(2, 4)}
                    >
                        +2/+4
                    </button>
                    <button
                        type="button"
                        className={styles.baseStatMatrixBtn}
                        onClick={() => adjustAllStats(4, 8)}
                    >
                        +4/+8
                    </button>
                    <button
                        type="button"
                        className={`${styles.baseStatMatrixBtn} ${showCustomTray ? styles.baseStatMatrixBtnCustomActive : styles.baseStatMatrixBtnCustomInactive}`}
                        onClick={() => setShowCustomTray(!showCustomTray)}
                    >
                        {showCustomTray ? '✕ Close Custom' : '+X / +Y Custom'}
                    </button>
                    {/* The Reset Button */}
                    <button
                        type="button"
                        className={`${styles.baseStatMatrixBtn} ${styles.baseStatMatrixBtnReset}`}
                        onClick={resetToBaseline}
                        disabled={!baselineStats}
                        title={!baselineStats ? "No baseline dataset available to reset to" : "Reset all values to baseline stats"}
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
                            <span className={styles.baseStatMatrixTrayLabel}>Cap:</span>
                            <input
                                type="number"
                                value={customCap}
                                onChange={(e) => setCustomCap(Number(e.target.value))}
                                className={styles.baseStatMatrixTrayInput}
                            />
                            <button
                                type="button"
                                className={`${styles.baseStatMatrixBtn} ${styles.baseStatMatrixTrayApplyBtn}`}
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
            <div className={styles.baseStatMatrixStatsContainer}>
                <div className={styles.baseStatMatrixStatsGrid}>
                    {SHIP_STAT_MATRIX
                    .filter(({ baseKey }) => !EXCLUDED_KEYS.has(baseKey))
                    .map(({ baseKey, capKey, label }) => (
                        <div key={baseKey} className={styles.baseStatMatrixCard}>
                            <span className={styles.baseStatMatrixLabel}>{label}:</span>
                            <div className={styles.baseStatMatrixCardInputWrapper}>
                                {/* Base Stat Input */}
                                <IncrementalInput
                                    value={stats[baseKey] ?? 0}
                                    onChange={(val) => onChange(baseKey, val)}
                                    className={getInputClassName(baseKey)}
                                />

                                <span className={styles.baseStatMatrixCapDivider}>/ Cap:</span>

                                {/* Cap Stat Incremental Input */}
                                <IncrementalInput
                                    value={stats[capKey] ?? 0}
                                    onChange={(val) => onChange(capKey, val)}
                                    className={getInputClassName(capKey)}
                                /></div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}