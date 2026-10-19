
import {
    shipPoolAssignments,
    rosterEntries,
    shipTemplates,
    craftingPoolEnum,
    playerAccountCaps,
    shipyardSlot,
    shipTemplateEquipmentSlots,
    playerBaseFacilities,
    playerEquipment,
    rosterEquipmentAssignments,
    shipEquipmentRestrictions,
    playerRepairDocks
} from '../db/schema';
import { eq, max, and, asc, sql, inArray, notInArray, isNull } from 'drizzle-orm';
import { db } from '../db/client'; // Adjust path to your drizzle client
import { PlayerRoster } from '@deephorizon/shared'
import { getRequiredExpForShipLevel } from '../utils/expUtils';

export class PlayerRosterService {
    public async getPlayerLightShipRoster(userId: number): Promise<any> {
        const playerRoster = await db.query.rosterEntries.findMany({
            where: eq(rosterEntries.userId, userId),
            with: {
                // 1. Pull the ship template
                shipTemplate: {
                    columns: {
                        name: true, // Only fetch the name to keep the payload light
                        nationality: true,
                        shipType: true,
                        launchYear: true,
                        speed: true,
                        range: true,
                    }
                },
                // 2. Pull the equipment slots assigned to this ship
                equipmentAssignments: {
                    columns: {
                        slotIndex: true,
                        planesAllocated: true,
                    },
                    with: {
                        // 3. Pull the actual weapon/gear instance mounted in that slot
                        equipmentInstance: {
                            columns: {
                                id: true,
                                equipmentTemplateCode: true,
                                upgradeLevel: true,
                                isLocked: true,
                            }
                        }
                    }
                },
                fleetMember: {
                    columns: {}, // Don't leak fleet_members PK or internal columns
                    with: {
                        fleet: {
                            columns: {
                                fleetNumber: true, // Pull only fleetNumber
                            },
                        },
                    },
                },
            }
        })
        if (playerRoster.length == 0)
            return null


        // console.log(playerRoster)
        // console.dir(playerRoster, { depth: null });

        return playerRoster.map(entry => ({
            ...entry,
            name: entry.shipTemplate?.name || 'Unknown Ship',
            nationality: entry.shipTemplate?.nationality || 'Unknown',
            shipType: entry.shipTemplate?.shipType || 'destroyer',
            launchYear: entry.shipTemplate?.launchYear || 1900,
            isLocked: entry.isLocked,
            requiredExp: getRequiredExpForShipLevel(entry.level),

            // hp: entry.currentHp,
            // fp: entry.currentFirepower,
            // tp: entry.currentTorpedo,
            // aa: entry.currentAa,
            // armor: entry.currentArmor,
            speed: entry.shipTemplate?.speed,
            range: entry.shipTemplate?.range,

            //Remove nested objects that are not needed for this.
            shipTemplate: undefined,
            equipmentAssignments: undefined,
            assignedFleetNumber: entry.fleetMember?.fleet?.fleetNumber ?? null,
            equipment: entry.equipmentAssignments.map(assignment => ({
                slotIndex: assignment.slotIndex,
                id: assignment.equipmentInstance?.id ?? null,
                code: assignment.equipmentInstance?.equipmentTemplateCode ?? null,
                isLocked: assignment.equipmentInstance?.isLocked ?? false, // Defaults to false if empty slot
            })
            )
        }));
    }
    public async getPlayerDetailedShipRoster(userId: number): Promise<PlayerRoster | null> {
        // 1. Fetch global restrictions, roster, AND active repair runs concurrently
    const [globalTypeRestrictions, activeRepairRuns, playerRoster] = await Promise.all([
        db.query.shipEquipmentRestrictions.findMany({
            where: isNull(shipEquipmentRestrictions.shipTemplateCode),
            columns: {
                shipType: true,
                allowedEquipmentType: true,
            },
        }),
        db.query.playerRepairDocks.findMany({
            where: and(
                eq(playerRepairDocks.userId, userId),
                // Filter out past runs if they expire automatically. 
                // If ships stay locked until manually claimed, remove the `gt` condition below.
                // gt(playerRepairDocks.endsAt, now) 
            ),
            columns: {
                playerShipId: true,
                dockIndex: true,
                endsAt: true,
            },
        }),
        db.query.rosterEntries.findMany({
            where: eq(rosterEntries.userId, userId),
            orderBy: [asc(rosterEntries.playerShipId)],
            with: {
                shipTemplate: {
                    columns: {
                        name: true,
                        nationality: true,
                        originalShipCode: true,
                        shipType: true,
                        launchYear: true,
                        tier: true,
                        speed: true,
                        range: true,
                        totalFuel: true,
                        totalAmmo: true,
                        rarity: true,
                        slotCount: true,
                        maxBonusCapHP: true,
                        capFirepower: true,
                        capTorpedo: true,
                        capAA: true,
                        capArmor: true,
                        capEvasion: true,
                        capASW: true,
                        capLOS: true,
                        capLuck: true,
                    },
                    with: {
                        shipEquipmentRestrictions: {
                            columns: {
                                allowedEquipmentType: true,
                            }
                        }
                    }
                },
                equipmentAssignments: {
                    columns: {
                        slotIndex: true,
                        planesAllocated: true,
                    },
                    with: {
                        equipmentInstance: {
                            columns: {
                                id: true,
                                equipmentTemplateCode: true,
                                upgradeLevel: true,
                                isLocked: true,
                            },
                            with: {
                                template: {
                                    columns: {
                                        code: true,
                                        name: true,
                                        type: true,
                                        behaviorKey: true,
                                        nationality: true,
                                        baseStats: true,
                                        statMilestones: true,
                                        statMultiplierPerLevel: true,
                                        speed: true,
                                        range: true,
                                    }
                                }
                            }
                        }
                    }
                },
                fleetMember: {
                    columns: {},
                    with: {
                        fleet: {
                            columns: {
                                fleetNumber: true,
                                slotIndex: true
                            },
                        },
                    },
                },
            }
        })
    ]);

        if (playerRoster.length === 0) {
            return null;
        }
        // Map global restrictions by shipType
        const globalTypeMap = new Map<string, string[]>();
        for (const rule of globalTypeRestrictions) {
            if (!rule.shipType) continue;
            const existing = globalTypeMap.get(rule.shipType) ?? [];
            existing.push(rule.allowedEquipmentType);
            globalTypeMap.set(rule.shipType, existing);
        }
        // Map active repairs by playerShipId for O(1) lookup
        const activeRepairMap = new Map<number, { dockIndex: number; endsAt: string }>();
        for (const repair of activeRepairRuns) {
            if (!repair || repair.playerShipId == null || !repair.endsAt) {
                continue;
            }

            activeRepairMap.set(repair.playerShipId, {
                dockIndex: repair.dockIndex,
                endsAt: repair.endsAt.toISOString(),
            });
        }

        // console.log(playerRoster)
        //console.dir(playerRoster, { depth: null });

        return playerRoster.map(({
            shipTemplate,
            fleetMember,
            equipmentAssignments,
            currentExp,
            totalExp,
            createdAt,
            updatedAt,
            limitBreakCount,
            ...rest
        }) => {
            const currentShipType = shipTemplate?.shipType ?? 'destroyer';

            // 1. Base class allowed equipment types
            const baseClassTypes = globalTypeMap.get(currentShipType) ?? [];

            // 2. Variant-specific allowed equipment types
            const variantTypes = shipTemplate?.shipEquipmentRestrictions?.map(
                (r) => r.allowedEquipmentType
            ) ?? [];

            // 3. Merge into a unique array of type strings
            const allowedEquipmentTypes = Array.from(
                new Set([...baseClassTypes, ...variantTypes])
            );
            
            // Check if this ship is currently in repair
            const repairInfo = activeRepairMap.get(rest.playerShipId);
            // Limit break multiplier factor: (1 + 0.1 * limitBreakCount)
            const lbFactor = 1 + (0.1 * (limitBreakCount ?? 0));
            // Spread the safe remaining entry fields (id, userId, level, etc.)
            return {
                ...rest,
                limitBreakCount,
                // // API serialization safety
                currentExp: currentExp.toString(),
                requiredExp: getRequiredExpForShipLevel(rest.level).toString(),
                totalExp: totalExp.toString(),
                createdAt: createdAt.toISOString(),
                updatedAt: updatedAt.toISOString(),

                
                // Repair status metadata
                isRepairing: !!repairInfo,
                repairDockIndex: repairInfo?.dockIndex ?? null,
                repairEndsAt: repairInfo?.endsAt ?? null,

                // Flattened Template Specs & Cap Stats
                name: shipTemplate?.name ?? 'Unknown Ship',
                nationality: shipTemplate?.nationality ?? 'Unknown',
                originalShipCode: shipTemplate?.originalShipCode ?? 'Unknown',
                shipType: shipTemplate?.shipType ?? 'destroyer',
                launchYear: shipTemplate?.launchYear ?? 1900,
                tier: shipTemplate?.tier ?? 1,
                speed: shipTemplate?.speed ?? 'slow',
                range: shipTemplate?.range ?? 'short',
                totalFuel: shipTemplate?.totalFuel ?? 0,
                totalAmmo: shipTemplate?.totalAmmo ?? 0,
                rarity: shipTemplate?.rarity ?? 1,
                slotCount: shipTemplate?.slotCount ?? 0,
                maxBonusCapHP: shipTemplate?.maxBonusCapHP ?? 0,
                capFirepower: Math.round((shipTemplate?.capFirepower ?? 0) * lbFactor),
                capTorpedo: Math.round((shipTemplate?.capTorpedo ?? 0) * lbFactor),
                capAA: Math.round((shipTemplate?.capAA ?? 0) * lbFactor),
                capArmor: Math.round((shipTemplate?.capArmor ?? 0) * lbFactor),
                capEvasion: Math.round((shipTemplate?.capEvasion ?? 0) * lbFactor),
                capASW: Math.round((shipTemplate?.capASW ?? 0) * lbFactor),
                capLOS: Math.round((shipTemplate?.capLOS ?? 0) * lbFactor),
                capLuck: Math.round((shipTemplate?.capLuck ?? 0) * lbFactor),

                allowedEquipmentTypes,
                // Mapped Equipment Array
                equipment: equipmentAssignments.map(assignment => ({
                    slotIndex: assignment.slotIndex,
                    planesAllocated: assignment.planesAllocated,
                    equipmentId: assignment.equipmentInstance?.id ?? null,
                    code: assignment.equipmentInstance?.equipmentTemplateCode ?? null,
                    upgradeLevel: assignment.equipmentInstance?.upgradeLevel ?? null,
                    isLocked: assignment.equipmentInstance?.isLocked ?? false,
                    template: assignment.equipmentInstance?.template ?? null,
                })),
                assignedFleetNumber: fleetMember?.fleet?.fleetNumber ?? null,
            };
        });
    }

