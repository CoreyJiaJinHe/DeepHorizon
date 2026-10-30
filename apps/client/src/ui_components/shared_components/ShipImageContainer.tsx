import { useState } from "react";

interface ShipImageContainerProps {
    imageUrl?: string | null;
    alt?: string;
    className?: string;
    imageClassName?: string;
    style?: React.CSSProperties;
    fallbackText?: string;
    fallbackStyle?: React.CSSProperties;
    fallbackTextStyle?: React.CSSProperties;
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
}) => {
    const [imageError, setImageError] = useState(false);

    return (
        <div
            className={className}
            style={{
                height: '100%',
                width: "100%",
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
                    {/* Bottom Gradient Overlay */}
                    <div
                        style={{
                            position: 'absolute',
                            bottom: 0,
                            left: 0,
                            right: 0,
                            height: '35%',
                            background: 'linear-gradient(to top, var(--modal-dialog-text, rgba(15, 23, 42, 0.85)) 0%, transparent 100%)',
                            pointerEvents: 'none',
                        }}
                    />
                </>
            ) : (
                /* Full-Bleed Fallback Placeholder */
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
                        backgroundColor: 'var(--ship-fallback-bg, rgba(15, 23, 42, 0.08))',
                        backgroundImage: 'radial-gradient(var(--ship-fallback-dots, var(--color-text)) 1px, transparent 1px)',
                        backgroundSize: '12px 12px',
                        color: 'var(--modal-dialog-text, #64748b)',
                        ...fallbackStyle,
                    }}
                >
                    <span style={{ 
                        fontSize: '1rem', 
                        fontWeight: '500', 
                        textTransform: 'uppercase', 
                        letterSpacing: '0.05em',
                        ...fallbackTextStyle,
                    }}>
                        {fallbackText}
                    </span>
                </div>
            )}
        </div>
    );
};