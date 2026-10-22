import {
    rosterEntries,
    playerAccountCaps,
    playerRepairDocks,
} from '../db/schema';
import { eq, max, and, sql, lt, inArray } from 'drizzle-orm';
import { db } from '../db/client';
import { ShipType, AllResourceTypes, calculateRepairCosts, calculateAirplaneResupplyCosts } from '@deephorizon/shared'
import { ResourceService } from './resource.service';

const resupplyTypes = [
    "ammo",
    "fuel",
    "aircraft"
] as const;

interface ResupplyInput {
    userId: number;
    targetPlayerShipIds: number[];
    resupplyType: (typeof resupplyTypes[number])[];
}

export class ShipResupplyService {
    constructor(
        private readonly playerResourceService: ResourceService
    ) { }

    public async getResupplyCosts(userId: number, targetPlayerShipIds: number[], tx?: any) {
        const client = tx ?? db;

        const roster = await client.query.rosterEntries.findMany({
            where: and(
                eq(rosterEntries.userId, userId),
                inArray(rosterEntries.playerShipId, targetPlayerShipIds)
            ),
            with: {
                template: true, // Accessing template relation for shipType and ship metadata
            }
        });

        let totalFuel = 0;
        let totalAmmo = 0;
        let totalBauxite = 0;
        let totalRareEarths = 0;

        for (const entry of roster) {
            // 1. Fuel and Ammo Costs
            const missingFuel = Math.max(0, (entry.totalFuel ?? 0) - (entry.currentFuel ?? 0));
            const missingAmmo = Math.max(0, (entry.totalAmmo ?? 0) - (entry.currentAmmo ?? 0));

            totalFuel += missingFuel;
            totalAmmo += missingAmmo;

            // Airplane-based resources (Bauxite & Rare Earths) using shared utility
            const shipData = {
                maxAirplaneCount: entry.maxAirplaneCount ?? (entry.template as any)?.maxAirplaneCount,
                currentAirplaneCount: entry.currentAirplaneCount,
                shipType: (entry.template as any)?.shipType,
            };

            const airCosts = calculateAirplaneResupplyCosts(shipData);
            totalBauxite += airCosts.bauxite;
            totalRareEarths += airCosts.rareEarths;
        }

        return {
            fuel: totalFuel,
            ammo: totalAmmo,
            bauxite: totalBauxite,
            rareEarths: totalRareEarths,
        };
    }
    public async processResupplyRequest(ResupplyInput: ResupplyInput) {
        // I should grab the rosterEntries here, pass it down into getResupplyCosts to get the totals
        // Resource validation
        // Consume resources
        // Update rosterEntries records to resupply.
    }
}
