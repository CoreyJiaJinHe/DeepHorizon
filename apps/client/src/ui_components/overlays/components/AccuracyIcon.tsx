

export interface AccuracyIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number | string;
  strokeWidth?: number | string;
  flipped?: boolean;
}

/**
 * AccuracyIcon - Multiple concentric crosshair rings and targeting reticles 
 * for the naval UI stat icon suite.
 */
export const AccuracyIcon: React.FC<AccuracyIconProps> = ({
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
      {/* Outer Targeting Ring */}
      <circle cx="24" cy="24" r="18" />

      {/* Inner Concentric Ring */}
      <circle cx="24" cy="24" r="10" />

      {/* Center Solid Hit Point / Bullseye */}
      <circle cx="24" cy="24" r="2.5" fill="currentColor" stroke="none" />

      {/* Crosshair Ticks (Extending outward from outer ring) */}
      <path d="M 24 2 L 24 6" />
      <path d="M 24 42 L 24 46" />
      <path d="M 2 L 24 24" /> {/* Wait, let's make these clean orthogonal ticks */}
      
      {/* Corrected Orthogonal Ticks */}
      <path d="M 2 24 L 6 24" />
      <path d="M 42 24 L 46 24" />
    </svg>
  );
};
export default AccuracyIcon