    public async getPlayerShipEquipment(userId: number, playerShipId: number): Promise<any> {
        const shipEquipment = await db.query.rosterEquipmentAssignments.findMany({
            where:
                and(eq(rosterEquipmentAssignments.userId, userId),
                    eq(rosterEquipmentAssignments.playerShipId, playerShipId)
                ),
        })
        if (!shipEquipment)
            return null
        return shipEquipment
    }



    /**
     * Deletes ships from the player's roster.
     * Optionally deletes any associated roster equipment assignments.
     * 
     * @param userId - The ID of the player
     * @param playerShipIds - Array of ship IDs to remove
     * @param deleteEquipment - If true, deletes associated equipment assignments. Defaults to true.
     */
    public async deleteShipFromPlayerRoster(userId: number, playerShipIds: number[], deleteEquipment: boolean = true): Promise<any> {
        // Safety check: ensure we actually have IDs to process
        if (!playerShipIds || playerShipIds.length === 0) {
            return { success: false, message: "No ship IDs provided." };
        }
        // Wrap the entire flow in a transaction to guarantee atomic execution
        return await db.transaction(async (tx) => {
            // 1. Fetch matching roster entries to check lock statuses
            const matchingShips = await tx.query.rosterEntries.findMany({
                where: and(
                    eq(rosterEntries.userId, userId),
                    inArray(rosterEntries.playerShipId, playerShipIds)
                )
            });

            if (matchingShips.length === 0) {
                tx.rollback();
                return { success: false, message: "No matching roster entries found to delete." };
            }

            // 2. Redundancy Check A: Abort if ANY targeted ship is locked
            const lockedShips = matchingShips.filter(ship => ship.isLocked === true);
            if (lockedShips.length > 0) {
                const lockedIds = lockedShips.map(s => s.id).join(', ');
                throw new Error(`Deletion aborted. The following ships are locked: [${lockedIds}]`);
            }

            const validShipIds = matchingShips.map(ship => ship.id);

            // 3. Fetch assignments for these ships to inspect their attached gear
            const assignments = await tx.query.rosterEquipmentAssignments.findMany({
                where: and(
                    eq(rosterEquipmentAssignments.userId, userId),
                    inArray(rosterEquipmentAssignments.playerShipId, validShipIds)
                )
            });

            const equipmentIds = assignments
                .map(a => a.playerEquipmentId)
                .filter((id): id is number => id !== null);

            // 4. Redundancy Check B: Inspect the underlying equipment lock status
            if (equipmentIds.length > 0) {
                const equippedItems = await tx.query.playerEquipment.findMany({
                    where: and(
                        eq(playerEquipment.userId, userId),
                        inArray(playerEquipment.id, equipmentIds)
                    )
                });

                const lockedEquipment = equippedItems.filter(item => item.isLocked === true);

                if (lockedEquipment.length > 0) {
                    const lockedEquipIds = lockedEquipment.map(item => item.id).join(', ');
                    throw new Error(`Deletion aborted. The targeted ships contain locked equipment: [${lockedEquipIds}]`);
                }

                // 5. If check passes and deleteEquipment is true, destroy the actual physical inventory records
                if (deleteEquipment) {
                    await tx.delete(playerEquipment)
                        .where(
                            and(
                                eq(playerEquipment.userId, userId),
                                inArray(playerEquipment.id, equipmentIds)
                            )
                        );
                }
            }

            // 6. ALWAYS clear the slot assignments table for these ships (whether items were destroyed or unequipped)
            if (assignments.length > 0) {
                await tx.delete(rosterEquipmentAssignments)
                    .where(
                        and(
                            eq(rosterEquipmentAssignments.userId, userId),
                            inArray(rosterEquipmentAssignments.playerShipId, validShipIds)
                        )
                    );
            }

            // 7. Delete the ships themselves
            await tx.delete(rosterEntries)
                .where(
                    and(
                        eq(rosterEntries.userId, userId),
                        inArray(rosterEntries.id, validShipIds)
                    )
                );

            return {
                success: true,
                message: `Successfully deleted ${validShipIds.length} ship(s) and cleared their slots. ${deleteEquipment ? 'Associated equipment was permanently deleted.' : 'Associated equipment was returned to inventory.'
                    }`
            };
        });
    }

