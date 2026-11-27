
import {RANGE_OPTIONS, SPEED_OPTIONS} from './shared'
import { FlattenedEquipmentSlot } from './roster';

export type EquipmentRange = typeof RANGE_OPTIONS[number]
export type EquipmentSpeed = typeof SPEED_OPTIONS[number];

// Shared mechanic hook for unique gameplay behavior.
// Multiple items can map to the same behavior key.
export const EQUIPMENT_BEHAVIOR_KEY = [
    "none",
    "jet_plane_strike",
    "initial_air_battle",
    "bomb_strike",
    "surface_strike",
    "torpedo_strike",
    "opening_torpedo",
    "opening_anti_sub",
    "night_carrier_capable",
    "smoke_screen",
] as const

export type EquipmentBehaviorKey = typeof EQUIPMENT_BEHAVIOR_KEY[number];

export const AIRCRAFT_TAGS = [
    "airborne",
    "recon",
    "fighter",
    "dive_bomber",
    "torpedo_bomber",
] as const;

// Broad classification tags used by filters and composition checks.
export const EQUIPMENT_TAG = [
    ...AIRCRAFT_TAGS,
    "anti_sub",
    "radar",
    "main_gun_small",   // Destroyer caliber (e.g., 120mm - 130mm)
    "main_gun_medium",  // Cruiser caliber (e.g., 140mm - 203mm)
    "main_gun_large",   // Battleship/Capital caliber (e.g., 280mm - 460mm)
    "torpedo",
    "secondary_gun_small",
    "secondary_gun_medium",

    "highangle_gun",
    "aa_gun",
    "landing_craft",
    "auxiliary",
    "auxiliary_resource",
    "drum",
    "special_ammo",
    "armor",
    "crew",
    "shell",
    "other",
    "special",
    "none"
] as const

const aircraftTagSet = new Set<string>(AIRCRAFT_TAGS);

export const isAircraftEquipment = (slot?: FlattenedEquipmentSlot | null): boolean => {
    if (!slot?.template?.type) return false;
    return aircraftTagSet.has(slot.template.type);
};

export type EquipmentTag = typeof EQUIPMENT_TAG[number]

export const EQUIPMENT_TAG_LABELS: Record<EquipmentTag, string> = {
    main_gun_small: "Main Gun (S)",
    main_gun_medium: "Main Gun (M)",
    main_gun_large: "Main Gun (L)",
    torpedo: "Torpedo",
    secondary_gun_small: "Secondary Gun (S)",
    secondary_gun_medium: "Secondary Gun (M)",
    highangle_gun: "High-Angle Gun",
    aa_gun: "AA Gun",
    airborne: "Airborne",
    anti_sub: "Anti-Sub",
    radar: "Radar",
    recon: "Recon",
    fighter: "Fighter",
    dive_bomber: "Dive Bomber",
    //bomber: "Bomber",
    torpedo_bomber: "Torpedo Bomber",
    landing_craft: "Landing Craft",
    auxiliary: "Auxiliary",
    auxiliary_resource: "Auxiliary Resource",
    drum: "Drum",
    special_ammo: "Special Ammo",
    armor: "Armor",
    crew: "Crew",
    shell: "Shell",
    other: "Other",
    special: "Special",
    none: "None"
};

// ----------------------------------------------------------------------
// 1. TypeScript Types for JSONB Structures
// ----------------------------------------------------------------------
import { EQUIPMENT_STAT_COMBINED_KEYS, type Nationality } from './shared'
import { allResourceTypes } from './resources'

export type EquipmentStatKey = typeof EQUIPMENT_STAT_COMBINED_KEYS[number];
export type ResourceTypeKey = typeof allResourceTypes[number];

/** Base stats map (e.g., { firepower: 12, torpedo: 5, aa: 2 }) */
export type EquipmentStatsMap = Partial<Record<EquipmentStatKey, number>>;

/** Discrete Stat Boost triggered at a specific upgrade level (e.g., Level 4 -> +2 Firepower) */
export type StatMilestone = {
    level: number;
    stats: EquipmentStatsMap;
};

/** Individual resource cost entry */
export type ResourceCostsMap = Partial<Record<ResourceTypeKey, number>>;

/** Resource cost tiers spanning level bands (e.g., levels 1 to 5 cost X per level) */
export type UpgradeTierRequirement = {
    fromLevel: number;
    toLevel: number;
    resourceCosts: ResourceCostsMap;
};

export interface FodderCostRequirement {
    fromLevel: number;
    toLevel: number;
    fodderEquipmentTemplateCode: string;
    quantity: number;
}

export interface EvolutionFodderCostRequirement {
    fodderEquipmentTemplateCode: string;
    quantity: number;
}

export interface EquipmentData {
    code: string;
    name: string;
    description: string;
    rarity: number;
    serviceYear?: number;

    type: EquipmentTag;
    
    isCraftable?: boolean;
    isAbyssalGear?: boolean;

    maxUpgradeLevel?: number;
    statMultiplierPerLevel?: number;

    speed?: EquipmentSpeed;
    range?: EquipmentRange;

    behaviorKey?: EquipmentBehaviorKey;
    nationality?: Nationality;
    
    // 🌟 Mirrors DB JSONB Columns 1:1
    baseStats: EquipmentStatsMap;
    statMilestones?: StatMilestone[];
    upgradeTiers?: UpgradeTierRequirement[];

    // 🌟 Separate fields for relational seed tables
    recipeCosts?: ResourceCostsMap; // Populates `equipment_recipes`
    fodderCosts?: FodderCostRequirement[];   // Populates `equipment_template_upgrade_fodder_costs`
}

export interface EvolutionLink {
    from: string; // Source template code
    to: string;   // Target template code
    resourceCosts?: ResourceCostsMap;        // Populates `equipment_evolutions.resourceCosts`
    fodderCosts?: EvolutionFodderCostRequirement[]; // Populates `equipment_evolution_fodder_costs`
}

export interface EquipmentFamilyData {
    groupCode: string;
    type: EquipmentTag;
    behaviorKey?: EquipmentBehaviorKey;
    speed?: EquipmentSpeed;
    range?: EquipmentRange;
    serviceYear: number;
    nationality: Nationality;
    isUnsaved?: boolean; // Front-End Flag for Create Equipment
    items: EquipmentData[];
    evolutionLinks?: EvolutionLink[]; // Populates `equipment_evolutions`
}








export const TECH_ERA_THRESHOLD_YEARS = 20;