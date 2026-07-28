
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

export const STAT_KEY = [
    "hp",
    "firepower",
    "torpedo",
    "aa",
    "armor",
    "evasion",
    "asw",
    "los",
    "luck",
    "accuracy"
] as const

export type StatKey = typeof STAT_KEY[number];

// 1. Full Display Labels mapped directly to StatKey
export const STAT_LABELS: Record<StatKey, string> = {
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
};

export const STAT_CAP_KEYS = {
    hp: 'capHP',
    firepower: 'capFirepower',
    torpedo: 'capTorpedo',
    aa: 'capAA',
    armor: 'capArmor',
    evasion: 'capEvasion',
    asw: 'capASW',
    los: 'capLOS',
    luck: 'capLuck',
    accuracy: 'capAcc',
} as const satisfies Record<StatKey, string>;

export type CapStatKey = typeof STAT_CAP_KEYS[StatKey];

export const STAT_FIELDS_MATRIX = STAT_KEY.map((baseKey) => ({
    baseKey,
    capKey: STAT_CAP_KEYS[baseKey],
    label: STAT_LABELS[baseKey],
}));

export const STAT_ABBREVIATIONS: Record<StatKey, string> = {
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
};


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
