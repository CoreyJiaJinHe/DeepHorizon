import React from 'react';
import {commonThresholds} from '@deephorizon/shared'
export interface ResourceMeterBarProps {
    current: number;
    total: number;
    icon?: React.ReactNode;
    label?: string;
    showValues?: boolean;
    height?: string | number;
}

const getStatusColor = (percentage: number): string => {

    const criticalThreshold = commonThresholds?.critical ?? 20;
    const dangerThreshold = commonThresholds?.danger ?? 50;
    const warningThreshold = commonThresholds?.warning ?? 80;
    
    if (percentage > warningThreshold) return '#4ade80'; // Green (> 80%)
    if (percentage >= dangerThreshold) return '#facc15'; // Yellow (50% - 80%)
    if (percentage >= criticalThreshold) return '#f97316'; // Orange-red (20% - 50%)
    return '#ef4444';                       // Red (< 20%)
};

export const ResourceMeterBar: React.FC<ResourceMeterBarProps> = ({
    current,
    total,
    icon,
    label,
    showValues = true,
    height = 24,
}) => {
    const safeTotal = total > 0 ? total : 1;
    const percentage = Math.min(100, Math.max(0, (current / safeTotal) * 100));
    
    // Calculate how many of the 10 bars are filled
    const filledBarsCount = Math.round((percentage / 100) * 10);
    const activeColor = getStatusColor(percentage);

    return (
        <div style={{
            position: 'relative',
            width: '100%',
            height: typeof height === 'number' ? `${height}px` : height,
            flex: height === '100%' ? 1 : undefined,
            boxSizing: 'border-box',
        }}>
            {/* 1. Background Layer: 10 Non-Linear Scaled Vertical Bars */}
            <div
                style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    alignItems: 'flex-end',
                    gap: '3px',
                    height: '100%',
                    width: '100%',
                    zIndex: 0,
                }}
            >
                {Array.from({ length: 10 }).map((_, index) => {
                    const isFilled = index < filledBarsCount;
                    
                    // Non-linear exponential curve: starts flatter, curves steeply upward
                    const normalized = (index + 1) / 10;
                    const barHeightPercent = Math.round(Math.pow(normalized, 1.7) * 85 + 15);

                    return (
                        <div
                            key={index}
                            style={{
                                flex: 1,
                                height: `${barHeightPercent}%`,
                                backgroundColor: isFilled ? activeColor : 'var(--bar-empty-bg, rgba(128, 128, 128, 0.2))',
                                borderRadius: '1px',
                                transition: 'background-color 0.2s ease',
                            }}
                        />
                    );
                })}
            </div>

            {/* 2. Foreground Overlay */}
            <div style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '0 6px',
                zIndex: 1,
                pointerEvents: 'none',
            }}>
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    pointerEvents: 'auto',
                }}>
                    {icon && (
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: '18px',
                            height: '18px',
                            transform: 'scale(1.4)',
                            transformOrigin: 'bottom left',
                        }}>
                            {icon}
                        </div>
                    )}
                    {showValues && label && (
                        <span style={{ fontSize: '12px', fontWeight: 600, textShadow: '0 1px 2px rgba(0,0,0,0.2)', color: 'var(--color-text)' }}>
                            {label}
                        </span>
                    )}
                </div>

                {showValues && (
                    <span style={{
                        fontSize: '11px',
                        fontFamily: 'monospace',
                        opacity: 0.85,
                        textShadow: '0 1px 2px rgba(0,0,0,0.2)',
                        color: 'var(--color-text)',
                        pointerEvents: 'auto',
                    }}>
                        {current} / {total}
                    </span>
                )}
            </div>
        </div>
    );
};


export const FlatResourceMeterBar: React.FC<{
    current: number;
    total: number;
    height?: number | string;
}> = ({
    current,
    total,
    height = 24,
}) => {
    const safeTotal = total > 0 ? total : 1;
    const percentage = Math.min(100, Math.max(0, (current / safeTotal) * 100));
    const filledBarsCount = Math.round((percentage / 100) * 10);
    const activeColor = getStatusColor(percentage);

    return (
        <div
            style={{
                display: 'flex',
                alignItems: 'flex-end',
                gap: '3px',
                height: typeof height === 'number' ? `${height}px` : height,
                width: '100%',
                boxSizing: 'border-box',
            }}
        >
            {Array.from({ length: 10 }).map((_, index) => {
                const isFilled = index < filledBarsCount;
                return (
                    <div
                        key={index}
                        style={{
                            flex: 1,
                            height: '100%',
                            backgroundColor: isFilled ? activeColor : 'var(--bar-empty-bg, rgba(128, 128, 128, 0.2))',
                            borderRadius: '1px',
                            transition: 'background-color 0.2s ease',
                        }}
                    />
                );
            })}
        </div>
    );
};