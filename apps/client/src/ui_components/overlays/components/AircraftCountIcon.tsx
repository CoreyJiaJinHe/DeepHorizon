
export interface AircraftCountIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number | string;
  strokeWidth?: number | string;
  flipped?: boolean;
}

/**
 * AircraftCountIcon - Represents the count of aircraft on a carrier.
 * Diagonal orientation: Nose (top-left, NW) to Tail (bottom-right, SE).
 * Style: Hollow line-art (outline) monoplane with solid accent spinner.
 * Fits strictly within 48x48 viewBox with standard margins (y: 6 to 42).
 */
export const AircraftCountIcon: React.FC<AircraftCountIconProps> = ({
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
      {/* 
        Continuous Aircraft Silhouette (Mirrored across y = x axis)
        Starting at front-left of engine cowl, sweeping clockwise.
      */}
      <path
        d={[
          "M 9 11",           // Start at front-left of the engine cowl (NW nose)
          "L 11 9",           // Up-right across the nose cap
          "L 18 14",          // Down-right along the right side of the forward fuselage
          "L 34 8",           // Out to the right wingtip leading edge
          "L 36 10",          // Right wingtip edge
          "L 25 21",          // Inward along the right wing trailing edge toward fuselage
          "L 35 31",          // Out to the right horizontal tail stabilizer
          "L 40 28",          // Outer edge of the right tail tip
          "L 42 30",          // Wrap around the tip of the right tail
          "L 38 34",          // Return along the inner edge of the tail
          "L 38 38",          // Rearmost tip of the tail (SE fuselage end)
          "L 34 38",          // Across the flat tail section / rudder base
          "L 30 42",          // Out to the left horizontal tail stabilizer tip
          "L 28 40",          // Wrap around the left tail tip
          "L 31 35",          // Forward along the left tail inner edge
          "L 21 25",          // Forward along the left side of the fuselage/wing root
          "L 10 36",          // Out to the left wingtip trailing edge
          "L 8 34",           // Left wingtip leading edge
          "L 14 18",          // Inward along the left wing leading edge back toward the nose
          "Z"                 // Close path back to start
        ].join(" ")}
      />

      {/* Propeller Blades (Perpendicular intersect at NW nose) */}
      <path d="M 12 6 L 6 12"strokeWidth="1" />

      {/* Solid Spinner / Propeller Hub Axis */}
      <circle cx="9" cy="9" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
};

export default AircraftCountIcon