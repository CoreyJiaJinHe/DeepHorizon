
export interface ArmorIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
  strokeWidth?: number;
  flipped?: boolean;
}

export const ArmorIcon: React.FC<ArmorIconProps> = ({
  size = 50,
  strokeWidth = 2,
  flipped = false,
  ...props
}) => {
  // Thin stroke width for internal plate seams
  const seamStrokeWidth = Math.max(1, strokeWidth * 0.5);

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
      {/* Front Plate Face (Main Armor Slab) */}
      <rect
        x="8"          // Left edge of front face
        y="9"          // Top edge of front face
        width="28"     // Front face width (x: 8 -> 36)
        height="33"    // Front face height (y: 9 -> 42)
        strokeWidth={strokeWidth}
      />

      {/* Shallow 3D Top Extrusion Edge (Shifted up by 3px instead of 6px) */}
      <path
        d={
          'M 8,9 ' +    // Front-top-left
          'L 12,6 ' +   // Shallow slant up/right (dx: +4, dy: -3)
          'L 40,6 ' +   // Back-top-right corner
          'L 36,9 ' +   // Front-top-right
          'Z'           // Close top plate edge
        }
        strokeWidth={strokeWidth}
      />

      {/* Shallow 3D Right Extrusion Edge (Extruded right by 4px instead of 8px) */}
      <path
        d={
          'M 36,9 ' +   // Front-top-right
          'L 40,6 ' +   // Back-top-right
          'L 40,39 ' +  // Back-bottom-right
          'L 36,42 ' +  // Front-bottom-right
          'Z'           // Close right plate edge
        }
        strokeWidth={strokeWidth}
      />

      {/* Three Thin Structural Seam Lines */}
      <line x1="8" y1="17.25" x2="36" y2="17.25" strokeWidth={seamStrokeWidth} />
      <line x1="8" y1="25.5"  x2="36" y2="25.5"  strokeWidth={seamStrokeWidth} />
      <line x1="8" y1="33.75" x2="36" y2="33.75" strokeWidth={seamStrokeWidth} />

      {/* Four Armor Belt Rivet Rows (Solid Filled) */}
      {/* Row 1 (Top Section) */}
      <circle cx="13" cy="13" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="31" cy="13" r="1.2" fill="currentColor" stroke="none" />

      {/* Row 2 (Upper-Middle Section) */}
      <circle cx="13" cy="21.5" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="31" cy="21.5" r="1.2" fill="currentColor" stroke="none" />

      {/* Row 3 (Lower-Middle Section) */}
      <circle cx="13" cy="29.75" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="31" cy="29.75" r="1.2" fill="currentColor" stroke="none" />

      {/* Row 4 (Bottom Section) */}
      <circle cx="13" cy="38" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="31" cy="38" r="1.2" fill="currentColor" stroke="none" />
    </svg>
  );
};

export default ArmorIcon;