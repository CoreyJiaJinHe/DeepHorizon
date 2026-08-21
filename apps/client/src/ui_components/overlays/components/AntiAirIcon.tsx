
import React from 'react';
export interface AntiAirIconProps extends React.SVGProps<SVGSVGElement> {
    size?: number;
    strokeWidth?: number;
    flipped?: boolean;
}

export const AntiAirIcon: React.FC<AntiAirIconProps> = ({
    size = 50,
    strokeWidth = 2,
    flipped = false,
    ...props
}) => {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 48 48"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{
                transform: flipped ? 'scaleX(-1)' : undefined,
                transformOrigin: 'center',
            }}
            {...props}
        >
            {/* 1. SINGLE UNIFIED SILHOUETTE OUTLINE */}
            {/* Traces: Bottom-left -> Housing Front -> Barrel Top/Muzzle/Bottom -> Breech -> Crank Shaft -> T-Bar Handle -> Rear Base -> Deck -> Z */}
            {/* SINGLE CONTINUOUS OUTLINE FOR THE ENTIRE ICON */}
            <path
                d={
                    'M 18,42 ' +          // Sharp bottom-left corner
                    'L 18,23.5 ' +        // Vertical front wall meeting lower barrel root
                    'L 8.5,12.5 ' +       // Bottom edge of primary barrel
                    'L 10.2,10.2 ' +      // Muzzle face
                    'L 21.5,19.2 ' +      // Top edge of primary barrel meeting housing roof
                    'L 28,20 ' +          // Upper roof of housing
                    'L 29.5,25.2 ' +      // Rear housing wall down to top of crank shaft
                    'L 33,26.5 ' +        // Out along top of crank shaft
                    'L 33,24 ' +          // Up to top tip of T-bar handle
                    'L 35,24 ' +          // Across top of T-bar handle
                    'L 35,32 ' +          // Down right edge of T-bar handle
                    'L 33,32 ' +          // Across bottom of T-bar handle
                    'L 33,28.5 ' +        // Up to bottom of crank shaft
                    'L 29,28 ' +          // Back along bottom of shaft to housing wall
                    'L 27,37 ' +          // Sloped right base shoulder
                    'L 30,37 ' +          // Right flange step
                    'Q 41,37 41,40 ' +    // Curve to vertical right edge
                    'L 41,42 ' +          // Vertical drop to right deck corner
                    'Z'                   // Base closure along bottom baseline
                }
                strokeWidth={strokeWidth}
            />

            {/* 2. HOLLOW SECONDARY BARREL (Closed 2D outline on underside) */}
            <path
                d={
                    'M 18,23.5 ' +        // Shared upper edge (primary underbarrel)
                    'L 8.5,12.5 ' +       // Upper muzzle corner
                    'L 6.8,16.8 ' +       // Extended muzzle face (gives thick 2D volume)
                    'L 18,29.8 ' +        // Parallel lower edge running back flush to housing wall (x=18)
                    'Z'                   // Closes vertically along housing wall
                }
                strokeWidth={strokeWidth}
            />
            {/* 3. SOLID FILLED PRIMARY MUZZLE CAP */}
            <path
                d={
                    'M 8.5,12.5 ' +       // Primary bottom muzzle corner
                    'L 10.2,10.2 ' +      // Primary top muzzle corner
                    'L 14.2,13.4 ' +      // Extended depth back along top barrel edge
                    'L 12.5,15.7 ' +      // Extended depth back along bottom barrel edge
                    'Z'
                }
                fill="currentColor"
                stroke="none"
            />

            {/* 4. SOLID FILLED SECONDARY MUZZLE CAP */}
            <path
                d={
                    'M 6.8,16.8 ' +       // Secondary bottom muzzle corner
                    'L 8.5,12.5 ' +       // Secondary top muzzle corner
                    'L 12.5,15.7 ' +      // Extended depth back along shared edge
                    'L 10.8,20.0 ' +      // Extended depth back along lower barrel edge
                    'Z'
                }
                fill="currentColor"
                stroke="none"
            />
        </svg>
    );
};
