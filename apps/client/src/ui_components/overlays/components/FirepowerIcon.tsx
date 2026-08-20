
interface FirepowerIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
  strokeWidth?: number;  
  /** Flips the turret horizontally so the barrel points left instead of right. */
  flipped?: boolean;
}

export const FirepowerIcon: React.FC<FirepowerIconProps> = ({
  size = 50,
  strokeWidth = 2,
  flipped = true,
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
      {/* Filled Barbette Base Ring (y: 35 to 42) */}
      <rect
        x="4"
        y="35"
        width="32"
        height="7"
        fill="currentColor"
        strokeWidth={strokeWidth}
      />

      {/* Main Turret Housing & Single Barrel (y: 6 to 35) */}
      <path
        d={
          'M 7,35 ' +      // Start: Rear base connection
          'L 7,12 ' +      // Rear Wall: Vertical line straight up
          'Q 7,6 13,6 ' +  // Rear Roof Curve: Smooth corner to flat roof
          'L 28,6 ' +      // Flat Roof: Horizontal top edge
          'L 31,18 ' +     // Upper Mantlet: Slopes down/forward to top of barrel
          'L 44,18 ' +     // Barrel Top: Horizontal line out to muzzle
          'L 44,26 ' +     // Muzzle Tip: Vertical barrel end
          'L 31,26 ' +     // Barrel Bottom: Horizontal return to turret face
          'L 34,35 ' +     // Lower Mantlet: Slopes forward to front base
          'Z'              // Close path along base to (7,35)
        }
        strokeWidth={strokeWidth}
      />
    </svg>
  );
};

export default FirepowerIcon;
