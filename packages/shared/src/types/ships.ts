import {RANGE_OPTIONS, ShipStatBlock, SPEED_OPTIONS} from './shared'

export const MAX_SHIP_LEVEL = 150

export type ShipRange = typeof RANGE_OPTIONS[number]
export type ShipSpeed = typeof SPEED_OPTIONS[number];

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
    "auxiliary",
    "decoy_ship",
    // "minesweepers", 
    "cargo_ship", //Increases expedition gain
    "icebreaker", //Overall increase in ship performance in 'arctic' maps
    "fleet_oiler", //Allows for mid-sortie resupply
    "troop_transport", //For land-based operations
    "repair_ship", //Passive repair over-time when in fleet
    "submarine_tender", //Modifier for submarines in active fleet
    "seaplane_tender", //Seaplanes.
    "reefer", //Reefer ship, provision resupply
    //"aircraft_transport"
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
    "auxiliary": "AUX",                 // Auxiliary vessel (or "A")
    "decoy_ship": "AUQ",

    // "minesweepers":"AM", 
    "cargo_ship": "TAK", //Increases expedition gain
    "icebreaker": "AGB", //Overall increase in ship performance in 'arctic' maps
    "fleet_oiler": "AO", //Allows for mid-sortie resupply
    "troop_transport":"AP", //For land-based operations
    "repair_ship":"AR", //Passive repair over-time when in fleet
    "submarine_tender":"AS", //Modifier for submarines in active fleet
    "seaplane_tender":"AV", //Seaplanes.
    "reefer": "AF"
    //"aircraft_transport":"AVT"


} as const;
export type ShipTypeAbbr = typeof SHIP_TYPE_MAP[ShipType]


// Define your custom filter categories
// export type FilterCategory = 
//     | "ALL"
//     | "CAPITAL"     // Battleships & Battlecruisers
//     | "CARRIER"     // Aircraft Carriers
//     | "CA"          // Heavy Cruiser
//     | "CL"          // Light Cruiser
//     | "CORVETTE_FF" // Corvettes & Frigates
//     | "DD"          // Destroyers & Guided Missile Destroyers
//     | "SUB"         // Submarines & Nuclear Submarines
//     | "HISTORIC"     // Ironclad & Protected Cruiser (IC / PC)
//     | "COASTAL_TB"  // Torpedo Boat & Coastal Defense
//     | "MISSILE_BOAT"; // If you have missile boats in your ShipType enum

export type FilterCategory =
    | "ALL"
    | "BATTLESHIPS"
    | "CARRIERS"
    | "CRUISERS"
    | "CORVETTES_FRIGATES"
    | "DESTROYERS"
    | "SUBMARINES"
    | "IRONCLADS"
    | "COASTAL_TORPEDO"
    | "MISSILE_BOAT"
    | "AUXILIARY";


export interface FilterGroup {
    label: string;
    types: ShipType[];
}

// export const SHIP_FILTER_GROUPS: Record<Exclude<FilterCategory, "ALL">, FilterGroup> = {
//     CAPITAL: {
//         label: "BB/BC",
//         types: ["battleship", "battlecruiser"]
//     },
//     CARRIER: {
//         label: "CV",
//         types: ["aircraft_carrier", "light_aircraft_carrier", "modern_aircraft_carrier"] 
//     },
//     CA: {
//         label: "CA",
//         types: ["heavy_cruiser"]
//     },
//     CL: {
//         label: "CL",
//         types: ["light_cruiser"]
//     },
    
//     DD: {
//         label: "DD/E",
//         types: ["destroyer", "destroyer_escort"]
//     },
//     SUB: {
//         label: "SS/N",
//         types: ["submarine", "nuclear_submarine"]
//     },
//     COASTAL_TB: {
//         label: "TB/PC",
//         types: ["torpedo_boat", "coastal"]
//     },
//     HISTORIC: {
//         label: "IC/PC",
//         types: ["ironclad", "protected_cruiser"]
//     },
    
//     CORVETTE_FF: {
//         label: "C/FF",
//         types: ["corvette", "frigate"]
//     },
//     MISSILE_BOAT: {
//         label: "DDG/CG",
//         types: ["guided_missile_destroyer", "guided_missile_cruiser"] // Adjust if you have a distinct missile boat type
//     }
// };

