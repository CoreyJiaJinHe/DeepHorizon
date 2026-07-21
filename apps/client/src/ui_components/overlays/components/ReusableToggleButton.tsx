import React from 'react';

interface ToggleProps {
    value: boolean;
    onChange: React.Dispatch<React.SetStateAction<boolean>> | ((value: boolean) => void);
    offLabel?: string;
    onLabel?: string;
}

export const Toggle: React.FC<ToggleProps> = ({
    value,
    onChange,
    offLabel = '',
    onLabel = '',
}) => {
    const handleToggle = () => {
        // Supports both functional updates and direct boolean assignment
        if (typeof onChange === 'function') {
            (onChange as Function)(!value);
        }
    };
    const baseTextStyle: React.CSSProperties = {
        gridArea: '1 / 1',
        color: 'var(--bg-main)',
        transition: '0.2s',
    };

    return (
        <button
            type="button"
            role="switch"
            aria-checked={value}
            onClick={handleToggle}
            style={{
                position: 'relative',
                width: 110,
                height: 40,
                padding: 4,
                borderRadius: 20,
                marginLeft: 4,
                backgroundColor: value ? 'var(--color-success)' : 'var(--color-error)',
                border: '1px solid var(--border-color)',
                cursor: 'pointer',
                userSelect: 'none',
                transition: 'background-color 0.3s, border-color 0.3s',
                boxShadow: 'inset 0 2px 4px rgba(0, 0, 0, 0.2)',
            }}
        >
            {/* Sliding Knob */}
            <div
                style={{
                    position: 'absolute',
                    width: 32,
                    height: 32,
                    borderRadius: '50%',
                    backgroundColor: 'var(--bg-main)',
                    boxShadow: '0 2px 4px rgba(0, 0, 0, 0.25)',
                    transform: `translateX(${value ? 70 : 0}px)`,
                    transition: 'transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                    zIndex: 2,
                }}
            />

            {/* Text Container: Overlaying text on a single grid cell guarantees equal vertical alignment */}
            <div
                style={{
                    display: 'grid',
                    placeItems: 'center',
                    height: '100%',
                    zIndex: 1,
                    font: 'bold 13px sans-serif',
                    letterSpacing: 0.5,
                }}
            >
                {/* '' Text (visible on the right when knob is left) */}
                <span
                    style={{
                        ...baseTextStyle,
                        opacity: value ? 0 : 1,
                        transform: `scale(${value ? 0.8 : 1})`,
                    }}
                >
                    {offLabel}
                </span>

                {/* '' Text (visible on the left when knob is right) */}
                <span
                    style={{
                        ...baseTextStyle,
                        opacity: value ? 1 : 0,
                        transform: `scale(${value ? 1 : 0.8})`,
                    }}
                >
                    {onLabel}
                </span>
            </div>
        </button>
    );
};