

export interface LosIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
  strokeWidth?: number;
  flipped?: boolean;
}

/**
 * LosRangefinderIcon - Pedestal-mounted naval optics with solid circular lens accents.
 */
export const LosRangefinderIcon: React.FC<LosIconProps> = ({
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
      {/* Grounded Base / Pedestal */}
      <path d="M 12 40 L 36 40" />
      <path d="M 24 33 L 24 40" />
      <path d="M 18 33 L 30 33 L 26 27 L 22 27 Z" />

      {/* Main Rangefinder Housing */}
      <path d="M 10 17 L 38 17 L 38 27 L 10 27 Z" />
      <path d="M 18 17 L 20 12 L 28 12 L 30 17" />

      {/* Solid Lens Endpoints */}
      <circle cx="10" cy="22" r="4" fill="currentColor" stroke="none" />
      <circle cx="38" cy="22" r="4" fill="currentColor" stroke="none" />
      <circle cx="10" cy="22" r="6" />
      <circle cx="38" cy="22" r="6" />

      {/* Sight Window Accent */}
      <rect x="21" y="19" width="6" height="6" rx="1" fill="currentColor" stroke="none" />
    </svg>
  );
};

/**
 * LosPeriscopeIcon - Circular target reticle framing a high-contrast eye pupil.
 */
export const LosPeriscopeIcon: React.FC<LosIconProps> = ({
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
      
      {/* Outer Periscope Scope Ring */}
      <circle cx="24" cy="24" r="18" />

      {/* Cardinal Scope Reticle Ticks */}
      <path d="M 24,6 L 24,11" />
      <path d="M 24,37 L 24,42" />
      <path d="M 6,24 L 11,24" />
      <path d="M 37,24 L 42,24" />

      {/* Stylized Eye Frame */}
      <path d="M 11,24 C 15,16 33,16 37,24 C 33,32 15,32 11,24 Z" />

      {/* Iris Outline */}
      <circle cx="24" cy="24" r="5.5" />

      {/* High-Contrast Solid Pupil with Catchlight Notch */}
      <path
        d="M 24,20.5 C 22,20.5 20.5,22 20.5,24 C 20.5,26 22,27.5 24,27.5 C 26,27.5 27.5,26 27.5,24 C 27.5,23.3 27.3,22.6 26.9,22 C 26.5,22.5 25.8,22.8 25,22.8 C 23.7,22.8 22.8,21.9 22.8,20.6 C 23.2,20.5 23.6,20.5 24,20.5 Z"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  );
};