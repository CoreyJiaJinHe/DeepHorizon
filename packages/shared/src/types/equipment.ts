

export const EQUIPMENT_SPEED = [
    "fastest",
    "fast",
    "slow",
    "slowest",
] as const

export type EquipmentSpeed = typeof EQUIPMENT_SPEED[number]

export const EQUIPMENT_RANGE = [
    "shortest",
    "short",
    "medium",
    "long",
    "very_long",
] as const
export type EquipmentRange = typeof EQUIPMENT_RANGE[number]

// export const EQUIPMENT_STAT_KEY = [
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

// export type EquipmentStatkey = typeof EQUIPMENT_STAT_KEY[number];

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

// Broad classification tags used by filters and composition checks.
export const EQUIPMENT_TAG = [
    "airborne",
    "anti_sub",
    "radar",
    "recon",
    "fighter",
    "dive_bomber",
    "bomber",   //This needs to be removed later. There is a strange ghost involving bomber.
    "torpedo_bomber",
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
    "special"
] as const

export type EquipmentTag = typeof EQUIPMENT_TAG[number]

export const EQUIPMENT_TAG_LABELS: Record<EquipmentTag, string> = {
    airborne: "Airborne",
    anti_sub: "Anti-Sub",
    radar: "Radar",
    recon: "Recon",
    fighter: "Fighter",
    dive_bomber: "Dive Bomber",
    bomber: "Bomber",
    torpedo_bomber: "Torpedo Bomber",
    main_gun_small: "Main Gun (S)",
    main_gun_medium: "Main Gun (M)",
    main_gun_large: "Main Gun (L)",
    torpedo: "Torpedo",
    secondary_gun_small: "Secondary Gun (S)",
    secondary_gun_medium: "Secondary Gun (M)",
    highangle_gun: "High-Angle Gun",
    aa_gun: "AA Gun",
    landing_craft: "Landing Craft",
    auxiliary: "Auxiliary",
    auxiliary_resource: "Auxiliary Resource",
    drum: "Drum",
    special_ammo: "Special Ammo",
    armor: "Armor",
    crew: "Crew",
    shell: "Shell",
    other: "Other",
    special: "Special"
};