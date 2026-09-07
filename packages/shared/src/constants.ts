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
    costs: ResourceRequirement[];
}

const DEFAULT_EXPANSION_RULE: HangarExpansionRule = {
    planesGranted: 1,
    costs: [
        { resource: 'steel', amount: 2000 },
        { resource: 'bauxite', amount: 1000 },
        { resource: 'hangar_expansion_material', amount: 1 },
    ],
};

export const ShipHangarModificationRules: Partial<Record<ShipType, HangarExpansionRule>> = {
    // --- Carriers ---
    aircraft_carrier: {
        planesGranted: 4,
        costs: [
            { resource: 'steel', amount: 5000 },
            { resource: 'bauxite', amount: 8000 },
            { resource: 'hangar_expansion_material', amount: 1 },
        ],
    },
    light_aircraft_carrier: {
        planesGranted: 2,
        costs: [
            { resource: 'steel', amount: 2500 },
            { resource: 'bauxite', amount: 4000 },
            { resource: 'hangar_expansion_material', amount: 1 },
        ],
    },
    modern_aircraft_carrier: {
        planesGranted: 4,
        costs: [
            { resource: 'steel', amount: 12000 },
            { resource: 'bauxite', amount: 15000 },
            { resource: 'hangar_expansion_material', amount: 2 },
        ],
    },

    // --- Surface Combatants with Recon/Seaplanes ---
    battleship: {
        planesGranted: 1,
        costs: [
            { resource: 'steel', amount: 8000 },
            { resource: 'bauxite', amount: 2000 },
            { resource: 'hangar_expansion_material', amount: 1 },
        ],
    },
    battlecruiser: {
        planesGranted: 1,
        costs: [
            { resource: 'steel', amount: 6000 },
            { resource: 'bauxite', amount: 1800 },
            { resource: 'hangar_expansion_material', amount: 1 },
        ],
    },
    heavy_cruiser: {
        planesGranted: 1,
        costs: [
            { resource: 'steel', amount: 3000 },
            { resource: 'bauxite', amount: 1500 },
            { resource: 'hangar_expansion_material', amount: 1 },
        ],
    },
    light_cruiser: {
        planesGranted: 1,
        costs: [
            { resource: 'steel', amount: 1500 },
            { resource: 'bauxite', amount: 800 },
            { resource: 'hangar_expansion_material', amount: 1 },
        ],
    },
    guided_missile_cruiser: {
        planesGranted: 1,
        costs: [
            { resource: 'steel', amount: 6000 },
            { resource: 'rare_earths', amount: 1200 },
            { resource: 'hangar_expansion_material', amount: 4 },
        ],
    },
} as const;


/**
 * Gets requirements for a ship, returning null if the ship cannot expand its hangar.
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