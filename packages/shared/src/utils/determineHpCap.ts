import { ShipType } from "../types/ships";

export function determineHPCap(shipType: ShipType): number {
    switch (shipType) {
        case 'ironclad':
        case 'torpedo_boat':
        case 'coastal':
        case 'corvette':
        case 'auxiliary':
        case 'decoy_ship':
        case 'cargo_ship':
        case 'icebreaker':
        case 'fleet_oiler':
        case 'troop_transport':
        case 'repair_ship':
        case 'reefer':
            return 2;

        case 'destroyer':
        case 'destroyer_escort':
        case 'frigate':
        case 'submarine':
        case 'nuclear_submarine':
        case 'submarine_tender':
            return 3;
        case 'seaplane_tender':
            return 4;

        case 'protected_cruiser':
        case 'light_cruiser':
        case 'heavy_cruiser':
            return 5;

        case 'guided_missile_cruiser':
        case 'guided_missile_destroyer':
            return 5

        case 'light_aircraft_carrier':
            return 7;

        case 'battlecruiser':
        case 'aircraft_carrier':
            return 8;

        case 'battleship':
        case 'modern_aircraft_carrier':
            return 10;

        default: {
            // TypeScript exhaustive check to ensure all SHIP_TYPE values are handled
            const _exhaustiveCheck: never = shipType;
            return 1; // Default fallback
        }
    }
}