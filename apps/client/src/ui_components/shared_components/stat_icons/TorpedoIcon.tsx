
interface TorpedoIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
  strokeWidth?: number;
  flipped?: boolean;
}

export const TorpedoIcon: React.FC<TorpedoIconProps> = ({
  size = 50,
  strokeWidth = 2,
  flipped = true,
  ...props
}) => {
  // Y-axis offsets re-aligned to span y: 6 to 42 exactly
  const offsets = [6, 19, 32];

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
      {offsets.map((y) => (
        <g key={y}>
          {/* Main Torpedo Body & Tail Cone */}
          <path
            d={`
              M 12,${y}
              L 32,${y}
              L 32,${y + 10}
              L 12,${y + 10}
              L 8,${y + 8}
              L 8,${y + 2}
              Z
            `}
            strokeWidth={strokeWidth}
          />

          {/* Solid Filled Warhead Cap */}
          <path
            d={`
              M 32,${y}
              C 37,${y} 42,${y + 2} 42,${y + 5}
              C 42,${y + 8} 37,${y + 10} 32,${y + 10}
              Z
            `}
            fill="currentColor"
            strokeWidth={strokeWidth}
          />

          {/* Rear Propeller Screws */}
          <line
            x1="4"
            y1={y + 1}
            x2="8"
            y2={y + 9}
            strokeWidth={strokeWidth}
          />
          <line
            x1="4"
            y1={y + 9}
            x2="8"
            y2={y + 1}
            strokeWidth={strokeWidth}
          />
        </g>
      ))}
    </svg>
  );
};

export default TorpedoIcon;
