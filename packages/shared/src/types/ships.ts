import {RANGE_OPTIONS, SPEED_OPTIONS} from './shared'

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
        label: "CV",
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
        label: "DD/E",
        types: ["destroyer", "destroyer_escort"]
    },
    SUB: {
        label: "SS/N",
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
import {allResourceTypes} from './resources'


//This one is up to date.
export type JsonEvolutionCost = Partial<Record<typeof allResourceTypes[number], number>>;

//This one is legacy
// export interface JsonEvolutionCostItem {
//     resourceType: typeof allResourceTypes[number];
//     amount: number; 
// }

// export type RawEvolutionCosts = JsonEvolutionCost | JsonEvolutionCostItem[];

export interface JsonSlotAssignment {
    slotIndex: number;
    equipmentCode: string; 
}

import {Nationality, BaseStatBlock, StatBlock} from './shared'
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
}

// 6. Complete Root Entity Contract
export interface UnifiedShipJsonClass extends BaseStatBlock {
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
