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
import { eq, max, and, sql, lt } from 'drizzle-orm';
import { db } from '../db/client';
import { ShipType, AllResourceTypes, calculateRepairCosts, calculateRepairTime } from '@deephorizon/shared'
import { ResourceService } from './resource.service';

interface RepairInput {
    playerShipId: number;
    userId: number;
    dockIndex: number;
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

    public async instantFinishRepair(RepairInput: RepairInput, tx?: any){
        throw new Error("Not implemented");
    }

    public async claimRepair(dockIndex: number[], userId:number){
        
    }

    public async initiateRepair(RepairInput: RepairInput) {
        const { playerShipId, userId, dockIndex } = RepairInput
        //Confirm ownership.
        //Confirm ship is not fully healed.
        //Initiate heal.
        await db.transaction(async (tx) => {
            const result = await tx.query.rosterEntries.findFirst({
                where: and(
                    eq(rosterEntries.userId, userId),
                    eq(rosterEntries.playerShipId, playerShipId)
                )
            })

            if (!result) {
                throw new Error(`User ${userId} does not own a ${playerShipId}`);
            }

            const accountCaps = await tx.query.playerAccountCaps.findFirst({
                where: eq(playerAccountCaps.userId, userId)
            });
            const maxUnlocked = (accountCaps?.dockyardRepairBaseSlots ?? 1) + (accountCaps?.dockyardRepairBonusSlots ?? 0);

            if (dockIndex >= maxUnlocked) {
                throw new Error("This dock slot is locked!");
            }

            const existingRepair = await tx.query.playerRepairDocks.findFirst({
                where: and(
                    eq(playerRepairDocks.userId, userId),
                    eq(playerRepairDocks.dockIndex, dockIndex),
                )
            })
            //if existingRepair is an undefined object, then it means the dock is not occupied
            if (existingRepair) {
                throw new Error("This dock slot is currently in use!");
            }
            const rosterEntry = await tx.query.rosterEntries.findFirst({
                where: and(
                    eq(rosterEntries.userId, userId),
                    eq(rosterEntries.playerShipId, playerShipId)
                ),
                with: {
                    shipTemplate: {
                        columns: {
                            tier: true,
                            shipType: true,
                            weight: true,
                        }
                    },
                },
            });
            if (!rosterEntry){
                throw Error (`Missing record entry for this ship. playerShipId:${playerShipId}, #UserID:${userId}. Does it exist? or does the current player not own this ship? `)
            }
            //The calculation for HP should be this. This is not final. 
            //RosterEntry.maxHP * (1 + 0.1*rosterEntry.limitBreakCount) + rosterEntry.bonusCapHP (from duplicates)
            // rosterEntry.bonusCapHP should not grow past shipTemplate.maxBonusCapHP
            const missingHP = (rosterEntry.maxHp *(1 +(0.1*rosterEntry.limitBreakCount)))+ rosterEntry.bonusCapHP - rosterEntry.currentHp

            const repairCosts = await this.getRepairCosts(rosterEntry.level, missingHP, rosterEntry.shipTemplate.tier, rosterEntry.shipTemplate.shipType)
            const { hasEnough, missing } = await this.playerResourceService.hasEnoughResources(repairCosts, userId, tx);
            if (!hasEnough) {
                const missingStr = Object.entries(missing)
                    .map(([res, amt]) => `${res}: ${amt}`)
                    .join(", ");
                throw new Error(`Insufficient resources for this repair attempt. Missing: ${missingStr}`);
            }
            
            const startedAt = new Date();
            const repairDurationSeconds = await this.getRepairTime(rosterEntry.level, missingHP, rosterEntry.shipTemplate.tier, rosterEntry.shipTemplate.shipType)
            const endsAt = new Date(startedAt.getTime() + repairDurationSeconds * 1000);

            await this.playerResourceService.consumeMultipleResources(repairCosts, userId, tx)

            await tx.insert(playerRepairDocks)
                .values({
                    userId: userId,
                    playerShipId: playerShipId,
                    dockIndex: dockIndex,
                    
                    hpLostSnapshot: missingHP,
                    shipWeightSnapshot: rosterEntry.shipTemplate.weight ?? 0,
                    shipLevelSnapshot: rosterEntry.level,
                    durationMinutesSnapshot: repairDurationSeconds/60,
                    startedAt: startedAt,
                    endsAt: endsAt,
                    createdAt: new Date (),
                    updatedAt: new Date ()
                })
            }
        )
    }

    //Retrieve repair docks along with status, and occupancy
    public async getRepairDocksforPlayer(userId: number) {
        // 1. Fetch player account capacities to calculate total allowed slots
        const accountCaps = await db.query.playerAccountCaps.findFirst({
            where: eq(playerAccountCaps.userId, userId)
        });

        // Fallback to base values if no specific caps row exists yet
        const baseSlots = accountCaps?.dockyardRepairBaseSlots ?? 1; // adjust default base as needed
        const bonusSlots = accountCaps?.dockyardRepairBonusSlots ?? 0;

        // Total unlocked slots clamped to a maximum of 10
        const maxUnlockedSlots = Math.min(baseSlots + bonusSlots, 10);

        // 2. Fetch the slots currently in use
        const activeSlots = await db.query.playerRepairDocks.findMany({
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

        // Key the active slots by index for $O(1)$ lookups while building the array
        const activeSlotsMap = new Map<number, typeof activeSlots[number]>(
            activeSlots.map(slot => [slot.dockIndex, slot])
        );

        const now = Date.now();
        const totalSlotsCount = 10;
        const completeSlotsArray = [];

        // 3. Build a deterministic 10-slot array
        for (let index = 0; index < totalSlotsCount; index++) {
            const isUnlocked = index < maxUnlockedSlots;
            const activeRepair = activeSlotsMap.get(index);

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

            if (!activeRepair) {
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

            const remainingMs = activeRepair.endsAt.getTime() - now;
            const roster = activeRepair.rosterEntry;
            const template = roster?.shipTemplate;

            completeSlotsArray.push({
                dockIndex: index,
                availability: 'occupied',
                playerShipId: activeRepair.playerShipId,
                shipName: template?.name ?? 'Unknown Ship',
                shipType: template?.shipType ?? null,
                shipCode: template?.code ?? null,
                level: roster?.level ?? activeRepair.shipLevelSnapshot,
                startedAt: activeRepair.startedAt.toISOString(),
                endsAt: activeRepair.endsAt.toISOString(),
                isComplete: remainingMs <= 0,
            });
        }
        return completeSlotsArray
    }


}
