
interface IncrementalInputProps {
    value: number;
    onChange: (val: number) => void;
    baselineValue?: number;
}

// --- Subcomponents ---
export function IncrementalInput({ value, onChange, baselineValue }: IncrementalInputProps) {
    const isUp = baselineValue !== undefined && value > baselineValue;
    const isDown = baselineValue !== undefined && value < baselineValue;

    let inputBg = 'var(--input-bg, #111827)';
    let borderStyle = '1px solid var(--input-border, #4b5563)';
    let colorStyle = 'var(--input-text, #ffffff)';

    if (isUp) {
        inputBg = 'var(--stat-up-bg, #22c55e)';
        borderStyle = '1px solid var(--stat-up-border, #15803d)';
        colorStyle = 'var(--stat-up-text, #ffffff)';
    } else if (isDown) {
        inputBg = 'var(--stat-down-bg, #ef4444)';
        borderStyle = '1px solid var(--stat-down-border, #991b1b)';
        colorStyle = 'var(--stat-down-text, #ffffff)';
    }

    const btnBaseStyle: React.CSSProperties = {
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
            {/* Decrease Button (−) on the left (Corrected layout) */}
            <button
                type="button"
                onClick={() => onChange(value - 1)}
                style={{
                    ...btnBaseStyle,
                    background: 'var(--stat-down-bg, #991b1b)',
                    borderColor: 'var(--stat-down-border, #ef4444)',
                    border: '1px solid var(--stat-down-border, #ef4444)',
                    color: 'var(--btn-primary-text, #fff)',
                    borderRadius: '4px 0 0 4px'
                }}
            >
                −
            </button>

            <input
                type="number"
                value={value}
                onChange={(e) => onChange(Number(e.target.value))}
                style={{
                    width: '40px',
                    background: inputBg,
                    color: colorStyle,
                    borderTop: borderStyle,
                    borderBottom: borderStyle,
                    borderLeft: 'none',
                    borderRight: 'none',
                    textAlign: 'center',
                    height: '24px',
                    boxSizing: 'border-box',
                    MozAppearance: 'textfield',
                    WebkitAppearance: 'none',
                    margin: 0,
                    transition: 'background-color 0.2s ease, color 0.2s ease'
                }}
            />

            {/* Increase Button (+) on the right (Corrected layout) */}
            <button
                type="button"
                onClick={() => onChange(value + 1)}
                style={{
                    ...btnBaseStyle,
                    background: 'var(--btn-success-bg, #15803d)',
                    borderColor: 'var(--stat-up-border, #22c55e)',
                    border: '1px solid var(--stat-up-border, #22c55e)',
                    color: 'var(--btn-success-text, #fff)',
                    borderRadius: '0 4px 4px 0'
                }}
            >
                +
            </button>
        </div>
    );
}