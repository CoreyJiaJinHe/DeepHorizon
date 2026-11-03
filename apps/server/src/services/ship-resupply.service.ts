import {
    rosterEntries,
    playerAccountCaps,
    playerRepairDocks,
} from '../db/schema';
import { eq, max, and, sql, lt, inArray } from 'drizzle-orm';
import { db } from '../db/client';
import { ShipType, AllResourceTypes, calculateRepairCosts, calculateAirplaneResupplyCosts, ResupplyTypes } from '@deephorizon/shared'
import { ResourceService } from './resource.service';

// const resupplyTypes = [
//     "ammo",
//     "fuel",
//     "aircraft"
// ] as const;

interface ResupplyInput {
    userId: number;
    targetPlayerShipIds: number[];
    resupplyType: ResupplyTypes[];
}

export class ShipResupplyService {
    constructor(
        private readonly playerResourceService: ResourceService
    ) { }

    public async getResupplyCosts(userId: number, roster: any[], tx?: any) {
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
        const { userId, targetPlayerShipIds, resupplyType } = ResupplyInput

        return await db.transaction(async (tx) => {
            const selectedRosterShips = await tx.query.rosterEntries.findMany({
                where: and(
                    eq(rosterEntries.userId, userId),
                    inArray(rosterEntries.playerShipId, targetPlayerShipIds)
                ),
                with: {
                    shipTemplate: true, // Accessing template relation for shipType and ship metadata
                }
            });

            if (selectedRosterShips.length !== targetPlayerShipIds.length) {
                throw new Error("One or more target ships were not found or do not belong to the user.");
            }
            
            const typesToResupply = Array.isArray(resupplyType) ? resupplyType : [resupplyType];

            const rawResupplyCosts = await this.getResupplyCosts(userId, selectedRosterShips, tx)
            const resupplyCosts = {
                fuel: typesToResupply.includes("fuel") ? rawResupplyCosts.fuel : 0,
                ammo: typesToResupply.includes("ammo") ? rawResupplyCosts.ammo : 0,
                bauxite: typesToResupply.includes("aircraft") ? rawResupplyCosts.bauxite : 0,
                rareEarths: typesToResupply.includes("aircraft") ? rawResupplyCosts.rareEarths : 0,
            };

            const { hasEnough, missing } = await this.playerResourceService.hasEnoughResources(resupplyCosts, userId, tx);
            if (!hasEnough) {
                const missingStr = Object.entries(missing)
                    .map(([res, amt]) => `${res}: ${amt}`)
                    .join(", ");
                throw new Error(`Insufficient resources for this crafting batch. Missing: ${missingStr}`);
            }

            const payCosts = await this.playerResourceService.consumeMultipleResources(resupplyCosts, userId, tx)

            if (!payCosts) {
                throw new Error("Something went wrong. Costs could not be paid.")
            }

            for (const ship of selectedRosterShips) {
                const updateData: Record<string, any> = {};

                if (typesToResupply.includes("fuel")) {
                    updateData.currentFuel = ship.shipTemplate.totalFuel;
                }
                if (typesToResupply.includes("ammo")) {
                    updateData.currentAmmo = ship.shipTemplate.totalAmmo;
                }
                if (typesToResupply.includes("aircraft")) {
                    updateData.currentAirplaneCount = ship.maxAirplaneCount;
                }

                if (Object.keys(updateData).length > 0) {
                    await tx.update(rosterEntries)
                        .set(updateData)
                        .where(eq(rosterEntries.playerShipId, ship.playerShipId));
                }
            }
            return {
                success: true,
                consumed: resupplyCosts,
            };
        })

    }
}
