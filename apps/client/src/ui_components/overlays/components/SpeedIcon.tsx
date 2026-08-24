
export interface SpeedIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number | string;
  strokeWidth?: number | string;
  flipped?: boolean;
}

export const SpeedIcon: React.FC<SpeedIconProps> = ({
  size = 50,
  strokeWidth = 2,
  flipped = true,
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
      {/* 1. HULL & SUPERSTRUCTURE (Single continuous hollow outline, zero interior partition lines) */}
      <path
        d={
          'M 3,18 ' +
          'L 8,18 ' +
          'L 8,14 ' +
          'L 14,14 ' +
          'L 14,18 ' +
          'L 18,18 ' +
          'L 18,12 ' +
          'L 21,12 ' +
          'L 21,8 ' +
          'L 23,8 ' +
          'L 23,12 ' +
          'L 26,12 ' +
          'L 28,14 ' +
          'L 31,14 ' +
          'L 31,18 ' +
          'L 35,18 ' +
          'L 35,14 ' +
          'L 38,14 ' +
          'L 38,18 ' +
          'L 45,18 ' +
          'C 42,21 37,23 30,23 ' +
          'L 6,23 ' +
          'Z'
        }
      />

      {/* 2. WATERLINE & DYNAMIC WAKE VECTORS */}
      {/* Primary Waterline Baseline intersecting the hull bottom */}
      <path d="M 4 23 L 44 23" strokeWidth={1}/>

      {/* EXTENSIVE DYNAMIC WAKE LINES & VELOCITY STREAMS */}
      {/* MULTIPLE FINER WAKE LINES (Topmost wake starts precisely at the bow-waterline intersection [45, 23]) */}
      <g strokeWidth={1}>
        <path d="M 45,23 C 38,26 28,27 14,27" />
        <path d="M 38,26 C 31,29 22,30 12,30" />
        <path d="M 42,29 C 35,32 25,33 14,33" />
        <path d="M 36,32 C 30,35 20,36 10,36" />
        <path d="M 40,35 C 33,38 23,39 12,39" />
      </g>
    </svg>
  );
};

export default SpeedIcon