    public async getPlayerEquipmentRoster(userId: number, getEquipped: boolean = false): Promise<any> {
        // 1. Fetch all equipment IDs currently assigned to any ship slot for this user
        const activeAssignments = await db.query.rosterEquipmentAssignments.findMany({
            columns: {
                playerEquipmentId: true,
            },
            where: eq(rosterEquipmentAssignments.userId, userId),
        });

        // Extract the IDs into a flat array of numbers
        const assignedEquipmentIds = activeAssignments
            .map((a) => a.playerEquipmentId)
            .filter((id): id is number => id !== null);

        // 2. Dynamically build the where conditions
        const conditions = [eq(playerEquipment.userId, userId)];

        // If filtering for the scrap screen, omit items actively in use on ships.
        // Locked items (isLocked: true) REMAIN in the array so the UI can display them as locked.
        if (!getEquipped && assignedEquipmentIds.length > 0) {
            conditions.push(notInArray(playerEquipment.id, assignedEquipmentIds));
        }
        // 3. Query inventory with deep relations for base stats & level modifiers
        const rawInventory = await db.query.playerEquipment.findMany({
            where: and(...conditions),
            with: {
                template: true, // equipmentTemplates contains baseStats and statMilestones as JSONB
            assignments: {
                with: {
                    rosterEntry: {
                        columns: {
                            playerShipId: true,
                            level: true,
                        },
                        with: {
                            shipTemplate: {
                                columns: {
                                    name: true,
                                },
                            },
                            fleetMember: {
                                with: {
                                    // Assumes the relation on fleetMembers to fleets is named 'fleet'
                                    fleet: {
                                        columns: {
                                            fleetNumber: true,
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    });
        //console.dir(rawInventory, { depth: null });
        // console.log("Next")
        // 4. Map and separate base stats from accumulated upgrade deltas
        return rawInventory.map((item) => {
            const baseTemplate = item.template;
            const currentLevel = item.upgradeLevel;

            const baseStats: Record<string, number> = {};
            const upgradeStatsDelta: Record<string, number> = {};

            // Populate base stats from the template JSONB dictionary
            if (baseTemplate?.baseStats) {
                for (const [statKey, statValue] of Object.entries(baseTemplate.baseStats)) {
                    baseStats[statKey] = Number(statValue);
                }
            }

            // Accumulate the milestone deltas up to the item's current level
            if (baseTemplate?.statMilestones && currentLevel > 0) {
                for (const milestone of baseTemplate.statMilestones) {
                    if (milestone.level <= currentLevel && milestone.stats) {
                        for (const [statKey, statDelta] of Object.entries(milestone.stats)) {
                            if (statDelta != null) {
                                upgradeStatsDelta[statKey] = (upgradeStatsDelta[statKey] || 0) + Number(statDelta);
                            }
                        }
                    }
                }
            }
            let equippedBy = null;
            if (item.assignments && item.assignments.length > 0) {
                const activeRosterEntry = item.assignments[0].rosterEntry;
                if (activeRosterEntry) {
                    equippedBy = {
                        playerShipId: activeRosterEntry.playerShipId,
                        name: activeRosterEntry.shipTemplate?.name,
                        level: activeRosterEntry.level,
                        fleetNumber: activeRosterEntry.fleetMember?.fleet?.fleetNumber ?? null,
                    };
                }
            }
            
            return {
                id: item.id,
                userId: item.userId,
                equipmentTemplateCode: item.equipmentTemplateCode,
                upgradeLevel: item.upgradeLevel,
                isLocked: item.isLocked,
                name: baseTemplate?.name,
                description: baseTemplate?.description,
                type: baseTemplate?.type,
                rarity: baseTemplate?.rarity,
                speed: baseTemplate?.speed,
                range: baseTemplate?.range,
                nationality: baseTemplate?.nationality,
                isEquipped: assignedEquipmentIds.includes(item.id),
                equippedBy, 
                baseStats,
                upgradeStatsDelta,
            };
        });
    }


    //Probably going to put the equipment roster stuff in here as well.
    //Fleet handling will... probably stay in fleet.service.ts. This means the fleet structuring/restructuring, and the templates.
}

