import {
    shipPoolAssignments,
    rosterEntries,
    shipTemplates,
    craftingPoolEnum,
    playerAccountCaps,
    playerRepairDocks,
    shipTemplateEquipmentSlots,
    playerBaseFacilities,
    playerEquipment,
    playerDiscoveredEquipment,
    rosterEquipmentAssignments,
    playerProfiles,
    equipmentTemplates,
    ResourceTypeEnum
} from '../db/schema';
import { eq, max, and, sql, lt, inArray } from 'drizzle-orm';
import { db } from '../db/client';
import { ShipType, AllResourceTypes, calculateRepairCosts, calculateRepairTime } from '@deephorizon/shared'
import { ResourceService } from './resource.service';

interface RepairInput {
    playerShipId: number;
    userId: number;
    dockIndex: number;
    instantRepair: boolean;
}
export class ShipRepairService {
    constructor(
        private readonly playerResourceService: ResourceService
    ) { }

    public async getRepairTime(shipLevel: number, missingHP: number, tier: number, shipType: string) {
        const repairDurationSeconds = calculateRepairTime(tier, shipLevel, missingHP, shipType)
        return repairDurationSeconds
    }

    public async getRepairCosts(shipLevel: number, missingHP: number, tier: number, shipType: string) {
        const costs = calculateRepairCosts(shipLevel, missingHP, tier, shipType);
        return costs;
    }

    public async instantFinishRepair(RepairInput: RepairInput) {
        const { playerShipId, userId, dockIndex } = RepairInput;

        await db.transaction(async (tx) => {
            // 1. Validate ownership and calculate maxHP
            const { maxHP } = await this.fetchAndValidateRoster(tx, userId, playerShipId);

            // 2. Fetch dock record and verify it is actively repairing this specific ship
            const dockRecord = await tx.query.playerRepairDocks.findFirst({
                where: and(
                    eq(playerRepairDocks.userId, userId),
                    eq(playerRepairDocks.dockIndex, dockIndex)
                )
            });

            if (!dockRecord || dockRecord.status !== 'repairing') {
                throw new Error("This dock slot is not currently repairing a ship!");
            }

            if (dockRecord.playerShipId !== playerShipId) {
                throw new Error("The ship in this dock does not match the requested ship ID!");
            }

            // 3. Validate resources for instant finish
            const repairCosts = { instant_repair: 1 };
            const { hasEnough, missing } = await this.playerResourceService.hasEnoughResources(repairCosts, userId, tx);

            if (!hasEnough) {
                const missingStr = Object.entries(missing)
                    .map(([res, amt]) => `${res}: ${amt}`)
                    .join(", ");
                throw new Error(`Insufficient resources for instant finish. Missing: ${missingStr}`);
            }


            // 5. Consume instant repair token
            await this.playerResourceService.consumeMultipleResources(repairCosts, userId, tx);

            // 6. Instantly heal the ship to full HP
            // 7. Reset the dock back to 'idle' and clear snapshots/timers
            await this.finalizeRepair(tx, userId, dockIndex, playerShipId, maxHP);
        });
    }

    // ==========================================
    // PRIVATE REUSABLE HELPERS
    // ==========================================

    private async getUnlockedSlotLimit(tx: any, userId: number): Promise<number> {
        const accountCaps = await tx.query.playerAccountCaps.findFirst({
            where: eq(playerAccountCaps.userId, userId)
        });
        const baseSlots = accountCaps?.dockyardRepairBaseSlots ?? 1;
        const bonusSlots = accountCaps?.dockyardRepairBonusSlots ?? 0;
        return Math.min(baseSlots + bonusSlots, 10);
    }

    private async fetchAndValidateRoster(tx: any, userId: number, playerShipId: number, includeTemplate = false) {
        const rosterEntry = await tx.query.rosterEntries.findFirst({
            where: and(
                eq(rosterEntries.userId, userId),
                eq(rosterEntries.playerShipId, playerShipId)
            ),
            with: includeTemplate ? {
                shipTemplate: {
                    columns: { tier: true, shipType: true, weight: true }
                }
            } : undefined
        });

        if (!rosterEntry) {
            throw new Error(`User ${userId} does not own playerShipId ${playerShipId}`);
        }

        const maxHP = (rosterEntry.maxHp * (1 + (0.1 * rosterEntry.limitBreakCount))) + rosterEntry.bonusCapHP;
        return { rosterEntry, maxHP };
    }

