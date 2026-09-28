import {AllResourceTypes} from '../types/resources'
import {ShipType} from '../types/ships'

export interface RepairCost {
    resourceType: AllResourceTypes;
    amount: number;
}


/*
* Returns a number in seconds.
*/
export function calculateRepairTime(shipLevel: number, missingHP: number, tierIndex: number, shipType: ShipType | string): number {
    switch (shipType) {
        case "test":
            return shipLevel * 10;

        case "torpedo_boat":
        case "coastal":
            return Math.ceil(shipLevel * 2 + missingHP * tierIndex)
        case "corvette":
        case "decoy_ship":
        case "cargo_ship":
        case "reefer":
            return Math.ceil(shipLevel * 2 + missingHP * 3 * tierIndex);


        case "destroyer":
        case "destroyer_escort":
        case "frigate":
        case "troop_transport":
        case "auxiliary":
        case "icebreaker":
        case "seaplane_tender":
            return Math.ceil(shipLevel * 3 + missingHP * 5* tierIndex);

        case "ironclad":
        case "protected_cruiser":
        case "light_cruiser":
        case "heavy_cruiser":
        case "submarine":
        case "submarine_tender":
        case "fleet_oiler":
        case "repair_ship":
            return Math.ceil(shipLevel * 5 + missingHP * 15 * tierIndex);

        case "battlecruiser":
        case "battleship":
        case "aircraft_carrier":
        case "light_aircraft_carrier":
        case "guided_missile_destroyer":
            return Math.ceil(shipLevel * 10 + missingHP * 30 * tierIndex);

        case "modern_aircraft_carrier":
        case "guided_missile_cruiser":
        case "nuclear_submarine":
            return Math.ceil(shipLevel * 20 + missingHP * 60 * tierIndex);

        default:
            return Math.ceil(shipLevel * 5 + missingHP * 2.0);
    }
}

export function calculateRepairCosts(shipLevel: number, missingHP: number, shipType: ShipType | string): RepairCost[] {
    switch (shipType) {
        case "test":
            return [{ resourceType: 'steel', amount: shipLevel * 50 }];

        case "torpedo_boat":
        case "coastal":
        case "corvette":
        case "decoy_ship":
        case "cargo_ship":
        case "reefer":
            return [{ resourceType: 'steel', amount: Math.ceil(missingHP * 3 + shipLevel * 2) }];

        case "destroyer":
        case "destroyer_escort":
        case "frigate":
        case "troop_transport":
        case "auxiliary":
        case "icebreaker":
        case "seaplane_tender":
            return [{ resourceType: 'steel', amount: Math.ceil(missingHP * 5 + shipLevel * 3) }];

        case "ironclad":
        case "protected_cruiser":
        case "light_cruiser":
        case "heavy_cruiser":
        case "submarine":
        case "submarine_tender":
        case "fleet_oiler":
        case "repair_ship":
            return [{ resourceType: 'steel', amount: Math.ceil(missingHP * 8 + shipLevel * 5) }];

        case "battlecruiser":
        case "battleship":
        case "aircraft_carrier":
        case "light_aircraft_carrier":
        case "guided_missile_destroyer":
            return [{ resourceType: 'steel', amount: Math.ceil(missingHP * 12 + shipLevel * 8) }];

        case "modern_aircraft_carrier":
        case "guided_missile_cruiser":
        case "nuclear_submarine":
            return [{ resourceType: 'steel', amount: Math.ceil(missingHP * 18 + shipLevel * 12) }];

        default:
            return [{ resourceType: 'steel', amount: Math.ceil(missingHP * 10) }];
    }
}