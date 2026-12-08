import { PlayerRosterEntry } from "./roster";

export const NATIONALITY =[
        "Japan", //Japan
        "United States", //United States
        "China",
        "France", //France
        "Russia", //Russia
        "Germany", //Germany
        "United Kingdoms", //United Kingdoms
        "Canada", //Canada
        "Italy", //Italy
        "Australia",
        "Abyssal",
        "Unknown"
    ] as const

export type Nationality = typeof NATIONALITY[number];

export const NATIONALITY_MAP: Record<Nationality, string> = {
    "Japan": "JP",
    "United States": "US",
    "China": "CN",
    "France": "FR",
    "Russia": "RU",
    "Germany": "DE",
    "United Kingdoms": "UK",
    "Canada": "CA",
    "Italy": "IT",
    "Australia": "AU",
    "Abyssal": "ABY",
    "Unknown": "UNK"
} as const; // 'as const' locks the values as literal types (e.g. "JP" instead of just string)

// 2. Optional: Extract a type of only the abbreviations
export type NationalityAbbr = typeof NATIONALITY_MAP[Nationality]; 
// This resolves to: "JP" | "US" | "CN" | "FR" | "RU" | "DE" | "UK" | "CA" | "IT" | "AU" | "ABY" | "UNK"
// ============================================================================
// 1. CORE DEFINITIONS (Single Source of Truth)
// ============================================================================

// Base stats shared across everything
export const BASE_STAT_KEYS = [
  "hp",
  "firepower",
  "torpedo",
  "aa",
  "armor",
  "evasion",
  "asw",
  "los",
  "luck",
] as const;

export type BaseStatKey = (typeof BASE_STAT_KEYS)[number];

export const STAT_KEY = [
  ...BASE_STAT_KEYS,
  "accuracy",
] as const;

export const CAP_STAT_KEYS = [
  // "capHP",
  "maxBonusCapHP",
  "capFirepower",
  "capTorpedo",
  "capAA",
  "capArmor",
  "capEvasion",
  "capASW",
  "capLOS",
  "capLuck",
] as const;

export type CapStatKey = (typeof CAP_STAT_KEYS)[number];

// Automatically pairs BASE_STAT_KEYS[i] -> CAP_STAT_KEYS[i]
export const STAT_CAP_KEYS = Object.fromEntries(
  BASE_STAT_KEYS.map((key, i) => [key, CAP_STAT_KEYS[i]])
) as Record<BaseStatKey, CapStatKey>;

export const EQUIPMENT_STAT_KEYS=[
  "accuracy",
  "fighterPower",
  "aircraftTorpedo",
  "aircraftBomb",
  "aircraftInterception",
] as const

export const EQUIPMENT_STAT_COMBINED_KEYS = [
  ...BASE_STAT_KEYS,
  ...EQUIPMENT_STAT_KEYS

] as const;

export type EquipmentStatKeys = (typeof EQUIPMENT_STAT_KEYS)[number];

// ============================================================================
// 2. DOMAIN INTERFACES (Derived DIRECTLY from Consts)
// ============================================================================

// Generic Base Block (Used as foundation)
export type BaseStatRecord = Record<BaseStatKey, number>;
export type CapStatRecord = Record<CapStatKey, number>;

export interface BaseStatBlock extends BaseStatRecord, CapStatRecord {}
export type StatBlock = Partial<BaseStatBlock>;

// Ship Domain: Extends BaseStatBlock + ship-only numbers
export interface ShipStatBlock extends BaseStatBlock {
  aircraftCount: number; // Lives strictly on Ships
}

// Equipment Domain: Extends BaseStatBlock + equipment-only numbers
export interface EquipmentStatBlock extends Partial<BaseStatBlock> {
  accuracy?: number; // Lives strictly on Equipment
}


// ============================================================================
// 3. UI HELPERS & MATRICES (Derived from Consts)
// ============================================================================

// All possible keys for UI display labels
export type DisplayStatKey = BaseStatKey | EquipmentStatKeys | "aircraftCount" //"accuracy" | "fighterPower"| "aircraftTorpedo"| "aircraftBomb"| "aircraftInterception"

