import { ShipType, EquipmentTag } from "./../index"; // adjust import path as needed for your shared package structure

/**
 * Default dictionary mapping each ship type to its allowed equipment tags/categories.
 */
export const DEFAULT_SHIP_EQUIPMENT_MAP: Record<ShipType, readonly EquipmentTag[]> = {
    // --- Age of Steam / Ironclad Era ---
    ironclad: [
        "main_gun_small",
        "main_gun_medium",
        "armor",
        "shell",
        "other",
        "none"
    ],
    protected_cruiser: [
        "main_gun_small",
        "main_gun_medium",
        "secondary_gun_small",
        "torpedo",
        "armor",
        "shell",
        "radar",
        "other",
        "none"
    ],
    torpedo_boat: [
        "main_gun_small",
        "torpedo",
        "other",
        "none"
    ],

    // --- World Wars / Dreadnought Era ---
    coastal: [
        "main_gun_small",
        "main_gun_medium",
        "highangle_gun",
        "aa_gun",
        "armor",
        "shell",
        "other",
        "none"
    ],
    destroyer: [
        "main_gun_small",
        "torpedo",
        "anti_sub",
        "radar",
        "highangle_gun",
        "aa_gun",
        "drum",
        "special_ammo",
        "armor",
        "other",
        "none"
    ],
    destroyer_escort: [
        "main_gun_small",
        "anti_sub",
        "radar",
        "highangle_gun",
        "aa_gun",
        "armor",
        "other",
        "none"
    ],
    light_cruiser: [
        "main_gun_medium",
        "torpedo",
        "anti_sub",
        "radar",
        "highangle_gun",
        "aa_gun",
        "recon",
        "airborne",
        "armor",
        "shell",
        "other",
        "none"
    ],
    heavy_cruiser: [
        "main_gun_medium",
        "torpedo",
        "radar",
        "highangle_gun",
        "aa_gun",
        "recon",
        "airborne",
        "armor",
        "shell",
        "other",
        "none"
    ],
    battlecruiser: [
        "main_gun_large",
        "secondary_gun_medium",
        "torpedo",
        "radar",
        "highangle_gun",
        "aa_gun",
        "recon",
        "airborne",
        "armor",
        "shell",
        "crew",
        "other",
        "none"
    ],
    battleship: [
        "main_gun_large",
        "secondary_gun_medium",
        "radar",
        "highangle_gun",
        "aa_gun",
        "recon",
        "airborne",
        "armor",
        "shell",
        "crew",
        "other",
        "none"
    ],
    aircraft_carrier: [
        "fighter",
        "dive_bomber",
        "torpedo_bomber",
        "recon",
        "airborne",
        "radar",
        "aa_gun",
        "highangle_gun",
        "armor",
        "crew",
        "other",
        "none"
    ],
    light_aircraft_carrier: [
        "fighter",
        "dive_bomber",
        "torpedo_bomber",
        "recon",
        "airborne",
        "radar",
        "aa_gun",
        "highangle_gun",
        "armor",
        "crew",
        "other",
        "none"
    ],
    modern_aircraft_carrier: [
        "fighter",
        "dive_bomber",
        "torpedo_bomber",
        "recon",
        "airborne",
        "radar",
        "aa_gun",
        "highangle_gun",
        "armor",
        "crew",
        "other",
        "none"
    ],
    submarine: [
        "torpedo",
        "radar",
        "other",
        "none"
    ],

    // --- Modern Era ---
    corvette: [
        "main_gun_small",
        "anti_sub",
        "radar",
        "aa_gun",
        "other",
        "none"
    ],
    frigate: [
        "main_gun_small",
        "main_gun_medium",
        "anti_sub",
        "radar",
        "highangle_gun",
        "aa_gun",
        "torpedo",
        "other",
        "none"
    ],
    guided_missile_destroyer: [
        "main_gun_small",
        "anti_sub",
        "radar",
        "highangle_gun",
        "aa_gun",
        "special",
        "other",
        "none"
    ],
    guided_missile_cruiser: [
        "main_gun_medium",
        "radar",
        "highangle_gun",
        "aa_gun",
        "special",
        "other",
        "none"
    ],
    nuclear_submarine: [
        "torpedo",
        "radar",
        "special",
        "other",
        "none"
    ],

    // --- General / Support ---
    auxiliary: [
        "auxiliary",
        "auxiliary_resource",
        "other",
        "none"
    ],
    decoy_ship: [
        "auxiliary",
        "other",
        "none"
    ],
    cargo_ship: [
        "auxiliary_resource",
        "drum",
        "other",
        "none"
    ],
    icebreaker: [
        "auxiliary",
        "other",
        "none"
    ],
    fleet_oiler: [
        "auxiliary_resource",
        "auxiliary",
        "other",
        "none"
    ],
    troop_transport: [
        "landing_craft",
        "auxiliary",
        "other",
        "none"
    ],
    repair_ship: [
        "auxiliary",
        "crew",
        "other",
        "none"
    ],
    submarine_tender: [
        "auxiliary",
        "torpedo",
        "other",
        "none"
    ],
    seaplane_tender: [
        "recon",
        "airborne",
        "auxiliary",
        "other",
        "none"
    ],
    reefer: [
        "auxiliary_resource",
        "other",
        "none"
    ]
};

/**
 * Retrieves the default allowed equipment tags for a specified ship type.
 * Falls back to general/other tags if the ship type is unrecognized.
 */
export function getDefaultAllowedEquipmentTypes(shipType: string): readonly EquipmentTag[] {
    if (shipType in DEFAULT_SHIP_EQUIPMENT_MAP) {
        return DEFAULT_SHIP_EQUIPMENT_MAP[shipType as ShipType];
    }
    return ["other", "none"] as const;
}