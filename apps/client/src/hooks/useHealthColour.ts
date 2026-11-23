import { hpThresholds } from '@deephorizon/shared';

interface HealthColorResult {
    clampedHp: number;
    percentage: number;
    color: string;
}

export const getHealthColor = (
    currentHp?: number | null,
    maxHp?: number | null
): HealthColorResult => {
    const safeMaxHp = maxHp && maxHp > 0 ? maxHp : 0;
    const safeCurrentHp = currentHp ?? 0;
    const clampedHp = safeMaxHp > 0 ? Math.max(0, Math.min(safeCurrentHp, safeMaxHp)) : 0;
    const percentage = safeMaxHp > 0 ? (clampedHp / safeMaxHp) * 100 : 0;

    const criticalThreshold = hpThresholds?.critical ?? 20;
    const dangerThreshold = hpThresholds?.danger ?? 50;
    const warningThreshold = hpThresholds?.warning ?? 80;

    let color = '#22c55e'; // Green
    if (percentage <= criticalThreshold) {
        color = '#ef4444'; // Red
    } else if (percentage <= dangerThreshold) {
        color = '#ea580c'; // Dark Orange
    } else if (percentage <= warningThreshold) {
        color = '#eab308'; // Yellow
    }

    return {
        clampedHp,
        percentage,
        color,
    };
};