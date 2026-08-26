
export interface ShipClassIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
  strokeWidth?: number;
  flipped?: boolean;
}

export const DestroyerClassIcon: React.FC<ShipClassIconProps> = ({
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
        {/* 1. HULL (Solid-filled swooping sheer line) */}
        <path
          d={
            'M 10,60 ' +
            'L 13,72 ' +
            'L 80,72 ' +
            'C 87,72 90,62 90,52 ' +
            'L 70,52 ' +
            'C 65,52 62,60 58,60 ' +
            'L 10,60 Z'
          }
        />

        {/* 2. SUPERSTRUCTURE & MASTS (Grounded directly to decks) */}
        {/* Forward Bridge Structure */}
        <path d="M 58,60 L 58,48 L 64,48 L 68,52 L 68,60 Z" />
        {/* Bridge Rangefinder Dome */}
        <path d="M 60,56 L 60,44 L 63,44 L 63,56 Z" />

        {/* Grounded Foremast */}
        <path d="M 58,60 L 58,24 L 60,24 L 60,60 Z" />
        <path d="M 58,48 L 54,60 L 56,60 L 59,48 Z" />

        {/* Aft Deckhouse */}
        <path d="M 20,60 L 20,53 L 27,53 L 27,60 Z" />

        {/* Grounded Mainmast */}
        <path d="M 32,60 L 32,28 L 34,28 L 34,60 Z" />
        <path d="M 32,38 L 35,60 L 37,60 L 33,38 Z" />

        {/* 3. PROPORTIONAL SMOKESTACKS (Scaled to realistic ~1/8th-1/10th hull height) */}
        {/* Forward Funnel */}
        <path d="M 48,60 L 54,60 L 51,50 L 46,50 Z" />
        {/* Rear Funnel */}
        <path d="M 39,60 L 44,60 L 41,52 L 37,52 Z" />

        {/* 4. WEAPONS & TORPEDO MOUNTS */}
        {/* 3x Torpedo Tube Mounts (Flush on main deck) */}
        <path d="M 44,60 L 44,55 L 47,55 L 47,60 Z" />
        <path d="M 34,60 L 34,55 L 37,55 L 37,60 Z" />
        <path d="M 28,60 L 28,55 L 31,55 L 31,60 Z" />

        {/* 127mm Twin Turret 1 (Forward) */}
        <path d="M 74,52 L 74,46 L 80,46 L 80,52 Z" />
        <path d="M 80,47.5 L 87,47.5 L 87,49.5 L 80,49.5 Z" />

        {/* 127mm Twin Turret 2 (Superimposed Aft on deckhouse) */}
        <path d="M 20,53 L 20,47 L 26,47 L 26,53 Z" />
        <path d="M 20,48.5 L 13,48.5 L 13,50.5 L 20,50.5 Z" />

        {/* 127mm Twin Turret 3 (Main Deck Aft) */}
        <path d="M 12,60 L 12,54 L 18,54 L 18,60 Z" />
        <path d="M 12,55.5 L 5,55.5 L 5,57.5 L 12,57.5 Z" />
      </g>

      {/* 5. RIGGING / WIRE AERIALS (Clean dashed signal lines anchored to mast tips) */}
      <g strokeWidth="1" strokeDasharray="2 2">
        <path d="M 59,24 L 33,28" />
        <path d="M 59,30 L 90,52" />
        <path d="M 33,28 L 10,60" />
      </g>
    </svg>
  );
};
export default DestroyerClassIcon