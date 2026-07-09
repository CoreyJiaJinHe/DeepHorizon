
export const SHIP_SPEED=[
    "slowest",
    "slow",
    "fast",
    "fastest"
] as const

export type ShipSpeed = typeof SHIP_SPEED[number]

export const SHIP_RANGE = [
    "shortest",
    "short",
    "medium",
    "long",
    "very_long",
    "super_long",
] as const

export type ShipRange = typeof SHIP_RANGE[number]


// export const SHIP_NATIONALITY =[
//         "Japan", //Japan
//         "United States", //United States
//         "China",
//         "France", //France
//         "Russia", //Russia
//         "Germany", //Germany
//         "United Kingdoms", //United Kingdoms
//         "Canada", //Canada
//         "Italy", //Italy
//         "Australia",
//         "Abyssal",
//         "Unknown"
//     ] as const
    
// export type ShipNationality = typeof SHIP_NATIONALITY[number];

export const SHIP_TEMPLATE_TYPE = [
    "friendly",
    "abyssal_unit"
] as const

export type ShipTemplateType= typeof SHIP_TEMPLATE_TYPE[number];

export const SHIP_TYPE=[
    // --- Age of Steam / Ironclad Era ---
    "ironclad",
    "protected_cruiser",
    "torpedo_boat",
    
    // --- World Wars / Dreadnought Era ---
    
    "coastal",
    "destroyer",
    "destroyer_escort",
    "light_cruiser",
    "heavy_cruiser",
    "battlecruiser",
    "battleship",
    "aircraft_carrier",
    "submarine",
    
    // --- Modern Era ---
    "corvette",
    "frigate",
    "guided_missile_destroyer",
    "guided_missile_cruiser",
    "nuclear_submarine",
    
    // --- General ---
    "auxiliary"
] as const
export type ShipType= typeof SHIP_TYPE[number]


// export const SHIP_STAT_KEY = [
//     "hp",
//     "firepower",
//     "torpedo",
//     "aa",
//     "armor",
//     "evasion",
//     "asw",
//     "los",
//     "luck",
// ] as const

// export type ShipStatkey = typeof SHIP_STAT_KEY[number];