
export interface SpeedLinesIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number | string;
  strokeWidth?: number | string;
  flipped?: boolean;
}

export const SpeedLinesIcon: React.FC<SpeedLinesIconProps> = ({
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
      {/* Staggered Speed / Motion Lines */}
      <path d="M 6 16 L 22 16" />
      <path d="M 6 24 L 30 24" />
      <path d="M 6 32 L 20 32" />

      {/* Side-view Solid Rudder / Vector Arrow */}
      <path
        d="M 28 12 L 42 24 L 28 36 L 34 24 Z"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  );
};


export interface SpeedPitotIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number | string;
  strokeWidth?: number | string;
  flipped?: boolean;
}

export const SpeedPitotIcon: React.FC<SpeedPitotIconProps> = ({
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
      
      {/* Hull Mounting Flange (Horizontal plate at top of canvas) */}
      <path d="M 14 12 L 34 12" />

      {/* Vertical Probe Shaft extending down into the water stream */}
      <path d="M 24 12 L 24 30" />

      {/* Forward-facing Pitot Head / Stagnation Tube */}
      <path d="M 24 26 L 38 26 L 42 30 L 38 34 L 24 34 Z" />

      {/* Solid Pressure Inlet Tip / Accent */}
      <path d="M 38 26 L 42 30 L 38 34 Z" fill="currentColor" stroke="none" />

      {/* Hydrodynamic Flow Lines passing the sensor */}
      <path d="M 10 38 C 18 36, 28 38, 38 36" />
    </svg>
  );
};