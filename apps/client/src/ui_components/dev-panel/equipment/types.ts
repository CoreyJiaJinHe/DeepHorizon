
import { type ShipSpeed, type ShipRange, type Nationality } from "@deephorizon/shared"
export  interface SchemaConfig {
    nationalities: string[];
    speeds: string[];
    ranges: string[];
    equipBehaviorKeyTypes: string[];
    equipmentTypes: string[];
    equipmentTemplates: { code: string; type: string; name?: string }[];
    resourceTypes: string[];
}


type EquipmentTag = string;       // Matches equipmentTagEnum.enumValues[number]
type EquipmentBehavior = string;  // Matches equipmentBehaviorKeyEnum.enumValues[number]
type EquipmentRange = string;     // Matches equipmentRangeEnum.enumValues[number]
type EquipmentSpeed = string;     // Matches equipmentSpeedEnum.enumValues[number]
type StatKey = string;            // Matches StatKey from Version 1

export interface ItemStats {
    hp?: number;
    firepower?: number;
    torpedo?: number;
    aa?: number;
    armor?: number;
    evasion?: number;
    asw?: number;
    los?: number;
    luck?: number;
    speed?: ShipSpeed
    range?: ShipRange
}

export interface ResourceCost {
    [key: string]: number; 
}


export interface EquipmentUpgradeTier {
    levels: string | number; // e.g., "1-10" or "10"
    costs?: Record<string, number>;// Optional, because some levels might just grant stats
    stats?: Partial<Record<StatKey, number>>;    // Optional, represents stat deltas/buffs at specific levels
    fodderCosts?: Record<string, number>;
}

export interface EquipmentData {
    code: string;
    name: string;
    description: string;
    rarity: number;
    serviceYear?: number;
    
    stats: Record<string, number>;
    recipe?: ResourceCost;
    upgrades?: EquipmentUpgradeTier[];

    type?: EquipmentTag;
    isCraftable?: boolean;
    isAbyssalGear?: boolean;
    maxUpgradeLevel?: number;
    statMultiplierPerLevel?: number;
    behaviorKey?: EquipmentBehavior;
    nationality?: Nationality;
}
export interface EvolutionLink {
    from: string;
    to: string;
}

export interface EquipmentFamilyData {
    groupCode: string;
    type: EquipmentTag;

    serviceYear: number;
    nationality: Nationality;
    items: EquipmentData[];
    behaviorKey?: EquipmentBehavior;
    range?: EquipmentRange;
    speed?: EquipmentSpeed;
    evolutionLinks?: EvolutionLink[] //Array<{ from: string; to: string }>; // EvolutionLink[]
}
