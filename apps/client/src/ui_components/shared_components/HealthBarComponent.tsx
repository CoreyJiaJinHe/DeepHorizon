import { hpThresholds } from '@deephorizon/shared';
import { getHealthColor } from '../../hooks/useHealthColour';

interface HealthBarProps {
    currentHp: number;
    maxHp: number;
    showText?: boolean; // Option to show "X / Y HP" text overlay
    height?: number; // Custom bar height in px
}

export const HealthBar: React.FC<HealthBarProps> = ({
    currentHp,
    maxHp,
    showText = true,
    height = 20,
}) => {
    const { clampedHp, percentage, color: barColor } = getHealthColor(currentHp, maxHp);

    return (
        <div
            style={{
                position: 'relative',
                width: '100%',
                height: `${height}px`,
                backgroundColor: '#1e293b',
                borderRadius: '6px',
                overflow: 'hidden',
                border: '1px solid #334155',
                boxSizing: 'border-box',
            }}
        >
            {/* Dynamic Health Fill */}
            <div
                style={{
                    width: `${percentage}%`,
                    height: '100%',
                    backgroundColor: barColor,
                    transition: 'width 0.3s ease-out, background-color 0.3s ease-out',
                }}
            />

            {/* HP Text Overlay */}
            {showText && (
                <span
                    style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        height: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: `${Math.max(10, height * 0.6)}px`,
                        fontWeight: '700',
                        color: '#ffffff',
                        textShadow: '0 1px 2px rgba(0, 0, 0, 0.8)',
                        pointerEvents: 'none',
                    }}
                >
                    {clampedHp} / {maxHp}
                </span>
            )}
        </div>
    );
};