
export interface LosIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
  strokeWidth?: number;
  flipped?: boolean;
}


/**
 * LoSIcon - Side-profile warship prow at right emitting horizontal radar sector leftward.
 */
export const LoSIcon: React.FC<LosIconProps> = ({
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
      
      {/* Side Profile Ship Bow:
          - Starts at bow point (28, 20)
          - Raked stem angles down to bulb/waterline at (32, 28)
          - Horizontal waterline to right edge at (42, 28)
          - Vertical back edge to (42, 18)
          - Forecastle deck line running forward to (36, 18), then down to deck at (34, 20)
          - Main deck line running forward to bow point (28, 20)
      */}
      <path
        d="M 28 20 L 32 28 L 42 28 L 42 18 L 36 18 L 34 20 L 28 20 Z"
        fill="currentColor"
        stroke="none"
      />

      {/* Radar Sector Rays originating from the bow stem point (28, 20) */}
      <path d="M 28 20 L 9 6" />
      <path d="M 28 20 L 9 34" />

      {/* Radar Arcs */}
      <path d="M 16 11 A 21 21 0 0 0 16 29" />
      <path d="M 9 6 A 28 28 0 0 0 9 34" />

      {/* Centerline Sweep */}
      <path d="M 28 20 L 7 20" strokeDasharray="2 3" />
    </svg>
  );
};

export default LoSIcon