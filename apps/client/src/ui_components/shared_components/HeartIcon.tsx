import { useId, useMemo } from "react";

interface HeartIconProps extends React.SVGProps<SVGSVGElement> {
    size?: number;
    strokeWidth?: number;
    /** Vertical fill level from 0 (empty) to 100 (full). Default is 50. */
    lineY?: number;
    /** Color of the filled area. Defaults to 'currentColor'. */
    fillColor?: string;
}

export const HeartIcon: React.FC<HeartIconProps> = ({
    size = 50,
    strokeWidth = 2,
    lineY = 50,
    fillColor = 'currentColor',
    ...props
}) => {
    const clipId = useId();

    const heartPath =
        'M 24,41 C 16,34 4,24 4,14 C 4,8 8.5,4 14.5,4 C 18,4 21.5,6 24,9.5 C 26.5,6 30,4 33.5,4 C 39.5,4 44,8 44,14 C 44,24 32,34 24,41 Z';

    // Calculate line intersection coordinates and clipping rectangle
    const { lineCoords, clipRect } = useMemo(() => {
        // Inner heart Y bounds mapped to internal SVG coordinates (~11 to 35)
        const minY = 11;
        const maxY = 35;
        // Note: lineY = 100 means fully filled (line at top, Y = 11)
        // lineY = 0 means empty (line at bottom, Y = 35)
        const fillPercent = Math.min(Math.max(lineY, 0), 100);
        const targetY = maxY - ((maxY - minY) * fillPercent) / 100;

        // Numerical solver over parametric heart curve to find exact X boundary
        let bestT = 0;
        let minDiff = Infinity;

        for (let t = 0.05; t <= Math.PI - 0.05; t += 0.005) {
            const yRaw = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
            const svgY = 21.2 - 0.65 * yRaw;
            const diff = Math.abs(svgY - targetY);
            if (diff < minDiff) {
                minDiff = diff;
                bestT = t;
            }
        }

        const xRaw = 16 * Math.pow(Math.sin(bestT), 3);
        const halfWidth = 0.65 * xRaw;

        return {
            lineCoords: {
                x1: 24 - halfWidth,
                x2: 24 + halfWidth,
                y: targetY,
            },
            clipRect: {
                y: targetY,
                height: 48 - targetY,
            },
        };
    }, [lineY]);

    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 48 48"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            {...props}
        >
            <defs>
                {/* Clip region for the fill from lineY down to the bottom */}
                <clipPath id={clipId}>
                    <rect x="0" y={clipRect.y} width="48" height={clipRect.height} />
                </clipPath>
            </defs>

            {/* Outer Heart Outline */}
            <path d={heartPath} strokeWidth={strokeWidth} />

            {/* Inner Heart Fill (masked by clipPath) */}
            <g clipPath={`url(#${clipId})`}>
                <path
                    d={heartPath}
                    fill={fillColor}
                    stroke="none"
                    transform="translate(8.4, 8.4) scale(0.65)"
                />
            </g>

            {/* Inner Heart Outline */}
            <path
                d={heartPath}
                strokeWidth={strokeWidth / 0.65}
                transform="translate(8.4, 8.4) scale(0.65)"
            />

            {/* Horizontal Dividing Line */}
            {lineY > 0 && lineY < 100 && (
                <line
                    x1={lineCoords.x1}
                    y1={lineCoords.y}
                    x2={lineCoords.x2}
                    y2={lineCoords.y}
                    strokeWidth={strokeWidth}
                />
            )}
        </svg>
    );
};

export default HeartIcon;