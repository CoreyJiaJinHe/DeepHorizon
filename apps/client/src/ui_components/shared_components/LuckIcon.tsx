
export interface LuckIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number ;
  strokeWidth?: number ;
  flipped?: boolean;
}

/**
 * LuckIcon - Mathematically exact isometric 3D die (Top: 6, Left: 2, Right: 3).
 * Fits strictly within 48x48 viewBox with a 36px active height (y: 6 to 42).
 */
export const LuckIcon: React.FC<LuckIconProps> = ({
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
    >
      {/* Outer Isometric Hexagon Bounds */}
      <path d="M 24 6 L 39.6 15 L 39.6 33 L 24 42 L 8.4 33 L 8.4 15 Z" />

      {/* Internal Isometric Y-Junction (Center: 24, 24) */}
      <path d="M 24 24 L 24 42" />
      <path d="M 24 24 L 8.4 15" />
      <path d="M 24 24 L 39.6 15" />

      {/* TOP FACE: 6 Pips (Aligned to isometric grid axes) */}
      <circle cx="24" cy="10.5" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="20.1" cy="12.75" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="16.2" cy="15" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="31.8" cy="15" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="27.9" cy="17.25" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="24" cy="19.5" r="1.5" fill="currentColor" stroke="none" />

      
      {/* LEFT FACE: 2 Pips (Top-left to down-right diagonal) */}
      <circle cx="12.3" cy="21.75" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="20.1" cy="35.25" r="1.5" fill="currentColor" stroke="none" />


      {/* RIGHT FACE: 3 Pips */}
      <circle cx="27.9" cy="35.25" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="31.8" cy="28.5" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="35.7" cy="21.75" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
};

export default LuckIcon