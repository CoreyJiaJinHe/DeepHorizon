

export interface ASWIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
  strokeWidth?: number;
  flipped?: boolean;
}

export const ASWIcon: React.FC<ASWIconProps> = ({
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
        
      {/* 1. WATERLINE SURFACE (Hollow wave line across x: 4 -> 44) */}
      <path
        d="M 4,16 C 8,14 12,18 16,16 C 20,14 24,18 28,16 C 32,14 36,18 40,16 C 42,15 43,15 44,16"
        strokeWidth={strokeWidth}
      />

      {/* 1. SOLID DESTROYER SILHOUETTE (At top of canvas) */}
      <path
        d={
          'M 4,12 ' +
          'L 44,12 ' +
          'C 41,15 37,17 31,17 ' +
          'L 8,17 ' +
          'Z'
        }
        fill="currentColor"
        stroke="none"
      />

      {/* Superstructure & Gun Details */}
      <path
        d={
          // Bow Gun
          'M 36,12 L 36,9 L 34,9 L 34,12 ' +
          // Main Bridge Structure
          'M 20,12 L 20,7 L 26,7 L 28,9 L 30,9 L 30,12 ' +
          // Radar Mast
          'M 23,7 L 23,4 L 24,4 L 24,7 ' +
          // Aft Housing
          'M 10,12 L 10,9 L 16,9 L 16,12 ' +
          'Z'
        }
        fill="currentColor"
        stroke="none"
      />

      {/* 2. DOWNWARD RADIATING SONAR ARCS */}
      <g strokeWidth={strokeWidth}>
        {/* Inner Arc */}
        <path d="M 18,22 C 21,26 27,26 30,22" />
        {/* Middle Arc */}
        <path d="M 13,29 C 18,35 30,35 35,29" />
        {/* Outer Arc */}
        <path d="M 8,36 C 16,44 32,44 40,36" />
      </g>
    </svg>
  );
};

export default ASWIcon