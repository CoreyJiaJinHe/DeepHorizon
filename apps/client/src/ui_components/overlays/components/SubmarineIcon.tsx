import React from 'react';

export interface ShipClassIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
  strokeWidth?: number;
  flipped?: boolean;
}

export const SubmarineIcon: React.FC<ShipClassIconProps> = ({
  size = 100,
  strokeWidth = 2,
  flipped = false,
  ...props
}) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 100"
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
      {/* SOLID SHIP STRUCTURE */}
      <g fill="currentColor" stroke="none">
        {/* 1. HULL (Sleek, low freeboard, rounded bow, tapered stern) */}
        <path
          d={
            'M 10,63 ' + // Stern top
            'L 86,63 ' + // Flat main deck
            'C 93,63 92,72 86,72 ' + // Rounded / slightly bulbous bow
            'L 20,72 ' + // Flat keel
            'C 12,72 8,66 11,63 Z' // Tapered stern
          }
        />

        {/* 2. CONNING TOWER / SAIL (Stepped aft for the Wintergarten AA platform) */}
        <path 
          d={
            'M 40,66 ' + // Base rear
            'L 40,61 L 46,61 ' + // Aft AA platform (Wintergarten) step
            'L 46,56 L 54,56 ' + // Main tower peak
            'L 54,59 L 57,59 ' + // Forward wind deflector / bridge step
            'L 57,66 Z' // Base front
          } 
        />

        {/* 3. PERISCOPES & ANTENNAS (Grounded flush to the top of the conning tower) */}
        {/* Attack Periscope (Taller, thinner) */}
        <path d="M 51,64 L 51,50 L 52.5,50 L 52.5,54 Z" />
        {/* Observation Periscope / Snorkel (Shorter, thicker) */}
        <path d="M 48,64 L 48,48 L 49.5,48 L 49.5,54 Z" />

        {/* 4. DECK WEAPONS */}
        {/* Main Deck Gun (Forward of conning tower) */}
        <path d="M 64,66 L 64,60 L 67,60 L 67,66 Z" />
        <path d="M 65,62 L 73,62 L 73,60 L 65,60 Z" />

        {/* Small Anti-Aircraft Gun (On the Wintergarten platform) */}
        <path d="M 42,61 L 42,58 L 44,58 L 44,61 Z" />
        <path d="M 40,59.5 L 45,59.5 L 45,58.5 L 40,58.5 Z" />

        {/* 5. STERN PLANES / RUDDER SKEG (Small aft detail) */}
        <path d="M 6,70 L 18,70 L 18,71 L 6,71 Z" />
      </g>

      {/* 6. RIGGING / JUMPING WIRES 
          WW2 submarines had distinct cables running from the decks to the tower 
          to deflect anti-submarine nets and serve as radio aerials.
      */}
      <g strokeWidth="1" strokeDasharray="2 2">
        {/* Forward wire (Bow to Tower) */}
        <path d="M 54,52 L 88,65" />
        {/* Aft wire (Tower to Stern) */}
        <path d="M 47,52 L 10,65" />
      </g>
    </svg>
  );
};