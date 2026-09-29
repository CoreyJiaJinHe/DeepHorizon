import { BaseStatKey } from "../types/shared";
import { ShipType } from "../types/ships";


export interface ModernizationStats {
    stats: BaseStatKey;
    amount: number;
}
// BaseStatKey
//   "hp",
//   "firepower",
//   "torpedo",
//   "aa",
//   "armor",
//   "evasion",
//   "asw",
//   "los",
//   "luck",



export function getModernizationValues(shipType: ShipType | string, shipLevel: number): ModernizationStats[] {

    const levelMultiplier = Math.round(shipLevel*0.02);

    switch (shipType) {
        case "test":
            return [{ stats: 'firepower', amount: 1 }];

        case "torpedo_boat":
        case "coastal":
            return [{ stats: 'torpedo', amount: 1* levelMultiplier }];
        case "corvette":
        case "decoy_ship":
        case "cargo_ship":
        case "reefer":
            return [{ stats: 'armor', amount: 1 }];


        case "destroyer":
        case "destroyer_escort":
        case "frigate":
        case "troop_transport":
        case "auxiliary":
        case "icebreaker":
        case "seaplane_tender":
            return [{ stats: 'firepower', amount: 1 }];

        case "ironclad":
        case "protected_cruiser":
        case "light_cruiser":
        case "heavy_cruiser":
        case "submarine":
        case "submarine_tender":
        case "fleet_oiler":
        case "repair_ship":
            return [{ stats: 'firepower', amount: 1 }];

        case "battlecruiser":
        case "battleship":
        case "aircraft_carrier":
        case "light_aircraft_carrier":
        case "guided_missile_destroyer":
            return [{ stats: 'firepower', amount: 1 }];

        case "modern_aircraft_carrier":
        case "guided_missile_cruiser":
        case "nuclear_submarine":
            return [{ stats: 'firepower', amount: 1 }];

        default:
            return [{ stats: 'firepower', amount: 1 }];
    }
}