export const STAT_LABELS: Record<DisplayStatKey, string> = {
  hp: "HP",
  firepower: "Firepower",
  torpedo: "Torpedo",
  aa: "Anti-Air",
  armor: "Armor",
  evasion: "Evasion",
  asw: "Anti-Sub",
  los: "Scout/LOS",
  luck: "Luck Roll",
  accuracy: "Accuracy",
  aircraftCount: "Aircraft Count",
  fighterPower: "Fighter Power",
  aircraftTorpedo: "Aircraft Torpedo",
  aircraftBomb: "Aircraft Bomb",
  aircraftInterception: "Aircraft Interception",
};

export const STAT_ABBREVIATIONS: Record<DisplayStatKey, string> = {
  hp: "HP",
  firepower: "FP",
  torpedo: "TRP",
  aa: "AA",
  armor: "AR",
  evasion: "EVA",
  asw: "ASW",
  los: "LoS",
  luck: "LCK",
  accuracy: "ACC",
  aircraftCount: "AC",
  fighterPower: "FFP",
  aircraftTorpedo: "PTP",
  aircraftBomb: "PB",
  aircraftInterception: "PI",
};

export const STAT_CURRENT_KEYS=[
  "currentHp",
  "currentFirepower",
  "currentTorpedo",
  "currentAa",
  "currentArmor",
  "currentEvasion",
  "currentAsw",
  "currentLos",
  "currentLuck",
]
export type CurrentStatKey = (typeof STAT_CURRENT_KEYS)[number];

export type StatsMap = Partial<Record<DisplayStatKey, number>>;


export const STAT_CURRENT_KEY = {
  hp: "currentHp",
  firepower: "currentFirepower",
  torpedo: "currentTorpedo",
  aa: "currentAa",
  armor: "currentArmor",
  evasion: "currentEvasion",
  asw: "currentAsw",
  los: "currentLos",
  luck: "currentLuck",
} as const satisfies Record<BaseStatKey, CurrentStatKey>;

// 1. Pure Ship Matrix (Base stats + caps)
export const SHIP_STAT_MATRIX = BASE_STAT_KEYS.map((baseKey) => ({
  baseKey,
  currentKey: STAT_CURRENT_KEY[baseKey],
  capKey: STAT_CAP_KEYS[baseKey],
  label: STAT_LABELS[baseKey],
  abbreviation: STAT_ABBREVIATIONS[baseKey],
}));

// 2. Pure Equipment Matrix (Base stats + accuracy ONLY — aircraftCount physically impossible)
export const EQUIPMENT_STAT_MATRIX = EQUIPMENT_STAT_COMBINED_KEYS.map((statKey) => ({
  statKey,
  label: STAT_LABELS[statKey],
  abbreviation: STAT_ABBREVIATIONS[statKey],
}));

// export function getRosterCurrentStat(entry: PlayerRosterEntry, key: BaseStatKey): number {
//     const propMap: Record<BaseStatKey, keyof PlayerRosterEntry> = {
//         hp: 'currentHp',
//         firepower: 'currentFirepower',
//         torpedo: 'currentTorpedo',
//         aa: 'currentAa',
//         armor: 'currentArmor',
//         evasion: 'currentEvasion',
//         asw: 'currentAsw',
//         los: 'currentLos',
//         luck: 'currentLuck',
//     };
//     return (entry[propMap[key]] as number) ?? 0;
// }

// --- Ranges ---
export const RANGE_OPTIONS = [
    "shortest",
    "short",
    "medium",
    "long",
    "very_long",
    "super_long",
] as const;


// --- Speeds ---
export const SPEED_OPTIONS = [
    "slowest",
    "slow",
    "fast",
    "fastest",
] as const;


export const RARITY_GRADES: Record<number, string> = {
    1: 'D',
    2: 'C',
    3: 'B',
    4: 'A',
    5: 'S',
    6: 'SS',
};

export const getRarityGrade = (rarity: number): string => RARITY_GRADES[rarity] || 'N/A';

export interface SchemaConfig {
    shipTypes: string[];
    nationalities: string[];
    speeds: string[];
    ranges: string[];
    equipBehaviorKeyTypes: string[];
    equipmentTypes: string[];
    equipmentTemplates: { code: string; type: string; name?: string }[];
    resourceTypes: string[];
    worldTemplates: any;
    expeditionTemplates: any;
}