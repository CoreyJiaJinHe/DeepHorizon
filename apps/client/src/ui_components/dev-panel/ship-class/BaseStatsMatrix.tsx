import React from 'react';
import { STAT_FIELDS_MATRIX } from '../../../constants/constants';
import styles from './BaseStatMatrix.module.css'

interface BaseStatsMatrixProps {
    stats: Record<string, number>;
    onChange: (name: string, value: number) => void;
    title?: string;
    baselineStats?: Record<string, number>;
}
const MATRIX_STYLES = {
    card: {
        background: '#20202e',
        padding: '10px 10px',
        borderRadius: '4px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between'
    } as React.CSSProperties,

    input: {
        width: '40px',
        background: '#0f0f13',
        color: '#fff',
        borderTop: '1px solid #4a5568',
        borderBottom: '1px solid #4a5568',
        borderLeft: 'none',
        borderRight: 'none',
        textAlign: 'center',
        height: '24px',
        boxSizing: 'border-box',
        transition: 'background-color 0.2s ease',
        MozAppearance: 'textfield', // Hides spin buttons
    } as React.CSSProperties,

    label: {
        fontSize: '14px',
        color: '#e2e8f0'
    } as React.CSSProperties,

    capDivider: {
        padding: '0 4px',
        color: '#a0aec0',
        fontSize: '12px'
    } as React.CSSProperties
};
interface IncrementalInputProps {
    value: number;
    onChange: (val: number) => void;
    style: React.CSSProperties;
}
function IncrementalInput({ value, onChange, style }: IncrementalInputProps) {
    const btnBaseStyle: React.CSSProperties = {
        border: '1px solid #4a5568',
        color: '#fff',
        width: '22px',
        height: '24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
        fontSize: '14px',
        fontWeight: 'bold',
        userSelect: 'none',
        boxSizing: 'border-box'
    };

    return (
        <div style={{ display: 'inline-flex', alignItems: 'center', verticalAlign: 'middle' }}>
            {/* Left Button: Increase (Green) */}
            <button
                type="button"
                onClick={() => onChange(value + 1)}
                style={{
                    ...btnBaseStyle,
                    background: '#15803d',
                    borderColor: '#22c55e',
                    borderRadius: '4px 0 0 4px'
                }}
            >
                +
            </button>

            {/* Interactive Input Field */}
            <input
                type="number"
                value={value}
                onChange={(e) => onChange(Number(e.target.value))}
                style={{
                    ...style,
                    // Quick styling cleanup to hide standard browser spin arrows
                    WebkitAppearance: 'none',
                    margin: 0
                }}
            />

            {/* Right Button: Decrease (Red) */}
            <button
                type="button"
                onClick={() => onChange(value - 1)}
                style={{
                    ...btnBaseStyle,
                    background: '#991b1b',
                    borderColor: '#ef4444',
                    borderRadius: '0 4px 4px 0'
                }}
            >
                −
            </button>
        </div>
    );
}

