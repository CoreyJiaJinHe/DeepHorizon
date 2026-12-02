import { useState } from "react";
import { getHealthColor } from "../../hooks/useHealthColour";
interface MoraleStarResult {
    status: 'high' | 'low' | 'neutral';
    count: number;
}

const calculateMoraleStars = (morale?: number | null): MoraleStarResult => {
    const threshold = 49;
    const pointsPerStar = 10; // Adjust to 10, 12, 15, etc. right here
    const maxStars = 6;

    if (morale == null || Number.isNaN(morale)) {
        return { status: 'neutral', count: 0 };
    }

    const clamped = Math.max(0, Math.min(100, morale));

    if (clamped > threshold) {
        const diff = clamped - threshold;
        const count = Math.min(maxStars, Math.max(1, Math.ceil(diff / pointsPerStar)));
        return { status: 'high', count };
    }

    if (clamped < threshold) {
        const diff = threshold - clamped;
        const count = Math.min(maxStars, Math.max(1, Math.ceil(diff / pointsPerStar)));
        return { status: 'low', count };
    }

    return { status: 'neutral', count: 0 };
};

interface FourPointStarProps {
    size?: number;
    fill: string;
    stroke?: string;
}

const FourPointStar: React.FC<FourPointStarProps> = ({
    size = 14,
    fill,
    stroke = 'rgba(15, 23, 42, 0.75)',
}) => (
    <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        style={{ display: 'block', flexShrink: 0 }}
        aria-hidden="true"
    >
        <path
            d="M12 1L14.9 9.1L23 12L14.9 14.9L12 23L9.1 14.9L1 12L9.1 9.1L12 1Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.25"
            strokeLinejoin="round"
        />
    </svg>
);

interface ShipImageContainerProps {
    imageUrl?: string | null;
    alt?: string;
    className?: string;
    imageClassName?: string;
    style?: React.CSSProperties;
    fallbackText?: string;
    fallbackStyle?: React.CSSProperties;
    fallbackTextStyle?: React.CSSProperties;
    morale?: number | null;
    starSize?: number;
    currentHp?: number | null;
    maxHp?: number | null;
}

export const ShipImageContainer: React.FC<ShipImageContainerProps> = ({
    imageUrl,
    alt = 'Ship',
    className,
    imageClassName,
    style,
    fallbackText = 'No Art',
    fallbackStyle,
    fallbackTextStyle,
    morale,
    starSize = 14,
    currentHp,
    maxHp,
}) => {
    const [imageError, setImageError] = useState(false);

    const { status, count } = calculateMoraleStars(morale);
    const starColor = status === 'high' ? '#facc15' : '#ef4444';

    const hasHpData = currentHp != null || maxHp != null;
    const { color: hpColor } = getHealthColor(currentHp, maxHp);
    const isDamaged = hasHpData && hpColor !== '#22c55e';

    // Ordered 1 -> 6 matching the reference diagram
    const starPositions: React.CSSProperties[] = [
        { top: '25%', left: '16%', transform: 'translate(-50%, -50%)' }, // 1
        { top: '25%', left: '72%', transform: 'translate(-50%, -50%)' }, // 2
        { top: '72%', left: '28%', transform: 'translate(-50%, -50%)' }, // 3
        { top: '48%', left: '90%', transform: 'translate(-50%, -50%)' }, // 4
        { top: '40%', left: '38%', transform: 'translate(-50%, -50%)' }, // 5
        { top: '70%', left: '72%', transform: 'translate(-50%, -50%)' }, // 6
    ];

    return (
        <div
            className={className}
            style={{
                height: '100%',
                width: '100%',
                position: 'relative',
                borderRadius: '6px',
                overflow: 'hidden',
                backgroundColor: 'var(--bg-main, white)',
                border: '1px solid var(--modal-backdrop-bg, black)',
                boxSizing: 'border-box',
                ...style,
            }}
        >
            {imageUrl && !imageError ? (
                <>
                    <img
                        key={imageUrl}
                        src={imageUrl}
                        alt={alt}
                        onError={() => setImageError(true)}
                        className={imageClassName}
                        style={{
                            position: 'absolute',
                            top: 0,
                            left: 0,
                            width: '100%',
                            height: '100%',
                            objectFit: 'cover',
                            objectPosition: 'top center',
                        }}
                    />
                    <div
                        style={{
                            position: 'absolute',
                            bottom: 0,
                            left: 0,
                            right: 0,
                            height: '35%',
                            background:
                                'linear-gradient(to top, var(--modal-dialog-text, rgba(15, 23, 42, 0.85)) 0%, transparent 100%)',
                            pointerEvents: 'none',
                        }}
                    />
                </>
            ) : (
                <div
                    style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        height: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: 'var(--ship-image-container-fallback-bg, rgba(15, 23, 42, 0.08))',
                        backgroundImage:
                            'radial-gradient(var(--ship-image-container-fallback-dots, var(--color-text)) 1px, transparent 1px)',
                        backgroundSize: '12px 12px',
                        color: 'var(--modal-dialog-text, #64748b)',
                        ...fallbackStyle,
                    }}
                >
                    <span
                        style={{
                            fontSize: '1rem',
                            fontWeight: '500',
                            textTransform: 'uppercase',
                            letterSpacing: '0.05em',
                            ...fallbackTextStyle,
                        }}
                    >
                        {fallbackText}
                    </span>
                </div>
            )}

            {/* Inner Damaged Health Vignette/Shadow */}
            {isDamaged && (
                <div
                    style={{
                        position: 'absolute',
                        inset: 0,
                        borderRadius: 'inherit',
                        boxShadow: `inset 0 0 18px 4px ${hpColor}`,
                        pointerEvents: 'none',
                        zIndex: 1,
                    }}
                />
            )}

            {(status === 'high' || status === 'low') &&
                count > 0 &&
                Array.from({ length: count }, (_, idx) => {
                    const positionIndex =
                        status === 'low'
                            ? starPositions.length - 1 - idx
                            : idx;

                    return (
                        <div
                            key={`morale-star-${idx}`}
                            style={{
                                position: 'absolute',
                                pointerEvents: 'none',
                                zIndex: 2,
                                ...starPositions[positionIndex % starPositions.length],
                            }}
                        >
                            <FourPointStar size={starSize} fill={starColor} />
                        </div>
                    );
                })}
        </div>
    );
};