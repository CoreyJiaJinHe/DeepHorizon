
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
    "light_aircraft_carrier",
    "modern_aircraft_carrier",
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

export const SHIP_TYPE_MAP: Record<ShipType, string> = {
    // --- Age of Steam / Ironclad Era ---
    "ironclad": "IC",
    "protected_cruiser": "PC",
    "torpedo_boat": "TB",
    
    // --- World Wars / Dreadnought Era ---
    "coastal": "CST",                  // Coastal Defense Ship (sometimes LCD)
    "destroyer": "DD",                 // Standard USN Hull Code
    "destroyer_escort": "DE",          // Destroyer Escort
    "light_cruiser": "CL",             // Light Cruiser
    "heavy_cruiser": "CA",             // Heavy Cruiser (Armored Cruiser legacy)
    "battlecruiser": "BC",             // Battlecruiser (sometimes CC)
    "battleship": "BB",                // Battleship
    "aircraft_carrier": "CV",          // Aircraft Carrier
    "light_aircraft_carrier": "CVL",
    "modern_aircraft_carrier": "CVN",

    "submarine": "SS",                 // Submarine
    
    // --- Modern Era ---
    "corvette": "FS",                  // Corvette (NATO designation, or "K" historically)
    "frigate": "FF",                   // Frigate
    "guided_missile_destroyer": "DDG", // Guided Missile Destroyer
    "guided_missile_cruiser": "CG",    // Guided Missile Cruiser
    "nuclear_submarine": "SSN",        // Fast Attack Submarine (Nuclear-powered)
    
    // --- General ---
    "auxiliary": "AUX"                 // Auxiliary vessel (or "A")
} as const;
export type ShipTypeAbbr = typeof SHIP_TYPE_MAP[ShipType]


// Define your custom filter categories
export type FilterCategory = 
    | "ALL"
    | "CAPITAL"     // Battleships & Battlecruisers
    | "CARRIER"     // Aircraft Carriers
    | "CA"          // Heavy Cruiser
    | "CL"          // Light Cruiser
    | "CORVETTE_FF" // Corvettes & Frigates
    | "DD"          // Destroyers & Guided Missile Destroyers
    | "SUB"         // Submarines & Nuclear Submarines
    | "HISTORIC"     // Ironclad & Protected Cruiser (IC / PC)
    | "COASTAL_TB"  // Torpedo Boat & Coastal Defense
    | "MISSILE_BOAT"; // If you have missile boats in your ShipType enum

export interface FilterGroup {
    label: string;
    types: ShipType[];
}

export const SHIP_FILTER_GROUPS: Record<Exclude<FilterCategory, "ALL">, FilterGroup> = {
    CAPITAL: {
        label: "BB/BC",
        types: ["battleship", "battlecruiser"]
    },
    CARRIER: {
        label: "Carriers",
        types: ["aircraft_carrier", "light_aircraft_carrier", "modern_aircraft_carrier"] 
    },
    CA: {
        label: "CA",
        types: ["heavy_cruiser"]
    },
    CL: {
        label: "CL",
        types: ["light_cruiser"]
    },
    
    DD: {
        label: "DD/DDG",
        types: ["destroyer", "destroyer_escort"]
    },
    SUB: {
        label: "SS/SSN",
        types: ["submarine", "nuclear_submarine"]
    },
    COASTAL_TB: {
        label: "TB/PC",
        types: ["torpedo_boat", "coastal"]
    },
    HISTORIC: {
        label: "IC/PC",
        types: ["ironclad", "protected_cruiser"]
    },
    
    CORVETTE_FF: {
        label: "C/FF",
        types: ["corvette", "frigate"]
    },
    MISSILE_BOAT: {
        label: "DDG/CG",
        types: ["guided_missile_destroyer", "guided_missile_cruiser"] // Adjust if you have a distinct missile boat type
    }
};