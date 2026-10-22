import type { ShipType } from "../types/ships.ts";

interface AirplaneResupplyConfig {
    bauxiteMultiplier: number;
    rareEarthsMultiplier: number;
}

// Declarative mapping table keyed strictly by ShipType
const SHIP_RESUPPLY_CONFIG: Partial<Record<ShipType, AirplaneResupplyConfig>> = {
    light_aircraft_carrier: { bauxiteMultiplier: 5, rareEarthsMultiplier: 0 },
    aircraft_carrier: { bauxiteMultiplier: 8, rareEarthsMultiplier: 0 },
    modern_aircraft_carrier: { bauxiteMultiplier: 10, rareEarthsMultiplier: 10 },
    seaplane_tender: { bauxiteMultiplier: 4, rareEarthsMultiplier: 0 }, // Easy to expand later
};

export interface AirplaneResupplyInput {
    maxAirplaneCount?: number | null;
    currentAirplaneCount?: number | null;
    shipType?: ShipType | null;
}

export function calculateAirplaneResupplyCosts(ship: AirplaneResupplyInput) {
    const maxAir = ship.maxAirplaneCount ?? 0;
    const currentAir = ship.currentAirplaneCount ?? 0;
    const missingAir = Math.max(0, maxAir - currentAir);

    if (missingAir === 0 || !ship.shipType) {
        return { bauxite: 0, rareEarths: 0 };
    }
    
    let bauxiteMultiplier = 0;

    const config = SHIP_RESUPPLY_CONFIG[ship.shipType] ?? { bauxiteMultiplier: 1, rareEarthsMultiplier: 0 };

    return {
        bauxite: missingAir * bauxiteMultiplier,
        rareEarths: missingAir * config.rareEarthsMultiplier,
    };
}