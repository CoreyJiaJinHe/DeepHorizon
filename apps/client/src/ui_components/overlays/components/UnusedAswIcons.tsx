
export interface AswDepthChargeIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
  strokeWidth?: number;
  flipped?: boolean;
}

export const AswDepthChargeIcon: React.FC<AswDepthChargeIconProps> = ({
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

export interface AswReticleIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
  strokeWidth?: number;
  flipped?: boolean;
}

export const AswReticleIcon: React.FC<AswReticleIconProps> = ({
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