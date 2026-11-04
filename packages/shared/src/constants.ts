import { type ShipType } from './types/ships';
import { type AllResourceTypes } from './types/resources';

export interface ResourceRequirement {
    resource: AllResourceTypes;
    amount: number;
}

export interface HangarExpansionRule {
    /** The amount added to maxAircraftCount per upgrade */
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
 * Returns the amount added to maxAircraftCount per upgrade planesGranted: number;
 * Resource cost per upgrade step costs: ResourceRequirement[];
 */
export const getHangarExpansionRule = (
    shipType: ShipType,
    existingAircraftCount: number
): HangarExpansionRule | null => {
    // The sole rule: Base aircraft count must be > 0
    if (!existingAircraftCount || existingAircraftCount <= 0) {
        return null;
    }

    return ShipHangarModificationRules[shipType] ?? DEFAULT_EXPANSION_RULE;
};

export interface LimitBreakRule {
    /** Resource cost per upgrade step */
    costs: Partial<Record<AllResourceTypes, number>>;
    duplicateCost?: number
}
export interface LimitBreakTierConfig extends LimitBreakRule {
    shipTypes: ShipType[];
}
export const DEFAULT_LIMIT_BREAK_RULE: LimitBreakRule = {
    costs: {
        steel: 100,
        ammo: 100,
        bauxite: 100,
        fuel: 100,
        rare_earths: 100,
    },
};

export const LIMIT_BREAK_CONFIG: LimitBreakTierConfig[] = [
    {
        shipTypes: ['torpedo_boat', 'coastal', 'cargo_ship', 'reefer'],
        costs: {
            steel: 1000,
            ammo: 1000,
            bauxite: 1000,
            fuel: 1000,
            rare_earths: 1000,
        },
    },
    {
        shipTypes: ['corvette', 'decoy_ship'],
        costs: {
            steel: 1000,
            ammo: 1000,
            bauxite: 1000,
            fuel: 1000,
            rare_earths: 1000,
        },
    },
    {
        shipTypes: [
            'destroyer',
            'destroyer_escort',
            'frigate',
            'troop_transport',
            'auxiliary',
            'icebreaker',
            'seaplane_tender',
        ],
        costs: {
            steel: 1000,
            ammo: 1000,
            bauxite: 1000,
            fuel: 1000,
            rare_earths: 1000,
        },
    },
    {
        shipTypes: [
            'ironclad',
            'protected_cruiser',
            'light_cruiser',
            'heavy_cruiser',
            'submarine',
            'submarine_tender',
            'fleet_oiler',
            'repair_ship',
        ],
        costs: {
            steel: 1500,
            ammo: 1500,
            bauxite: 1500,
            fuel: 1500,
            rare_earths: 1500,
        },
    },
    {
        shipTypes: [
            'battlecruiser',
            'battleship',
            'aircraft_carrier',
            'light_aircraft_carrier',
        ],
        costs: {
            steel: 2000,
            ammo: 2000,
            bauxite: 2000,
            fuel: 2000,
            rare_earths: 2000,
        },
    },
    {
        shipTypes: [
            'guided_missile_cruiser',
            'guided_missile_destroyer',
        ],
        costs: {
            steel: 3000,
            ammo: 3000,
            bauxite: 3000,
            fuel: 3000,
            rare_earths: 3000,
        },
    },
    {
        shipTypes: [
            'modern_aircraft_carrier',
            'nuclear_submarine',
        ],
        costs: {
            steel: 5000,
            ammo: 5000,
            bauxite: 5000,
            fuel: 5000,
            rare_earths: 5000,
        },
    },
];

export const getLimitBreakRule = (
    shipType: ShipType,
    nextLimitBreakCount: number
): LimitBreakRule => {
    if (!shipType) {
        return DEFAULT_LIMIT_BREAK_RULE;
    }

    const baseRule = LIMIT_BREAK_CONFIG.find((config) => config.shipTypes.includes(shipType)) ?? DEFAULT_LIMIT_BREAK_RULE;

    // 1st attempt = 1x, 2nd attempt = 2x, 3rd attempt = 4x (2^(n-1))
    const multiplier = Math.pow(2, Math.max(0, nextLimitBreakCount - 1));

    const scaledCosts: Partial<Record<AllResourceTypes, number>> = {};
    for (const [resource, cost] of Object.entries(baseRule.costs)) {
        if (typeof cost === 'number') {
            scaledCosts[resource as AllResourceTypes] = cost * multiplier;
        }
    }

    return {
        costs: scaledCosts,
    };
};