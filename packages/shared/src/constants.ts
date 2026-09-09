import { type ShipType } from './types/ships';
import { type AllResourceTypes } from './types/resources';

export interface ResourceRequirement {
    resource: AllResourceTypes;
    amount: number;
}

export interface HangarExpansionRule {
    /** The amount added to maxAirplaneCount per upgrade */
    planesGranted: number;
    /** Resource cost per upgrade step */
    costs: Partial<Record<AllResourceTypes, number>>;
}

const DEFAULT_EXPANSION_RULE: HangarExpansionRule = {
    planesGranted: 1,
    costs: {
        steel: 2000,
        bauxite: 1000,
        hangar_expansion_material: 1,
    },
};

export const ShipHangarModificationRules: Partial<Record<ShipType, HangarExpansionRule>> = {
    // --- Carriers ---
    aircraft_carrier: {
        planesGranted: 4,
        costs: {
            steel: 5000,
            bauxite: 8000,
            hangar_expansion_material: 1,
        },
    },
    light_aircraft_carrier: {
        planesGranted: 2,
        costs: {
            steel: 2500,
            bauxite: 4000,
            hangar_expansion_material: 1,
        },
    },
    modern_aircraft_carrier: {
        planesGranted: 4,
        costs: {
            steel: 12000,
            bauxite: 15000,
            hangar_expansion_material: 2,
        },
    },

    // --- Surface Combatants with Recon/Seaplanes ---
    battleship: {
        planesGranted: 1,
        costs: {
            steel: 8000,
            bauxite: 2000,
            hangar_expansion_material: 1,
        },
    },
    battlecruiser: {
        planesGranted: 1,
        costs: {
            steel: 6000,
            bauxite: 1800,
            hangar_expansion_material: 1,
        },
    },
    heavy_cruiser: {
        planesGranted: 1,
        costs: {
            steel: 3000,
            bauxite: 1500,
            hangar_expansion_material: 1,
        },
    },
    light_cruiser: {
        planesGranted: 1,
        costs: {
            steel: 1500,
            bauxite: 800,
            hangar_expansion_material: 1,
        },
    },
    guided_missile_cruiser: {
        planesGranted: 1,
        costs: {
            steel: 6000,
            rare_earths: 1200,
            hangar_expansion_material: 4,
        },
    },
} as const;


/**
 * Gets requirements for a ship, returning null if the ship cannot expand its hangar.
 * Returns the amount added to maxAirplaneCount per upgrade planesGranted: number;
 * Resource cost per upgrade step costs: ResourceRequirement[];
 */
export const getHangarExpansionRule = (
    shipType: ShipType,
    existingAirplaneCount: number
): HangarExpansionRule | null => {
    // The sole rule: Base aircraft count must be > 0
    if (!existingAirplaneCount || existingAirplaneCount <= 0) {
        return null;
    }

    return ShipHangarModificationRules[shipType] ?? DEFAULT_EXPANSION_RULE;
};