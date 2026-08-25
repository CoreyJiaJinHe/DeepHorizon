
export interface ShipIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
  strokeWidth?: number;
  flipped?: boolean;
}


export const SpeedLinesIcon: React.FC<ShipIconProps> = ({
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

/**
 * LosRangefinderIcon - Pedestal-mounted naval optics with solid circular lens accents.
 */
export const LosRangefinderIcon: React.FC<ShipIconProps> = ({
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
export const LosPeriscopeIcon: React.FC<ShipIconProps> = ({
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

export const AswDepthChargeIcon: React.FC<ShipIconProps> = ({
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
      {/* 1. VERTICAL DROP MOTION LINES */}
      <g strokeWidth={strokeWidth}>
        <line x1="16" y1="6" x2="16" y2="18" />
        <line x1="24" y1="6" x2="24" y2="14" />
        <line x1="32" y1="6" x2="32" y2="18" />
      </g>

      {/* 2. SOLID 3D CYLINDER DEPTH CHARGE (Slightly smaller & centered) */}
      <g>
        {/* Cylindrical Main Body */}
        <path
          d={
            'M 17,20 ' +
            'L 17,32 ' +
            'A 7 3 0 0 0 31,32 ' +
            'L 31,20 ' +
            'Z'
          }
          fill="currentColor"
          stroke="none"
        />

        {/* Top Rim Ellipse (Creates 3D perspective volume) */}
        <ellipse cx="24" cy="20" rx="7" ry="3" fill="currentColor" stroke="none" />

        {/* Ribbed Band Cutout Lines */}
        <line x1="17" y1="24" x2="31" y2="24" stroke="var(--bg-color, #0d1117)" strokeWidth="1.5" />
        <line x1="17" y1="28" x2="31" y2="28" stroke="var(--bg-color, #0d1117)" strokeWidth="1.5" />
      </g>

      {/* 3. WATER CAVITATION SHOCKWAVES */}
      <g strokeWidth={strokeWidth}>
        <path d="M 10,36 C 13,40 17,42 20,42" />
        <path d="M 38,36 C 35,40 31,42 28,42" />
      </g>
    </svg>
  );
};

export const AswReticleIcon: React.FC<ShipIconProps> = ({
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
      {/* 1. HOLLOW RETICLE CIRCLE */}
      <circle cx="24" cy="24" r="18" strokeWidth={strokeWidth} />

      {/* 2. CARDINAL CROSSHAIRS WITH CENTER GAP */}
      <g strokeWidth={strokeWidth}>
        {/* North */}
        <line x1="24" y1="6" x2="24" y2="15" />
        {/* South */}
        <line x1="24" y1="33" x2="24" y2="42" />
        {/* West */}
        <line x1="6" y1="24" x2="13" y2="24" />
        {/* East */}
        <line x1="35" y1="24" x2="42" y2="24" />
      </g>

      {/* 3. SHORTENED SOLID SUBMARINE (Leaves clear gap to crosshair ends) */}
      {/* Tail Fins */}
      <path
        d="M 17,22.5 L 14,21 L 14,27 L 17,25.5 Z"
        fill="currentColor"
        stroke="none"
      />

      {/* Hull Profile (x: 17 -> 33) */}
      <path
        d={
          'M 17,24 ' +
          'C 17,21.5 21,21 24,21 ' +
          'C 28,21 32,22.5 33,24 ' +
          'C 32,25.5 28,27 24,27 ' +
          'C 21,27 17,26.5 17,24 ' +
          'Z'
        }
        fill="currentColor"
        stroke="none"
      />

      {/* Conning Tower (Sail) */}
      <path
        d="M 22.5,21 L 22.5,18 L 25.5,18 L 25,21 Z"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  );
};


export const ShipRangeConeIcon: React.FC<ShipIconProps> = ({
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
      {/* 1. FIRING ARC SECTOR CONE & RANGE Ticks */}
      {/* Outer Sector Boundaries */}
      <path d="M 24,38 L 8,10" opacity="0.8" />
      <path d="M 24,38 L 40,10" opacity="0.8" />
      
      {/* Outer Arc Edge */}
      <path d="M 8,10 C 16,6 32,6 40,10" strokeDasharray="2 2" opacity="0.6" />

      {/* Transverse Range Distance Increments (Ticks across the cone) */}
      <g strokeWidth={Math.max(1, Number(strokeWidth) * 0.7)} opacity="0.7">
        {/* Inner Range Tier */}
        <path d="M 18,22 L 30,22" />
        {/* Mid Range Tier */}
        <path d="M 14,16 L 34,16" />
      </g>

      {/* 2. BOW-ON / APEX HULL SILHOUETTE */}
      <path
        d={
          'M 24,42 ' +
          'L 21,38 ' +
          'L 21,35 ' +
          'L 27,35 ' +
          'L 27,38 ' +
          'Z'
        }
        fill="currentColor"
        stroke="none"
      />
      
      {/* Bridge / Forward Superstructure Accent */}
      <path
        d="M 22,35 L 22,32 L 26,32 L 26,35 Z"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  );
};