    private async finalizeRepair(tx: any, userId: number, dockIndex: number, playerShipId: number, maxHp: number) {
        // 1. Heal ship to full calculated max HP
        await tx.update(rosterEntries)
            .set({ currentHp: maxHp })
            .where(and(
                eq(rosterEntries.userId, userId),
                eq(rosterEntries.playerShipId, playerShipId)
            ));

        // 2. Reset dock back to 'idle' and clear snapshots
        await tx.update(playerRepairDocks)
            .set({
                status: 'idle',
                playerShipId: null,
                hpLostSnapshot: null,
                shipWeightSnapshot: null,
                shipLevelSnapshot: null,
                durationMinutesSnapshot: null,
                startedAt: null,
                endsAt: null,
                updatedAt: new Date(),
            })
            .where(and(
                eq(playerRepairDocks.userId, userId),
                eq(playerRepairDocks.dockIndex, dockIndex)
            ));
    }

    /*
    * This function is called when repairDocks are retrieved
    */
    private async processFinishedRepairs(userId: number, tx: any) {
        const now = new Date();
        const nowTime = now.getTime();

        const activeDocks = await tx.query.playerRepairDocks.findMany({
            where: and(
                eq(playerRepairDocks.userId, userId),
                eq(playerRepairDocks.status, 'repairing')
            ),
            with: {
                rosterEntry: {
                    columns: {
                        playerShipId: true,
                        maxHp: true,
                        limitBreakCount: true,
                        bonusCapHP: true,
                    }
                }
            }
        });

        for (const dock of activeDocks) {
            if (dock.endsAt && dock.endsAt.getTime() <= nowTime && dock.playerShipId && dock.rosterEntry) {
                const rosterEntry = dock.rosterEntry;
                const maxHp = (rosterEntry.maxHp * (1 + (0.1 * rosterEntry.limitBreakCount))) + rosterEntry.bonusCapHP;
                await this.finalizeRepair(tx, userId, dock.dockIndex, dock.playerShipId, maxHp);
            }
        }
    }


    public async initiateRepair(RepairInput: RepairInput) {
        const { playerShipId, userId, dockIndex, instantRepair = false } = RepairInput
        //Confirm ownership.
        //Confirm ship is not fully healed.
        //Initiate heal.
        await db.transaction(async (tx) => {
            // 1. Confirm ownership and fetch roster entry with template
            const { rosterEntry, maxHP } = await this.fetchAndValidateRoster(tx, userId, playerShipId, true);
            // 2. Confirm dock is unlocked via account caps (Server-side validation)
            const maxUnlocked = await this.getUnlockedSlotLimit(tx, userId);
            
            if (dockIndex < 0 || dockIndex >= 10 || dockIndex >= maxUnlocked) {
                throw new Error("This dock slot is locked or invalid!");
            }

            // 3. Check current dock status from the persistent row
            const dockRecord = await tx.query.playerRepairDocks.findFirst({
                where: and(
                    eq(playerRepairDocks.userId, userId),
                    eq(playerRepairDocks.dockIndex, dockIndex)
                )
            });

            if (dockRecord) {
                if (dockRecord.status === 'locked') {
                    throw new Error("This dock slot is locked!");
                }
                if (dockRecord.status !== 'idle') {
                    throw new Error("This dock slot is currently in use!");
                }
            }

            //The calculation for HP should be this. This is not final. 
            //RosterEntry.maxHP * (1 + 0.1*rosterEntry.limitBreakCount) + rosterEntry.bonusCapHP (from duplicates)
            // rosterEntry.bonusCapHP should not grow past shipTemplate.maxBonusCapHP
            // 4. Calculate missing HP and verify ship isn't already fully healed
            //const maxHP = (rosterEntry.maxHp * (1 + (0.1 * rosterEntry.limitBreakCount))) + rosterEntry.bonusCapHP;
            const missingHP = maxHP - rosterEntry.currentHp;

            if (missingHP <= 0) {
                throw new Error("This ship is already at full HP!");
            }

            // 5. Calculate costs and validate resources
            const repairCosts = await this.getRepairCosts(rosterEntry.level, missingHP, rosterEntry.shipTemplate.tier, rosterEntry.shipTemplate.shipType);

            if (instantRepair) {
                repairCosts['instant_repair'] = (repairCosts['instant_repair'] ?? 0) + 1;
            }

            const { hasEnough, missing } = await this.playerResourceService.hasEnoughResources(repairCosts, userId, tx);

            if (!hasEnough) {
                const missingStr = Object.entries(missing)
                    .map(([res, amt]) => `${res}: ${amt}`)
                    .join(", ");
                throw new Error(`Insufficient resources for this repair attempt. Missing: ${missingStr}`);
            }
            // 6. Deduct resources
            await this.playerResourceService.consumeMultipleResources(repairCosts, userId, tx)
            // 7. Trigger instant repair (heal rosterEntry)
            if (instantRepair) {
                // Instantly heal ship; dock remains idle/unaffected
                await this.finalizeRepair(tx, userId, dockIndex, playerShipId, maxHP);
            } else {
                // 8. Calculate Time
                const startedAt = new Date();
                const repairDurationSeconds = await this.getRepairTime(rosterEntry.level, missingHP, rosterEntry.shipTemplate.tier, rosterEntry.shipTemplate.shipType);
                const endsAt = new Date(startedAt.getTime() + repairDurationSeconds * 1000);

                // 9. Update or insert dock record to 'repairing'
                const dockPayload = {
                    status: 'repairing' as const,
                    playerShipId,
                    hpLostSnapshot: missingHP,
                    shipWeightSnapshot: rosterEntry.shipTemplate.weight ?? 0,
                    shipLevelSnapshot: rosterEntry.level,
                    durationMinutesSnapshot: repairDurationSeconds / 60,
                    startedAt,
                    endsAt,
                    updatedAt: new Date(),
                };

                if (dockRecord) {
                    await tx.update(playerRepairDocks).set(dockPayload).where(
                        and(eq(playerRepairDocks.userId, userId), eq(playerRepairDocks.dockIndex, dockIndex))
                    );
                } else {
                    await tx.insert(playerRepairDocks).values({
                        userId,
                        dockIndex,
                        createdAt: new Date(),
                        ...dockPayload,
                    });
                }
            }
        }
        )
    }

