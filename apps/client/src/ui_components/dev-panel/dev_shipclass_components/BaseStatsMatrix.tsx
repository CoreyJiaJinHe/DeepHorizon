import React from 'react';
import { STAT_FIELDS_MATRIX } from '../../../constants/constants';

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
        border: '1px solid #4a5568',
        textAlign: 'right',
        transition: 'background-color 0.2s ease'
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

export function BaseStatsMatrix({ stats, onChange, title = "Stats Matrix",baselineStats }: BaseStatsMatrixProps) {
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

    return (
        <div style={{ width: '100%' }}>
            <h5 style={{ margin: '25px 0 10px 0', color: '#63b3ed', borderBottom: '1px solid #2d3748', paddingBottom: '5px' }}>
                {title}
            </h5>

            {/* HP Hull Label uses standard input look or its own custom layout */}
            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: '2px', padding: '10px' }}>
                HP Hull:
                <input
                    type="number"
                    value={stats.hp ?? 0}
                    onChange={(e) => onChange('hp', Number(e.target.value))}
                    style={getInputStyle('hp', { ...MATRIX_STYLES.input, background: '#2d3748' })} // Overrides background specifically for HP if wanted
                />
            </label>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
                {STAT_FIELDS_MATRIX.map(({ baseKey, capKey, label }) => (
                    <div key={baseKey} style={MATRIX_STYLES.card}>
                        <span style={MATRIX_STYLES.label}>{label}:</span>
                        <div>
                            {/* Base Stat Input */}
                            <input
                                type="number"
                                value={stats[baseKey] ?? 0}
                                onChange={(e) => onChange(baseKey, Number(e.target.value))}
                                style={getInputStyle(baseKey, MATRIX_STYLES.input)}
                            />
                            <span style={MATRIX_STYLES.capDivider}>/ Cap:</span>
                            {/* Cap Stat Input */}
                            <input
                                type="number"
                                value={stats[capKey] ?? 0}
                                onChange={(e) => onChange(capKey, Number(e.target.value))}
                                style={getInputStyle(capKey, MATRIX_STYLES.input)}
                            />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}