export const SHIP_FILTER_GROUPS: Record<Exclude<FilterCategory, "ALL">, FilterGroup> = {
    MISSILE_BOAT: {
        label: "DDG/CG",
        types: ["guided_missile_destroyer", "guided_missile_cruiser"]
    },
    BATTLESHIPS: {
        label: "BB/BC",
        types: ["battleship", "battlecruiser"]
    },
    CARRIERS: {
        label: "CV",
        types: ["aircraft_carrier", "light_aircraft_carrier", "modern_aircraft_carrier"]
    },
    CRUISERS: {
        label: "CA/CL/AC",
        types: ["heavy_cruiser", "light_cruiser", "protected_cruiser"]
    },
    
    DESTROYERS: {
        label: "DD/E",
        types: ["destroyer", "destroyer_escort"]
    },
    SUBMARINES: {
        label: "SS/N",
        types: ["submarine", "nuclear_submarine"]
    },
    CORVETTES_FRIGATES: {
        label: "C/FF",
        types: ["corvette", "frigate"]
    },
    COASTAL_TORPEDO: {
        label: "TB/CD",
        types: ["torpedo_boat", "coastal"]
    },
    IRONCLADS: {
        label: "IC",
        types: ["ironclad"]
    },
    AUXILIARY: {
        label: "AUX",
        types: ["auxiliary", "decoy_ship", "cargo_ship", "icebreaker", "fleet_oiler", "troop_transport", "repair_ship", "submarine_tender", "seaplane_tender", "reefer"]
    },
    
};

import {allResourceTypes} from './resources'


//This one is up to date.
export type JsonEvolutionCost = Partial<Record<typeof allResourceTypes[number], number>>;

export interface JsonSlotAssignment {
    slotIndex: number;
    equipmentCode: string; 
}

import {Nationality} from './shared'
import {EquipmentTag} from './equipment'



// 3. Shared Custom Evolution Structure
export interface CustomEvolutionDefinition {
  tierIndex: number;
  toClassName?: string;
  toVariantName?: string;
  toSuffix?: string;
  toLaunchYear?: number;
  toNationality?: Nationality;
  requiredShipLevel?: number;
  evolutionCosts?: JsonEvolutionCost;
  statOverrides?: Record<string, number>;
  defaultEquipmentSlots?: JsonSlotAssignment[];
  allowedEquipmentTypes?: EquipmentTag[];
  comment?: string;
}

// 4. Base Class Tier Definition
export interface ClassTierDefinition {
  tierIndex: number;
  suffix: string;
  launchYearFallback: number;
  requiredShipLevel: number;
  evolutionCosts?: JsonEvolutionCost;
  statOverrides?: Record<string, number>;
  defaultEquipmentSlots?: JsonSlotAssignment[];
  allowedEquipmentTypes?: EquipmentTag[];
  comment?: string;
}

// 5. Ship Variant Definition
export interface VariantDefinition {
  name: string;
  launchYear: number;
  suffix?: string;
  nationality?: Nationality;
  statOverrides?: Record<string, number>;
  allowedEquipmentTypes?: EquipmentTag[];
  defaultEquipmentSlots?: JsonSlotAssignment[];
  evolutionCosts?: JsonEvolutionCost;
  customEvolutions?: CustomEvolutionDefinition[];
  disabledTiers?: number[];
  tierLaunchYears?: Record<number, number>;
  originalShipCode?: string;
}

// 6. Complete Root Entity Contract
export interface UnifiedShipJsonClass extends ShipStatBlock {
  // DB Primary Identification & Enums
  shipClass: string;
  templateType?: ShipTemplateType;
  shipType: ShipType;
  nationality: Nationality;
  launchYear: number;
  rarity: number;
  slotCount: number;

  // Logistics & Mobility
  speed: ShipSpeed;
  range: ShipRange;
  totalFuel: number;
  totalAmmo: number;
  weight: number;

  // Base Equipment & Setup
  allowedEquipmentTypes: EquipmentTag[];
  defaultEquipmentSlots?: JsonSlotAssignment[];

  // Optional Metadata & Root Evolutions
  isBaseForm?: boolean;
  evolutionCosts?: JsonEvolutionCost;

  // Progression Networks
  tiers?: ClassTierDefinition[];
  globalCustomEvolutions?: CustomEvolutionDefinition[];
  variants?: VariantDefinition[];
}
