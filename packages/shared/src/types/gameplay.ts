export interface HpThresholds {
    critical: number;
    danger: number;
    warning: number;
}
export const hpThresholds: HpThresholds = {
    critical: 20, // Corresponds to <= 20% (Red)
    danger: 50,   // Corresponds to <= 50% (Dark Orange)
    warning: 80,  // Corresponds to <= 80% (Yellow)
};

export const commonThresholds = hpThresholds
