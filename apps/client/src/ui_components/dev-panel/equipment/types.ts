
import { shipSpeedEnum, shipRangeEnum, shipNationalityEnum, CORE_RESOURCES, SECONDARY_CORE_RESOURCES, OTHER_RESOURCES } from "@deephorizon/shared"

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
    speed?: typeof shipSpeedEnum
    range?: typeof shipRangeEnum
}

export interface ResourceCost {
    fuel?: number;
    steel?: number;
    ammo?: number;
    bauxite?: number;
    [key: string]: number | undefined;
}


export interface EquipmentUpgradeTier {
    levels: string; // e.g., "1-10" or "10"
    costs?: Record<string, number>;// Optional, because some levels might just grant stats
    stats?: Record<string, number>;    // Optional, represents stat deltas/buffs at specific levels
}

export interface EquipmentData {
    code: string;
    name: string;
    description: string;
    rarity: number;
    serviceYear?: number;
    isCraftable: boolean;
    stats: ItemStats;
    upgrades?: EquipmentUpgradeTier[];
    recipe?: ResourceCost;
}
export interface EvolutionLink {
    from: string;
    to: string;
}

export interface EquipmentFamilyData {
    groupCode: string;
    type: string
    behaviorKey: string;
    range: string;
    serviceYear: number;
    nationality: typeof shipNationalityEnum;
    items: EquipmentData[];
    evolutionLinks: EvolutionLink[] //Array<{ from: string; to: string }>; // EvolutionLink[]
}
