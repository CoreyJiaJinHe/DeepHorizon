
export interface EvasionIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
  strokeWidth?: number;
  flipped?: boolean;
}
export const EvasionIcon: React.FC<EvasionIconProps> = ({
  size = 50,
  strokeWidth = 2,
  flipped = false,
  ...props
}) => {
  // Base vertical blade path defined relative to hub origin (33, 24)
  const singleBladePath =
    'M 30.2,21.2 ' +       // Upper-left root attachment
    'C 27,15 29,8 33,8 ' + // Sweeping up to top tip
    'C 37,8 39,15 35.8,21.2 ' + // Sweeping down to right root
    'Z';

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
      {/* 1. SOLID HULL SECTION (Primary high-contrast accent bar spanning x: 4 -> 44) */}
      <path
        d={
          'M 6,6 ' +
          'L 42,6 ' +
          'C 43.1,6 44,6.9 44,8 ' +
          'L 44,11 ' +
          'L 4,11 ' +
          'L 4,8 ' +
          'C 4,6.9 4.9,6 6,6 ' +
          'Z'
        }
        fill="currentColor"
        stroke="none"
      />

      {/* 2. SOLID RUDDER HINGE BRACKET */}
      <path
        d={
          'M 8,11 ' +
          'L 8,14 ' +
          'L 15,14 ' +
          'L 15,11 ' +
          'Z'
        }
        fill="currentColor"
        stroke="none"
      />

      {/* 3. HOLLOW COMPACT RUDDER (Clean outline form) */}
      <path
        d={
          'M 8,14 ' +         // Bottom of mounting trunk
          'L 17,14 ' +        // Top edge
          'L 17,34 ' +        // Vertical trailing drop
          'C 13,38 8,38 6,34 ' + // Curved bottom trailing edge
          'L 6,16 ' +         // Leading edge ascent
          'Z'                 // Closes back up
        }
        strokeWidth={strokeWidth}
      />

      {/* 4. SOLID PROPELLER HUB ACCENT */}
      <circle cx="33" cy="24" r="4" fill="currentColor" stroke="none" />

      {/* 5. ORGANIC STRUCTURAL STRUT LIMB (Curved sweep, avoiding stick-figure lines) */}
      <path
        d={
          'M 41,11 ' +        // Mounts flush to bottom of solid hull block
          'C 41,20 37,24 33,24' // Smooth sweeping curve down into the hub center
        }
        strokeWidth={strokeWidth}
      />

      {/* 6. PROPELLER BLADES (Horizontally squashed side-view perspective group) */}
      <g
        strokeWidth={strokeWidth}
        transform="translate(33, 24) scale(0.65, 1) translate(-33, -24)"
      >
        {/* Top Blade (0°) */}
        <path d={singleBladePath} />

        {/* Bottom-Right Blade (120°) */}
        <path d={singleBladePath} transform="rotate(120 33 24)" />

        {/* Bottom-Left Blade (240°) */}
        <path d={singleBladePath} transform="rotate(240 33 24)" />
      </g>
    </svg>
  );
};
export default EvasionIcon;