    //Retrieve repair docks along with status, and occupancy
    public async getRepairDocksforPlayer(userId: number) {
        return await db.transaction(async (tx) => {
            // Automatically settle any finished repairs before fetching current state
            await this.processFinishedRepairs(userId, tx);

            // 1. Fetch player account capacities to calculate total allowed slots
            const maxUnlockedSlots = await this.getUnlockedSlotLimit(tx, userId);

            // 2. Pure read: Fetch existing active dock records for this user
            const activeDocks = await tx.query.playerRepairDocks.findMany({
                where: eq(playerRepairDocks.userId, userId),
                with: {
                    rosterEntry: {
                        columns: {
                            playerShipId: true,
                            level: true,
                            currentHp: true,
                        },
                        with: {
                            shipTemplate: {
                                columns: {
                                    name: true,
                                    code: true,
                                    shipType: true,
                                }
                            }
                        }
                    }
                }
            });

            // Key active docks by index for O(1) lookup
            const docksMap = new Map(activeDocks.map(d => [d.dockIndex, d]));
            const now = Date.now();
            const completeSlotsArray = [];

            // 3. Build a deterministic 10-slot array based on caps and existing records
            for (let index = 0; index < 10; index++) {
                const isUnlocked = index < maxUnlockedSlots;
                const dock = docksMap.get(index);

                if (!isUnlocked) {
                    completeSlotsArray.push({
                        dockIndex: index,
                        availability: 'locked',
                        playerShipId: null,
                        shipName: null,
                        shipType: null,
                        shipCode: null,
                        level: null,
                        startedAt: null,
                        endsAt: null,
                        isComplete: false,
                    });
                    continue;
                }

                // If unlocked but no row exists in DB yet (or status is idle), treat as available
                if (!dock || dock.status === 'idle') {
                    completeSlotsArray.push({
                        dockIndex: index,
                        availability: 'available',
                        playerShipId: null,
                        shipName: null,
                        shipType: null,
                        shipCode: null,
                        level: null,
                        startedAt: null,
                        endsAt: null,
                        isComplete: false,
                    });
                    continue;
                }

                const remainingMs = dock.endsAt ? dock.endsAt.getTime() - now : 0;
                const roster = dock.rosterEntry;
                const template = roster?.shipTemplate;
                const isComplete = dock.status === 'completed' || (dock.status === 'repairing' && remainingMs <= 0);

                completeSlotsArray.push({
                    dockIndex: index,
                    availability: isComplete ? 'completed' : dock.status,
                    playerShipId: dock.playerShipId,
                    shipName: template?.name ?? 'Unknown Ship',
                    shipType: template?.shipType ?? null,
                    shipCode: template?.code ?? null,
                    level: roster?.level ?? dock.shipLevelSnapshot ?? null,
                    startedAt: dock.startedAt?.toISOString() ?? null,
                    endsAt: dock.endsAt?.toISOString() ?? null,
                    isComplete,
                });
            }

            return completeSlotsArray;
        });
    }
}
