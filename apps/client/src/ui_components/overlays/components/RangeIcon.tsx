
export interface ShipIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
  strokeWidth?: number;
  flipped?: boolean;
}


export const RangeIcon: React.FC<ShipIconProps> = ({
  size = 50,
  strokeWidth = 2,
  flipped = false,
  ...props
}) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{
        transform: flipped ? 'scaleX(-1)' : undefined,
        transformOrigin: 'center',
      }}
      {...props}
    > {/* 1. COMPACT NAVAL TURRET (Scaled and anchored to exact bounds X=4, Y=42) */}
      <g fill="currentColor" stroke="none">
        {/* Gun Barrel (Mathematically aligned to the new parabola's -71.6° tangent) */}
        <path d="M 9.1,31.7 L 10.6,27.2 L 12.5,27.8 L 11,32.3 Z" />
        {/* Compact Armored Turret Housing */}
        <path d="M 4,42 L 4,37 L 7,34 L 11,34 L 13,38 L 13,42 Z" />
      </g>

      {/* 2 & 3. MUZZLE FLASH */}
      {/* Shifted to the new gap between barrel tip and arc, rotated exactly -71.6° */}
      <g transform="translate(11.75, 26.75) rotate(-71.6)" strokeWidth={1}>
        {/* Forward & Back Blast */}
        <path d="M -1,0 L 2.5,0" />
        {/* Side Blast */}
        <path d="M 0,-1.5 L 0,1.5" />
        {/* Diagonal Flares */}
        <path d="M 0,0 L 1.5,-1 M 0,0 L 1.5,1" />
      </g>

      {/* 4 & 5. ADJUSTED BALLISTIC PARABOLA */}
      {/* 
        - Start: (12, 26)
        - Control Point: (26, -16) 
        - End: (40, 34)
        - Apex physically reaches ~Y=6.8, fully utilizing the upper bounding box.
      */}
      <path
        d="M 12,26 Q 26,-16 40,34"
        strokeWidth={1}
        strokeDasharray="2 4"
      />

      {/* TARGET RETICLE (Floating) */}
      {/* Shifted center to X=40. With r=4, right edge is exactly X=44 */}
      <g transform="translate(40, 34)" strokeWidth={1}>
        <circle cx="0" cy="0" r="4" />
        <path d="M -2 0 L 2 0 M 0 -2 L 0 2" />
      </g>
    </svg>
  );
};

export default RangeIcon