
import {
    type ShipSpeed as SpeedKey,
    type ShipRange as RangeKey,
    type Nationality,
    // type EquipmentStatsMap,
    // type ResourceCostsMap,
    // type StatMilestone,
    // type UpgradeTierRequirement
} from "@deephorizon/shared"

// Derive TypeScript types directly from runtime const arrays
// export type EquipmentStatKey = typeof STAT_KEY[number];
// export type ResourceTypeKey = typeof allResourceTypes[number];

// ----------------------------------------------------------------------
// 1. JSONB & Relational Component Types
// ----------------------------------------------------------------------

// export type EquipmentStatsMap = Partial<Record<EquipmentStatKey, number>>;
// export type StatMilestone = {
//     level: number;
//     stats: EquipmentStatsMap;
// };

// export type ResourceCostsMap = Partial<Record<allResourceTypes, number>>;

// export type UpgradeTierRequirement = {
//     fromLevel: number;
//     toLevel: number;
//     resourceCosts: ResourceCostsMap;
// };

// export interface FodderCostRequirement {
//     fromLevel: number;
//     toLevel: number;
//     fodderEquipmentTemplateCode: string;
//     quantity: number;
// }
// export interface EvolutionFodderCostRequirement {
//     fodderEquipmentTemplateCode: string;
//     quantity: number;
// }

// ----------------------------------------------------------------------
// 2. Front-End Equipment Generator Schemas
// ----------------------------------------------------------------------

// export interface EquipmentData {
//     code: string;
//     name: string;
//     description: string;
//     type: string;
//     rarity: number;
//     behaviorKey?: string;
//     speed?: SpeedKey;
//     range?: RangeKey;

//     serviceYear?: number;
//     nationality?: Nationality;

//     maxUpgradeLevel?: number;
//     statMultiplierPerLevel?: number;

//     // 🌟 Mirrors DB JSONB Columns 1:1
//     baseStats: EquipmentStatsMap;
//     statMilestones?: StatMilestone[];
//     upgradeTiers?: UpgradeTierRequirement[];

//     // 🌟 Separate fields for relational seed tables
//     recipeCosts?: ResourceCostsMap; // Populates `equipment_recipes`
//     fodderCosts?: FodderCostRequirement[];   // Populates `equipment_template_upgrade_fodder_costs`

//     isCraftable?: boolean;
//     isAbyssalGear?: boolean;
// }

// export interface EvolutionLink {
//     from: string; // Source template code
//     to: string;   // Target template code
//     resourceCosts?: ResourceCostsMap;        // Populates `equipment_evolutions.resourceCosts`
//     fodderCosts?: EvolutionFodderCostRequirement[]; // Populates `equipment_evolution_fodder_costs`
// }

// export interface EquipmentFamilyData {
//     groupCode: string;
//     type: string;
//     serviceYear: number;
//     nationality: Nationality;
//     behaviorKey?: string;
//     speed?: SpeedKey;
//     range?: RangeKey;

//     items: EquipmentData[];
//     evolutionLinks?: EvolutionLink[]; // Populates `equipment_evolutions`
// }



export interface SchemaConfig {
    nationalities: string[];
    speeds: string[];
    ranges: string[];
    equipBehaviorKeyTypes: string[];
    equipmentTypes: string[];
    equipmentTemplates: { code: string; type: string; name?: string }[];
    resourceTypes: string[];
}


// type EquipmentTag = string;       // Matches equipmentTagEnum.enumValues[number]
// type EquipmentBehavior = string;  // Matches equipmentBehaviorKeyEnum.enumValues[number]
// type StatKey = string;            // Matches StatKey from Version 1

// export interface ItemStats {
//     hp?: number;
//     firepower?: number;
//     torpedo?: number;
//     aa?: number;
//     armor?: number;
//     evasion?: number;
//     asw?: number;
//     los?: number;
//     luck?: number;
//     speed?: ShipSpeed
//     range?: ShipRange
// }

// export interface ResourceCost {
//     [key: string]: number;
// }


// export interface EquipmentUpgradeTier {
//     levels: string | number; // e.g., "1-10" or "10"
//     costs?: Record<string, number>;// Optional, because some levels might just grant stats
//     stats?: Partial<Record<StatKey, number>>;    // Optional, represents stat deltas/buffs at specific levels
//     fodderCosts?: Record<string, number>;
// }

// export interface EquipmentData {
//     code: string;
//     name: string;
//     description: string;
//     rarity: number;
//     serviceYear?: number;

//     stats: Record<string, number>;
//     recipe?: ResourceCost;
//     upgrades?: EquipmentUpgradeTier[];

//     type?: EquipmentTag;
//     isCraftable?: boolean;
//     isAbyssalGear?: boolean;
//     maxUpgradeLevel?: number;
//     statMultiplierPerLevel?: number;
//     behaviorKey?: EquipmentBehavior;
//     nationality?: Nationality;
// }

// export interface EvolutionLink {
//     from: string;
//     to: string;
// }

// export interface EquipmentFamilyData {
//     groupCode: string;
//     type: EquipmentTag;

//     serviceYear: number;
//     nationality: Nationality;
//     items: EquipmentData[];
//     behaviorKey?: EquipmentBehavior;
//     range?: EquipmentRange;
//     speed?: EquipmentSpeed;
//     evolutionLinks?: EvolutionLink[] //Array<{ from: string; to: string }>; // EvolutionLink[]
// }
