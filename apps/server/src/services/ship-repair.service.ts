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
    equipmentTemplates
} from '../db/schema';
import { eq, max, and, sql, lt } from 'drizzle-orm';
import { db } from '../db/client';
import { ShipType, AllResourceTypes } from '@deephorizon/shared'
import { ResourceService } from './resource.service';

interface RepairInput {
    playerShipId: number;
    userId: number;
}
export class ShipRepairService {
    constructor(
        private readonly playerResourceService: ResourceService
    ) { }

    public async initiateRepair(RepairInput: RepairInput, tx?: any){
            const client = tx ?? db;
            const playerShipId = RepairInput.playerShipId
            const userId = RepairInput.userId
            
            //Confirm ownership.
            //Confirm ship is not fully healed.
            //Initiate heal.
            await db.transaction(async (tx) =>{
                const result = await tx.query.rosterEntries.findFirst({
                    where: and(
                        eq(rosterEntries.userId, userId),
                        eq(rosterEntries.playerShipId,playerShipId)
                    )
                })

                if (!result){
                    throw new Error(`User ${userId} does not own a ${playerShipId}`);
                }







            })

        }

    //Retrieve currently in repair

    //Retrieve repair docks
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
