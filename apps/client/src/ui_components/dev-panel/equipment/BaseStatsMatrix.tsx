import React from 'react';
import { EQUIPMENT_STAT_COMBINED_KEYS, EQUIPMENT_STAT_MATRIX } from "@deephorizon/shared"
import { IncrementalInput } from '../../shared_components/IncrementalInput';

interface BaseStatsMatrixProps {
    stats: Record<string, number>;
    onChange: (name: string, value: number) => void;
    onBatchChange?: (newStats: Record<string, number>) => void;
    title?: string;
    baselineStats?: Record<string, number>;
}

export function BaseStatsMatrix({ stats, onChange, onBatchChange, title = "Stats Matrix", baselineStats }: BaseStatsMatrixProps) {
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
        EQUIPMENT_STAT_COMBINED_KEYS.forEach(stat => {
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
        EQUIPMENT_STAT_COMBINED_KEYS.forEach(stat => {
            const fallbackValue = effectiveBaseline[stat] ?? 0;
            updatedStats[stat] = fallbackValue;
        });

        if (onBatchChange) {
            onBatchChange(updatedStats);
        } else {
            Object.entries(updatedStats).forEach(([stat, val]) => onChange(stat, val));
        }
    };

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

        btn: {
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
        } as React.CSSProperties,

        inlineInput: {
            width: '35px',
            background: '#0f0f13',
            color: '#fff',
            border: '1px solid #4a5568',
            fontSize: '11px',
            padding: '2px',
            textAlign: 'center' as const
        } as React.CSSProperties,
    };

    return (
        <div style={{ width: '100%', minWidth: '700px' }}>
            <h4 style={{ margin: '25px 0 10px 0', color: '#63b3ed', borderBottom: '1px solid #2d3748', paddingBottom: '5px' }}>
                {title}
            </h4>
            {/* Adjusted container to split the HP layout and the buttons layout */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 10px 10px 10px', gap: '15px' }}>
                {/* Right Side: Micro Tool Panel (Keeps horizontal alignment static) */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', position: 'relative' as const }}>
                    <span style={{ fontSize: '11px', color: '#718096', whiteSpace: 'nowrap' }}>Batch Adjust (Base):</span>
                    <button
                        type="button"
                        style={MATRIX_STYLES.btn}
                        onClick={() => adjustAllStats(2)}
                    >
                        +2
                    </button>
                    <button
                        type="button"
                        style={MATRIX_STYLES.btn}
                        onClick={() => adjustAllStats(4)}
                    >
                        +4
                    </button>
                    <button
                        type="button"
                        style={{ ...MATRIX_STYLES.btn, background: showCustomTray ? '#4a5568' : '#1a202c', color: '#cbd5e0' }}
                        onClick={() => setShowCustomTray(!showCustomTray)}
                    >
                        {showCustomTray ? '✕ Close Custom' : '+X Custom'}
                    </button>
                    {/* The Reset Button */}
                    <button
                        type="button"
                        style={{ ...MATRIX_STYLES.btn, background: '#742a2a', borderColor: '#9b2c2c', color: '#fff' }}
                        onClick={resetToBaseline}
                        disabled={!effectiveBaseline}
                        title={!effectiveBaseline ? "No baseline dataset available to reset to" : "Reset all values to baseline stats"}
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
                                style={MATRIX_STYLES.inlineInput}
                            />
                            <button
                                type="button"
                                style={{ ...MATRIX_STYLES.btn, background: '#2c7a7b', padding: '2px 6px' }}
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
                {EQUIPMENT_STAT_MATRIX.filter(field => field.statKey === 'hp').map(({ statKey, label }) => (
                    <div key={statKey} style={{ ...MATRIX_STYLES.card, marginBottom: '15px' }}>
                        <span style={MATRIX_STYLES.label}>{label}:</span>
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
                    {EQUIPMENT_STAT_MATRIX.filter(field => field.statKey !== 'hp').map(({ statKey, label }) => (
                        <div key={statKey} style={MATRIX_STYLES.card}>
                            <span style={MATRIX_STYLES.label}>{label}:</span>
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