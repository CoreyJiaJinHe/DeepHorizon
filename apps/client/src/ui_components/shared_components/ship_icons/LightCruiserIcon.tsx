import React from 'react';

export interface ShipClassIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
  strokeWidth?: number;
  flipped?: boolean;
}

export const LightCruiserIcon: React.FC<ShipClassIconProps> = ({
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
        {/* 
        ENTIRE SHIP STRUCTURE 
        Strictly solid fill. All components drop to Y=58 to seamlessly fuse with the hull.
      */}
      <g fill="currentColor" stroke="none">
        {/* 1. HULL (Massive cruiser profile with a subtle sheer towards the bow) */}
        <path 
          d={
            'M 8,72 ' + 
            'L 88,72 ' + 
            'C 90,72 96,50 94,54 ' +
            'L 12,56 ' +
            'C 2,56 6,52 12,72 Z' +
            'L 8,56 Z'
          } 
        />

        {/* 2. FORWARD SUPERSTRUCTURE (Blocky and heavily armored) */}
        {/* Main Bridge Tower */}
        <path d="M 59,58 L 59,44 L 65,44 L 68,49 L 68,58 Z" />
        {/* Forward Radar/Fire Control Director */}
        <path d="M 61,44 L 61,40 L 64,40 L 64,44 Z" />
        
        {/* Grounded Foremast */}
        <path d="M 62,44 L 62,30 L 64,30 L 64,44 Z" />

        {/* 3. PROPORTIONAL SMOKESTACKS (Upright, slight rake, modest height) */}
        {/* Forward Funnel */}
        <path d="M 48,58 L 54,58 L 52,44 L 47,44 Z" />
        {/* Aft Funnel */}
        <path d="M 40,58 L 46,58 L 44,46 L 39,46 Z" />

        {/* 4. MIDSHIPS SECONDARY BATTERY (5-inch twin wing mounts) */}
        {/* Forward Wing Mount (Angled up/right) */}
        <path d="M 55,58 L 55,51 L 59,51 L 59,58 Z" />
        <path d="M 59,52 L 61,50 L 62,51 L 59,53 Z" />
        {/* Aft Wing Mount (Angled up/left) */}
        <path d="M 34,58 L 34,51 L 38,51 L 38,58 Z" />
        <path d="M 34,52 L 32,50 L 31,51 L 34,53 Z" />

        {/* 5. AFT SUPERSTRUCTURE */}
        {/* Aft Deckhouse */}
        <path d="M 25,58 L 25,48 L 33,48 L 33,58 Z" />
        {/* Grounded Mainmast */}
        <path d="M 28,48 L 28,35 L 30,35 L 30,48 Z" />
        {/* Aft Fire Control Director */}
        <path d="M 30,48 L 30,45 L 32,45 L 32,48 Z" />

        {/* 6. MAIN BATTERY (4x Triple 6-inch Turrets) */}
        {/* Turret 1 (Forward, Main Deck) */}
        <path d="M 78,58 L 78,50 L 85,50 L 85,58 Z" />
        <path d="M 85,52 L 92,52 L 92,53.5 L 85,53.5 Z" />

        {/* Turret 2 (Forward, Superimposed) */}
        <path d="M 71,58 L 71,49 L 77,49 L 77,58 Z" /> {/* Barbette */}
        <path d="M 71,49 L 71,44 L 78,44 L 78,49 Z" /> {/* Turret */}
        <path d="M 78,45.5 L 85,45.5 L 85,47 L 78,47 Z" /> {/* Barrels */}

        {/* Turret 3 (Aft, Superimposed) */}
        <path d="M 20,58 L 20,49 L 26,49 L 26,58 Z" /> {/* Barbette */}
        <path d="M 20,49 L 20,44 L 27,44 L 27,49 Z" /> {/* Turret */}
        <path d="M 20,45.5 L 13,45.5 L 13,47 L 20,47 Z" /> {/* Barrels */}

        {/* Turret 4 (Aft, Main Deck) */}
        <path d="M 13,58 L 13,50 L 20,50 L 20,58 Z" />
        <path d="M 13,52 L 6,52 L 6,53.5 L 13,53.5 Z" />
      </g>

      {/* 
        7. RIGGING / AERIALS 
        Radio lines anchored strictly from mast tips to the hull.
      */}
      <g strokeWidth="1" strokeDasharray="2 2">
        {/* Foremast to Mainmast */}
        <path d="M 63,30 L 30,35" />
        {/* Foremast to Bow */}
        <path d="M 63,34 L 92,53" />
        {/* Mainmast to Stern */}
        <path d="M 28,36 L 8,56" />
      </g>
    </svg>
  );
};
//       {/* SOLID SHIP STRUCTURE (Cleveland-Class Light Cruiser Profile) */}
//       <g fill="currentColor" stroke="none">
//         {/* 1. HULL (Flush deck profile with slight bow sheer and transom stern) */}
//         <path
//           d={
//             'M 8,60 ' + // Transom stern top
//             'L 10,72 ' + // Stern drop to keel
//             'L 84,72 ' + // Flat keel line
//             'C 89,72 92,62 92,54 ' + // Raked cruiser bow
//             'L 68,56 ' + // Forecastle sheer line
//             'L 8,60 Z' // Main deck running back to stern
//           }
//         />

