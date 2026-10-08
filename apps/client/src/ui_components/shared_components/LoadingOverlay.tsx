import React from 'react';

interface LoadingOverlayProps {
    /** Controls whether the overlay is visible */
    isLoading: boolean;
    /** Optional border radius to match parent container rounded corners */
    borderRadius?: string | number;
    /** Size of the spinner in pixels (default: 28) */
    spinnerSize?: number;
    /** Background overlay color (default: rgba(0, 0, 0, 0.4)) */
    backgroundColor?: string;
    /** Z-index level (default: 10) */
    zIndex?: number;
}

export const LoadingOverlay: React.FC<LoadingOverlayProps> = ({
    isLoading,
    borderRadius = '6px',
    spinnerSize = 28,
    backgroundColor = 'rgba(0, 0, 0, 0.4)',
    zIndex = 10,
}) => {
    if (!isLoading) return null;

    return (
        <div
            style={{
                position: 'absolute',
                inset: 0,
                backgroundColor,
                backdropFilter: 'blur(2px)',
                WebkitBackdropFilter: 'blur(2px)',
                borderRadius,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex,
                boxSizing: 'border-box',
            }}
        >
            {/* Self-contained animated SVG Spinner */}
            <svg
                width={spinnerSize}
                height={spinnerSize}
                viewBox="0 0 38 38"
                xmlns="http://www.w3.org/2000/svg"
                style={{ display: 'block' }}
            >
                <g fill="none" fillRule="evenodd">
                    <g transform="translate(2 2)" strokeWidth="3.5">
                        {/* Background track circle */}
                        <circle stroke="rgba(255, 255, 255, 0.3)" cx="17" cy="17" r="17" />
                        {/* Active spinning arc */}
                        <path
                            d="M34 17c0-9.389-7.611-17-17-17"
                            stroke="#ffffff"
                            strokeLinecap="round"
                        >
                            <animateTransform
                                attributeName="transform"
                                type="rotate"
                                from="0 17 17"
                                to="360 17 17"
                                dur="0.8s"
                                repeatCount="indefinite"
                            />
                        </path>
                    </g>
                </g>
            </svg>
        </div>
    );
};