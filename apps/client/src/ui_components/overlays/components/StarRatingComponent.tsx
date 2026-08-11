
interface StarRatingProps {
    rating: number; // Star rating (0 to 5)
    size?: number;   // Size of each star in pixels (default 20px)
}

export const StarRating: React.FC<StarRatingProps> = ({ rating, size = 20 }) => {
    // Clamp rating between 0 and 5
    const count = Math.max(0, Math.min(Math.floor(rating), 5));

    // If 0 stars, display 1 hollow star
    if (count === 0) {
        return (
            <div style={{ display: 'inline-flex', gap: '2px', alignItems: 'center' }}>
                <svg
                    width={size}
                    height={size}
                    viewBox="0 0 24 24"
                    style={{ filter: 'drop-shadow(0px 1px 2px rgba(0, 0, 0, 0.2))' }}
                >
                    <path
                        d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"
                        fill="none"
                        stroke="#94a3b8"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </svg>
            </div>
        );
    }

    // Tier color themes
    const getTheme = (val: number) => {
        switch (val) {
            case 1:
                return {
                    id: 'tier-bronze',
                    stop1: '#78350f', // Dull dark bronze
                    stop2: '#d97706', // Light bronze highlight
                    stroke: '#451a03',
                };
            case 2:
                return {
                    id: 'tier-silver',
                    stop1: '#64748b', // Dark silver
                    stop2: '#f1f5f9', // Bright silver highlight
                    stroke: '#334155',
                };
            case 3:
                return {
                    id: 'tier-gold',
                    stop1: '#d97706', // Warm gold base
                    stop2: '#fef08a', // Bright gold highlight
                    stroke: '#92400e',
                };
            case 4:
                return {
                    id: 'tier-blue-diamond',
                    stop1: '#0284c7', // Deep ocean sapphire
                    stop2: '#7dd3fc', // Electric ice-blue sparkle
                    stroke: '#0369a1',
                };
            case 5:
            default:
                return {
                    id: 'tier-rainbow',
                    isRainbow: true,
                    stroke: '#8b5cf6',
                };
        }
    };

    const theme = getTheme(count);

    return (
        <div style={{ display: 'inline-flex', gap: '3px', alignItems: 'center' }}>
            {Array.from({ length: count }).map((_, index) => (
                <svg
                    key={index}
                    width={size}
                    height={size}
                    viewBox="0 0 24 24"
                    style={{ filter: 'drop-shadow(0px 2px 3px rgba(0, 0, 0, 0.3))' }}
                >
                    <defs>
                        {theme.isRainbow ? (
                            <linearGradient id={`star-rainbow-grad-${index}`} x1="0%" y1="0%" x2="100%" y2="100%">
                                <stop offset="0%" stopColor="#ef4444" />
                                <stop offset="25%" stopColor="#f59e0b" />
                                <stop offset="50%" stopColor="#10b981" />
                                <stop offset="75%" stopColor="#3b82f6" />
                                <stop offset="100%" stopColor="#8b5cf6" />
                            </linearGradient>
                        ) : (
                            <linearGradient id={`${theme.id}-${index}`} x1="0%" y1="0%" x2="100%" y2="100%">
                                <stop offset="0%" stopColor={theme.stop1} />
                                <stop offset="60%" stopColor={theme.stop2} />
                                <stop offset="100%" stopColor={theme.stop1} />
                            </linearGradient>
                        )}
                    </defs>

                    <path
                        d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"
                        fill={theme.isRainbow ? `url(#star-rainbow-grad-${index})` : `url(#${theme.id}-${index})`}
                        stroke={theme.stroke}
                        strokeWidth="1.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </svg>
            ))}
        </div>
    );
};