export function BaseStatsMatrix({ stats, onChange, title = "Stats Matrix", baselineStats }: BaseStatsMatrixProps) {
    // State to toggle the custom adjustment input sub-panel inline without windows prompts
    const [showCustomTray, setShowCustomTray] = React.useState(false);
    const [customBase, setCustomBase] = React.useState(0);
    const [customCap, setCustomCap] = React.useState(0);

    const baseStats = ['hp', 'firepower', 'torpedo', 'aa', 'armor', 'evasion', 'asw', 'los', 'luck'];
    const capStats = ['capFirepower', 'capTorpedo', 'capAA', 'capArmor', 'capEvasion', 'capASW', 'capLOS', 'capLuck'];
    // Helper function to apply adjustments to all base and cap stats simultaneously
    const adjustAllStats = (baseDelta: number, capDelta: number) => {

        // Batch updates back through your existing onChange pipeline
        baseStats.forEach(stat => {
            const currentValue = stats[stat] ?? 0;
            // Skip modifying if the current value is 0
            if (currentValue === 0) return;
            onChange(stat, currentValue + baseDelta);
        });

        capStats.forEach(cap => {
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
        baseStats.forEach(stat => {
            const fallbackValue = baselineStats[stat] ?? 0;
            onChange(stat, fallbackValue);
        });

        // Reset all companion cap fields
        capStats.forEach(cap => {
            const fallbackValue = baselineStats[cap] ?? 0;
            onChange(cap, fallbackValue);
        });
    };

    // Helper function to calculate background styling dynamically
    const getInputStyle = (key: string, baseStyle: React.CSSProperties) => {
        if (!baselineStats || baselineStats[key] === undefined) {
            return baseStyle; // Fallback to normal behavior if no baseline provided
        }

        const currentValue = stats[key] ?? 0;
        const baseValue = baselineStats[key] ?? 0;

        if (currentValue > baseValue) {
            // Vibrant Green for upgrades
            return { ...baseStyle, background: '#15803d', border: '1px solid #22c55e' };
        } else if (currentValue < baseValue) {
            // Vibrant Red for downgrades
            return { ...baseStyle, background: '#991b1b', border: '1px solid #ef4444' };
        }
        return baseStyle; // Neutral if equal
    };

    const btnStyle = {
        background: '#2d3748',
        color: '#e2e8f0',
        border: '1px solid #4a5568',
        padding: '4px 8px',
        fontSize: '11px',
        borderRadius: '3px',
        cursor: 'pointer',
        fontWeight: 'bold' as const,
        transition: 'background 0.1s ease',
        whiteSpace: 'nowrap' as const
    };
    const inlineInputStyle = {
        width: '35px',
        background: '#0f0f13',
        color: '#fff',
        border: '1px solid #4a5568',
        fontSize: '11px',
        padding: '2px',
        textAlign: 'center' as const
    };
    return (
        <div style={{ width: '100%', minWidth: '700px' }}>
            <h4 style={{ margin: '25px 0 10px 0', color: '#63b3ed', borderBottom: '1px solid #2d3748', paddingBottom: '5px' }}>
                {title}
            </h4>
            {/* Adjusted container to split the HP layout and the buttons layout */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 10px 10px 10px', gap: '15px' }}>
                {/* HP Hull Label uses standard input look or its own custom layout */}
                {/* Left Side: HP Hull Field */}
                <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: '2px', padding: '10px' }}>
                    HP Hull:
                    <input
                        type="number"
                        value={stats.hp ?? 0}
                        onChange={(e) => onChange('hp', Number(e.target.value))}
                        style={getInputStyle('hp', { ...MATRIX_STYLES.input, background: '#2d3748' })} // Overrides background specifically for HP if wanted
                    />
                </label>
                {/* Right Side: Micro Tool Panel (Keeps horizontal alignment static) */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', position: 'relative' as const }}>
                    <span style={{ fontSize: '11px', color: '#718096', whiteSpace: 'nowrap' }}>Batch Adjust (Base/Cap):</span>
                    <button
                        type="button"
                        style={btnStyle}
                        onClick={() => adjustAllStats(2, 4)}
                    >
                        +2/+4
                    </button>
                    <button
                        type="button"
                        style={btnStyle}
                        onClick={() => adjustAllStats(4, 8)}
                    >
                        +4/+8
                    </button>
                    <button
                        type="button"
                        style={{ ...btnStyle, background: showCustomTray ? '#4a5568' : '#1a202c', color: '#cbd5e0' }}
                        onClick={() => setShowCustomTray(!showCustomTray)}
                    >
                        {showCustomTray ? '✕ Close Custom' : '+X / +Y Custom'}
                    </button>
                    {/* The Reset Button */}
                    <button
                        type="button"
                        style={{ ...btnStyle, background: '#742a2a', borderColor: '#9b2c2c', color: '#fff' }}
                        onClick={resetToBaseline}
                        disabled={!baselineStats}
                        title={!baselineStats ? "No baseline dataset available to reset to" : "Reset all values to baseline stats"}
                    >
                        ↺ Reset to Base
                    </button>
                    {/* Inline Dropdown Tray for entering Custom values right in UI context */}
                    {showCustomTray && (
                        <div style={{
                            position: 'absolute',
                            top: '110%',
                            right: 0,
                            background: '#1a1a24',
                            border: '1px solid #4a5568',
                            padding: '8px',
                            borderRadius: '4px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            zIndex: 10,
                            boxShadow: '0 4px 12px rgba(0,0,0,0.5)'
                        }}>
                            <span style={{ fontSize: '11px', color: '#cbd5e0' }}>Base:</span>
                            <input
                                type="number"
                                value={customBase}
                                onChange={(e) => setCustomBase(Number(e.target.value))}
                                style={inlineInputStyle}
                            />
                            <span style={{ fontSize: '11px', color: '#cbd5e0' }}>Cap:</span>
                            <input
                                type="number"
                                value={customCap}
                                onChange={(e) => setCustomCap(Number(e.target.value))}
                                style={inlineInputStyle}
                            />
                            <button
                                type="button"
                                style={{ ...btnStyle, background: '#2c7a7b', padding: '2px 6px' }}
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
            <div className={styles.statsMatrixStatsContainer}>
                <div className={styles.statsMatrixStatsGrid}>
                    {STAT_FIELDS_MATRIX.map(({ baseKey, capKey, label }) => (
                        <div key={baseKey} style={MATRIX_STYLES.card}>
                            <span style={MATRIX_STYLES.label}>{label}:</span>
                            <div style={{ overflowX: 'hidden', whiteSpace: 'nowrap' }}>
                                {/* Base Stat Input */}
                                <IncrementalInput
                                    value={stats[baseKey] ?? 0}
                                    onChange={(val) => onChange(baseKey, val)}
                                    style={getInputStyle(baseKey, MATRIX_STYLES.input)}
                                />

                                <span style={MATRIX_STYLES.capDivider}>/ Cap:</span>

                                {/* Cap Stat Incremental Input */}
                                <IncrementalInput
                                    value={stats[capKey] ?? 0}
                                    onChange={(val) => onChange(capKey, val)}
                                    style={getInputStyle(capKey, MATRIX_STYLES.input)}
                                />
                            </div>
                        </div>
                    ))}
                </div></div>
        </div>
    );
}