
/* -------------------------------------------------------------------------- */
/*                        Horizontal Fleet Wheel Component                     */
/* -------------------------------------------------------------------------- */

import { useRef, useState, useEffect } from "react";
const TOTAL_FLEETS = 10;

interface HorizontalFleetSelectorWheelProps {
    selectedFleet: number; // 1-indexed (1 to 10)
    unlockedCount: number; // Fleets <= unlockedCount are available
    onSelectFleet: (fleetNum: number) => void;
    allowAlternateView?: boolean; // Optional prop defaulting to false
}

export const HorizontalFleetSelectorWheel: React.FC<HorizontalFleetSelectorWheelProps> = ({
    selectedFleet,
    unlockedCount,
    onSelectFleet,
    allowAlternateView = false,
}) => {
    const wheelRef = useRef<HTMLDivElement>(null);

    // Track the leftmost visible item (ranges from 1 to 8 so 3 items always fit)
    const [windowStart, setWindowStart] = useState<number>(1);

    // Sync window if selectedFleet changes externally
    useEffect(() => {
        setWindowStart(() => {
            const maxAllowedFleet = allowAlternateView ? unlockedCount + 1 : unlockedCount;
            const targetFleet = Math.min(selectedFleet, maxAllowedFleet);

            // Left boundary: Fleet 1 stays on the left
            if (targetFleet <= 1) {
                return 1;
            }
            // Right boundary: Last fleet stays on the right
            if (targetFleet >= TOTAL_FLEETS) {
                return TOTAL_FLEETS - 2;
            }
            // Center position: Keep selectedFleet in the middle slot (index 1)
            return targetFleet - 1;
        });
    }, [selectedFleet, allowAlternateView]);

    // Handle scroll wheel events to shift both the active fleet and the window
    useEffect(() => {
        const element = wheelRef.current;
        if (!element) return;

        let accumDelta = 0;
        const SENSITIVITY_THRESHOLD = 40;

        const handleNativeWheel = (e: WheelEvent) => {
            e.preventDefault();
            accumDelta += e.deltaY;

            if (Math.abs(accumDelta) >= SENSITIVITY_THRESHOLD) {
                const maxAllowedFleet = allowAlternateView ? unlockedCount + 1 : unlockedCount;

                if (accumDelta > 0) {
                    // SCROLL DOWN / RIGHT
                    // 1. Shift the active fleet selection if within unlocked bounds
                    if (selectedFleet < maxAllowedFleet) {
                        onSelectFleet(selectedFleet + 1);
                    }
                    // 2. Allow the visual wheel to continue scrolling up to the end
                    setWindowStart((prev) => Math.min(prev + 1, TOTAL_FLEETS - 2));
                } else {
                    // SCROLL UP / LEFT
                    // 1. Shift the active fleet selection if above 1
                    if (selectedFleet > 1) {
                        onSelectFleet(selectedFleet - 1);
                    }
                    // 2. Allow the visual wheel to scroll back toward the start
                    setWindowStart((prev) => Math.max(prev - 1, 1));
                }
                accumDelta = 0;
            }
        };

        element.addEventListener('wheel', handleNativeWheel, { passive: false });

        return () => {
            element.removeEventListener('wheel', handleNativeWheel);
        };
    }, [selectedFleet, allowAlternateView, onSelectFleet]);

    const visibleFleets = [windowStart, windowStart + 1, windowStart + 2];

    const canScrollLeft = windowStart > 1;
    const canScrollRight = windowStart < TOTAL_FLEETS - 2;

    const handleStepLeft = () => {
        if (canScrollLeft) {
            setWindowStart((prev) => Math.max(prev - 1, 1));
            if (selectedFleet > 1) {
                onSelectFleet(selectedFleet - 1);
            }
        }
    };

    const handleStepRight = () => {
        if (canScrollRight) {
            setWindowStart((prev) => Math.min(prev + 1, TOTAL_FLEETS - 2));
            const maxAllowedFleet = allowAlternateView ? unlockedCount + 1 : unlockedCount;
            if (selectedFleet < maxAllowedFleet) {
                onSelectFleet(selectedFleet + 1);
            }
        }
    };

    return (
        <div
            ref={wheelRef}
            style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '16px',
                padding: '12px 24px',
                background: 'rgba(15, 23, 42, 0.05)',
                borderRadius: '32px',
                userSelect: 'none',
                cursor: 'ns-resize',
                margin: '8px 0',
                perspective: '400px', // Establishes 3D space for the wheel effect
                touchAction: 'none'
            }}
        >
            {/* Left End-Cap Indicator */}
            <button
                onClick={handleStepLeft}
                disabled={!canScrollLeft}
                aria-label={canScrollLeft ? "Scroll Left" : "Start of Fleets"}
                style={{
                    background: 'none',
                    border: 'none',
                    color: canScrollLeft ? '#3b82f6' : '#94a3b8',
                    cursor: canScrollLeft ? 'pointer' : 'default',
                    padding: '0 4px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: canScrollLeft ? 1 : 0.5
                }}
            >
                {canScrollLeft ? (
                    <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M15 18l-6-6 6-6" />
                    </svg>
                ) : (
                    <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
                        <line x1="12" y1="5" x2="12" y2="19" />
                    </svg>
                )}
            </button>
            {/* 3D Wheel Items */}
            <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '12px',
                transformStyle: 'preserve-3d'
            }}>
                {visibleFleets.map((fleetNum, index) => {
                    const isActive = fleetNum === selectedFleet;
                    const isUnlocked = fleetNum <= unlockedCount;

                    // Compute 3D wheel transforms based on whether the item is active
                    let transformStyle = isActive
                        ? 'rotateY(0deg) translateZ(15px) scale(1)'
                        : index === 0
                            ? 'rotateY(25deg) translateZ(0px) scale(0.88)'
                            : index === 2
                                ? 'rotateY(-25deg) translateZ(0px) scale(0.88)'
                                : 'rotateY(0deg) translateZ(0px) scale(0.88)';

                    return (
                        <button
                            key={fleetNum}
                            disabled={!isUnlocked}
                            onClick={() => isUnlocked && onSelectFleet(fleetNum)}
                            style={{
                                position: 'relative',
                                zIndex: isActive ? 2 : 1,
                                width: '44px',
                                height: '44px',
                                borderRadius: '50%',
                                border: isActive ? '2px solid #2563eb' : '1px solid #cbd5e1',
                                backgroundColor: isActive
                                    ? '#2563eb'
                                    : isUnlocked
                                        ? '#ffffff'
                                        : '#e2e8f0',
                                color: isActive
                                    ? '#ffffff'
                                    : isUnlocked
                                        ? '#0f172a'
                                        : '#94a3b8',
                                opacity: isUnlocked ? (isActive ? 1 : 0.85) : 0.4,
                                cursor: isUnlocked ? 'pointer' : 'not-allowed',
                                fontWeight: isActive ? '700' : '500',
                                fontSize: '0.95rem',
                                transform: transformStyle,
                                transition: 'transform 0.25s ease-out, background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease, opacity 0.2s ease',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0
                            }}
                        >
                            {fleetNum}
                        </button>
                    );
                })}
            </div>


            {/* Right End-Cap Indicator */}
            <button
                onClick={handleStepRight}
                disabled={!canScrollRight}
                aria-label={canScrollRight ? "Scroll Right" : "End of Fleets"}
                style={{
                    background: 'none',
                    border: 'none',
                    color: canScrollRight ? '#3b82f6' : '#94a3b8',
                    cursor: canScrollRight ? 'pointer' : 'default',
                    padding: '0 4px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: canScrollRight ? 1 : 0.5
                }}
            >
                {canScrollRight ? (
                    <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M9 18l6-6-6-6" />
                    </svg>
                ) : (
                    <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
                        <line x1="12" y1="5" x2="12" y2="19" />
                    </svg>
                )}
            </button>
        </div>
    );
};