//         {/* 2. SUPERSTRUCTURE & FUNNELS (All components grounded flush to decks) */}
//         {/* Forward Bridge Block */}
//         <path d="M 57,56 L 57,41 L 65,41 L 67,47 L 67,56 Z" />
//         {/* Mark 37 Director (Forward Bridge Peak) */}
//         <path d="M 59,41 L 59,37 L 63,37 L 63,41 Z" />

//         {/* Grounded Tripod Foremast */}
//         <path d="M 57,41 L 57,20 L 59,20 L 59,41 Z" />
//         <path d="M 57,28 L 53,56 L 55,56 L 58,28 Z" />

//         {/* Midships Deckhouse */}
//         <path d="M 35,60 L 35,54 L 57,54 L 57,60 Z" />

//         {/* Proportional Funnels (Dual upright funnels typical of Cleveland-class) */}
//         {/* Forward Funnel */}
//         <path d="M 47,54 L 52,54 L 50,43 L 45,43 Z" />
//         {/* Rear Funnel */}
//         <path d="M 38,54 L 43,54 L 41,43 L 36,43 Z" />

//         {/* Aft Deckhouse */}
//         <path d="M 23,60 L 23,49 L 32,49 L 32,60 Z" />
//         {/* Aft Mark 37 Director */}
//         <path d="M 29,49 L 29,44 L 32,44 L 32,49 Z" />

//         {/* Grounded Mainmast */}
//         <path d="M 33,54 L 33,24 L 35,24 L 35,54 Z" />
//         <path d="M 33,34 L 37,60 L 39,60 L 34,34 Z" />

//         {/* Stern Aircraft Catapult Structure */}
//         <path d="M 8,60 L 8,57 L 13,57 L 13,60 Z" />

//         {/* 3. ARMAMENT (4x Triple 6" Main Turrets + Dual-Purpose 5" Secondaries) */}
//         {/* Turret #1 (Forward, Main Deck) */}
//         <path d="M 76,55 L 76,50 L 83,50 L 83,55 Z" />
//         <path d="M 83,51.5 L 90,51.5 L 90,53.5 L 83,53.5 Z" />

//         {/* Turret #2 (Forward, Superimposed on Barbette) */}
//         <path d="M 68,56 L 68,49 L 73,49 L 73,56 Z" fill="currentColor" />
//         <path d="M 67,49 L 67,44 L 74,44 L 74,49 Z" />
//         <path d="M 74,45.5 L 81,45.5 L 81,47.5 L 74,47.5 Z" />

//         {/* Twin 5-inch Secondary Mounts (Midships Flank) */}
//         <path d="M 46,54 L 46,49 L 50,49 L 50,54 Z" />
//         <path d="M 50,50.5 L 54,50.5 L 54,52 L 50,52 Z" />

//         {/* Turret #3 (Aft, Superimposed on Deckhouse) */}
//         <path d="M 22,49 L 22,44 L 29,44 L 29,49 Z" />
//         <path d="M 22,45.5 L 15,45.5 L 15,47.5 L 22,47.5 Z" />

//         {/* Turret #4 (Aft, Main Deck) */}
//         <path d="M 14,60 L 14,54 L 21,54 L 21,60 Z" />
//         <path d="M 14,55.5 L 7,55.5 L 7,57.5 L 14,57.5 Z" />
//       </g>

//       {/* 4. RIGGING / WIRE AERIALS */}
//       <g strokeWidth="1" strokeDasharray="2 2">
//         <path d="M 58,20 L 34,24" />
//         <path d="M 58,26 L 91,54" />
//         <path d="M 34,24 L 8,60" />
//       </g>
//     </svg>
//   );
// };