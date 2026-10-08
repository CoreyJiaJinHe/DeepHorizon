import React from 'react';
import {commonThresholds} from '@deephorizon/shared'
export interface ResourceMeterBarProps {
    current: number;
    total: number;
    icon?: React.ReactNode;
    label?: string;
    showValues?: boolean;
    height?: number;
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
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', width: '100%' }}>
            {/* Top Bar: Icon & Label (Left), Current / Total Values (Right) */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    {icon && (
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '16px', height: '16px' }}>
                            {icon}
                        </div>
                    )}
                    {showValues && label && <span style={{ fontSize: '12px', fontWeight: 600 }}>{label}</span>}
                </div>

                {showValues && (
                    <span style={{ fontSize: '11px', fontFamily: 'monospace', opacity: 0.85 }}>
                        {current} / {total}
                    </span>
                )}
            </div>

            {/* 10 Scaled Vertical Bars */}
            <div
                style={{
                    display: 'flex',
                    alignItems: 'flex-end',
                    gap: '3px',
                    height: `${height}px`,
                    width: '100%',
                }}
            >
                {Array.from({ length: 10 }).map((_, index) => {
                    const isFilled = index < filledBarsCount;
                    // Increasing height percentage from 10% (first bar) to 100% (tenth bar)
                    const barHeightPercent = ((index + 1) / 10) * 100;

                    return (
                        <div
                            key={index}
                            style={{
                                flex: 1,
                                height: `${barHeightPercent}%`,
                                backgroundColor: isFilled ? activeColor : 'rgba(255, 255, 255, 0.12)',
                                borderRadius: '1px',
                                transition: 'background-color 0.2s ease',
                            }}
                        />
                    );
                })}
            </div>
        </div>
    );
};