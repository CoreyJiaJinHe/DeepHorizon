import styles from './ExpBar.module.css'
interface ExpBarProps {
    level: number | string;
    currentExp: number | string | bigint;
    requiredExp?: number | string | bigint;
    maxLevel?: number;
    height?: number;
    showValues?: boolean; // Controls numeric display
    className?: string;
}

function toNumber(val: number | string | bigint | undefined | null, fallback = 0): number {
    if (val === undefined || val === null) return fallback;
    const parsed = Number(val);
    return Number.isNaN(parsed) ? fallback : parsed;
}

export function ExpBar({
    level: rawLevel,
    currentExp: rawCurrentExp,
    requiredExp: rawRequiredExp,
    maxLevel = 150,
    height = 10,
    showValues = true,
    className,
}: ExpBarProps) {
    const level = toNumber(rawLevel, 1);
    const currentExp = toNumber(rawCurrentExp, 0);
    const isMaxLevel = level >= maxLevel;

    const targetExp = rawRequiredExp !== undefined
        ? toNumber(rawRequiredExp, 0)
        : (isMaxLevel ? 0 : 100 + level * 20);

    const progressPercent = isMaxLevel || targetExp === 0
        ? 100
        : Math.min(100, Math.max(0, (currentExp / targetExp) * 100));

    return (
        <div className={`${styles.ExpBarContainer} ${className || ''}`}>
            <div className={styles.ExpBarLabelGroup}>
                <span className={styles.ExpBarTitle}>EXP</span>
                {showValues && (
                    <span className={styles.ExpBarValueText}>
                        {isMaxLevel ? (
                            'MAX'
                        ) : (
                            `${currentExp.toLocaleString()} / ${targetExp.toLocaleString()}`
                        )}
                    </span>
                )}
            </div>

            <div className={styles.ExpBarTrack} style={{ height: `${height}px` }}>
                <div
                    className={styles.ExpBarFill}
                    style={{ width: `${progressPercent}%` }}
                />
            </div>
        </div>
    );
}