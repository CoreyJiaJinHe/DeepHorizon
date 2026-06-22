
import { sql, type Table, getTableColumns, eq, and, gt, gte, lt, lte } from "drizzle-orm";
import { db } from "../client";
import {
    users,
    worldTemplates,
    worldStages,
    worldStageNodes,
    worldStageRouteBranches,

    shipTemplates,
    equipmentTemplates,
    rosterEntries,


    playerEquipment,

    fleetPresetMembers,
    fleetPresets,

    fleetMembers,


} from "../schema";
/**
 * Dynamically builds a full `set` update payload for `onConflictDoUpdate`
 * Automatically maps schema changes and handles column conversions.
 * 
 * @param table The Drizzle table object (e.g., shipTemplates, users, items)
 * @param conflictKeys Keys that trigger the conflict (will be excluded from the update)
 */
export function syncColumnsOnConflict<T extends Table>(
    table: T,
    conflictKeys: (keyof T['_']['columns'])[]
) {
    // getTableColumns() handles the underlying structural metadata mapping natively
    const columns = getTableColumns(table);
    const updateSet: Record<string, any> = {};

    // Add keys that should NEVER be updated on an upsert
    const blacklistedKeys = [...conflictKeys, 'id', 'createdAt', 'created_at'];
    for (const columnName in columns) {
        if (blacklistedKeys.includes(columnName)) {
            continue;
        }
        // Automatically skip primary keys/uniques causing the conflict
        if (conflictKeys.includes(columnName as keyof T['_']['columns'])) {
            continue;
        }

        const dbColumnName = columns[columnName].name;
        // Map the JS property name to the raw SQL excluded counterpart
        updateSet[columnName] = sql.raw(`excluded.${dbColumnName}`);
    }
    if (Object.keys(updateSet).length === 0 && conflictKeys.length > 0) {
        const fallbackKey = String(conflictKeys[0]);
        const dbColumnName = columns[fallbackKey].name;
        updateSet[fallbackKey] = sql.raw(`excluded.${dbColumnName}`);
    }
    return updateSet;
}

export async function seedUsers(){
    return await ensureUser("test_admiral", "dev_only_hash_change_me");
}

export async function ensureUser(username: string, passwordHash: string) {
    await db
        .insert(users)
        .values({ username, passwordHash })
        .onConflictDoNothing({ target: users.username });

    const row = await db.query.users.findFirst({
        where: eq(users.username, username),
    });

    if (!row) {
        throw new Error("Failed to create or fetch seeded user");
    }

    return row;
}

export async function getWorld(worldStr: string) {
    const world = await db.query.worldTemplates.findFirst({
        where: eq(worldTemplates.name, worldStr),
    });

    if (!world) {
        throw new Error(`Seed world template missing: ${worldStr}`);
    }
    return world
}

export async function getWorldStage(worldID: number, worldStageID: number) {
    const stage11 = await db.query.worldStages.findFirst({
        where: and(
            eq(worldStages.worldTemplateId, worldID),
            eq(worldStages.id, worldStageID)
        ),
    });

    if (!stage11) {
        throw new Error(`Seed world stage missing: World ${worldID} Stage ${worldStageID}`);
    }
    return stage11
}

export async function getWorldStageNode(worldID: number, stageID: number, nodeCode: string) {
    const node = await db.query.worldStageNodes.findFirst({
        where: and(
            eq(worldStageNodes.worldTemplateId, worldID), // Matches your primary key
            eq(worldStageNodes.worldStageId, stageID),     // Matches your primary key
            eq(worldStageNodes.nodeCode, nodeCode)
        ),
    });
    if (!node) {
        throw new Error(`Seed world stage node missing: World ${worldID} Stage ${stageID} Node ${nodeCode}`);
    }
    return node;
}

export async function getStageNavigationGraph(worldId: number, stageId: number) {
    const stageData = await db.query.worldStages.findFirst({
        where: (stages, { and, eq }) => and(
            eq(stages.worldTemplateId, worldId),
            eq(stages.id, stageId)
        ),
        with: {
            // Pulls every node in this stage sorted by its processing order
            nodes: {
                orderBy: (nodes, { asc }) => [asc(nodes.nodeIndex)],
            },
            // Pulls all routing branches in this stage ordered by priority
            branches: {
                orderBy: (branches, { asc }) => [asc(branches.priority)],
                with: {
                    toNode: true,   // Resolves the destination node directly
                    fromNode: true, // Resolves the origin node directly
                }
            }
        }
    });

    if (!stageData) {
        throw new Error(`Stage execution context not found: W${worldId}-S${stageId}`);
    }

    return stageData;
}


export async function getSpecificNodeWithPaths(
    worldId: number,
    stageId: number,
    nodeId: number
) {
    const nodeData = await db.query.worldStageNodes.findFirst({
        where: (nodes, { and, eq }) => and(
            eq(nodes.worldTemplateId, worldId),
            eq(nodes.worldStageId, stageId),
            eq(nodes.id, nodeId)
        ),
        with: {
            // Resolves all possible forks originating from this node, sorted by priority
            outgoingBranches: {
                orderBy: (branches, { asc }) => [asc(branches.priority)],
                with: {
                    toNode: true // Shows where each specific condition path goes
                }
            }
        }
    });

    if (!nodeData) {
        throw new Error(`Node path not found: W${worldId}-S${stageId}-N${nodeId}`);
    }

    return nodeData;
}



export async function getShipTemplateByID(shipTemplateID: number) {
    const shipTemplate = await db.query.shipTemplates.findFirst({ where: eq(shipTemplates.id, shipTemplateID) });
    if (!shipTemplate) throw new Error(`Seed ship template missing: ${shipTemplateID}`);
    return shipTemplate
}
export async function getShipTemplateByCodeName(shipTemplateCodeName: string) {
    const shipTemplate = await db.query.shipTemplates.findFirst({ where: eq(shipTemplates.code, shipTemplateCodeName) });
    if (!shipTemplate) throw new Error(`Seed ship template missing: ${shipTemplateCodeName}`);
    return shipTemplate
}



export async function getShipRoster(playerShipId: number, userID: number) {

    const ship = await db.query.rosterEntries.findFirst({
        where: (rosterEntries, { and, eq }) =>
            and(eq(rosterEntries.playerShipId, playerShipId), eq(rosterEntries.userId, userID))
    });
    // const ship = await db.query.rosterEntries.findFirst({where: eq(rosterEntries.id, serialID)})
    if (!ship) throw new Error(`Seed roster ship missing: ${playerShipId}`)
    return ship
}

export async function getPlayerShipRoster(userID: number) {
    const ships = await db.select()
        .from(rosterEntries)
        .where(eq(rosterEntries.userId, userID))

    if (!ships) {
        throw new Error(`Player ${userID} has no ships in their roster.`)
    }
    return ships
}

export async function getEquipmentTemplate(equipmentTemplateCodeName: string) {
    const equipmentTemplate = await db.query.equipmentTemplates.findFirst({
        where: eq(equipmentTemplates.code, equipmentTemplateCodeName),
    });
    if (!equipmentTemplate) {
        throw new Error(`Seed equipment template missing: ${equipmentTemplateCodeName}`);
    }
    return equipmentTemplate
}

export async function getEquipmentRoster(equipmentTemplateCode: string, userID: number) {
    const result = await db.select()
        .from(playerEquipment)
        .where(and(eq(playerEquipment.userId, userID), (eq(playerEquipment.equipmentTemplateCode, equipmentTemplateCode))))

    const equipment = result[0];
    if (!equipment) {
        throw new Error(`Player ${userID} does not have equipment ${equipmentTemplateCode}`)
    }
    return equipment
}


export async function getPresetFleet(userId: number, targetFleetPresetId: number) {
    const userFleetMembers = await db
        .select({
            member: fleetPresetMembers,
            presetName: fleetPresets.name,
        })
        .from(fleetPresetMembers)
        .innerJoin(fleetPresets, eq(fleetPresetMembers.fleetPresetId, fleetPresets.id))
        .where(
            and(
                eq(fleetPresets.id, targetFleetPresetId),
                eq(fleetPresets.userId, userId) // Keeps it secure so users can't spy on other users' fleets
            )
        );

    //V2. Relational query way.
    const fleetWithFullDetails = await db.query.fleetPresets.findFirst({
        where: (fleetPresets, { and, eq }) => and(
            eq(fleetPresets.id, targetFleetPresetId),
            eq(fleetPresets.userId, userId)
        ),
        with: {
            members: {
                orderBy: (members, { asc }) => [asc(members.slotIndex)], // Keep party order correct (0 to 5)
                with: {
                    shipDetails: true, // This nests the full rosterEntry object inside each member!
                },
            },
        },
    });

    if (!userFleetMembers) {
        throw new Error(``)
    }

}




/**
 * Enforces Rule 1 & 2: Adds a ship to a fleet while keeping indices 0-5.
 * Max fleet size is 6.
 */
export async function addMemberToFleet(fleetId: number, rosterEntryId: number) {
    return await db.transaction(async (tx) => {
        // 1. Check current fleet size
        const currentMembers = await tx.query.fleetMembers.findMany({
            where: eq(fleetMembers.fleetId, fleetId),
        });

        if (currentMembers.length >= 6) {
            throw new Error("Fleet is full. Maximum size is 6 members.");
        }

        // Rule 2: Remove from any existing fleet first (handles implicit reassignment)
        await tx
            .delete(fleetMembers)
            .where(eq(fleetMembers.rosterEntryId, rosterEntryId));

        // Next contiguous slot index is exactly equal to the current count
        const nextSlotIndex = currentMembers.length;

        // Insert new member
        await tx.insert(fleetMembers).values({
            fleetId,
            rosterEntryId,
            slotIndex: nextSlotIndex,
        });

        return { success: true, slotIndex: nextSlotIndex };
    });
}

/**
 * Rule 4: Moves a member within the SAME fleet and shifts rows to stay contiguous.
 * Handles both moving up (e.g., index 1 to 4) and down (e.g., index 4 to 1).
 */
export async function moveFleetMemberSlot(
    fleetId: number,
    rosterEntryId: number,
    targetSlot: number
) {
    if (targetSlot < 0 || targetSlot > 5) {
        throw new Error("Slot index out of bounds (0-5).");
    }

    return await db.transaction(async (tx) => {
        // 1. Get the member's current slot
        const member = await tx.query.fleetMembers.findFirst({
            where: and(
                eq(fleetMembers.fleetId, fleetId),
                eq(fleetMembers.rosterEntryId, rosterEntryId)
            ),
        });

        if (!member) throw new Error("Member not found in fleet.");
        const currentSlot = member.slotIndex;
        if (currentSlot === targetSlot) return { success: true };

        // Verify target slot doesn't exceed the last valid contiguous index
        const totalCount = await tx.query.fleetMembers.findMany({
            where: eq(fleetMembers.fleetId, fleetId),
        });
        if (targetSlot >= totalCount.length) {
            throw new Error("Target slot breaches contiguous ordering.");
        }

        // 2. Clear the target's unique index constraint temporarily by setting current item out of bounds
        await tx
            .update(fleetMembers)
            .set({ slotIndex: -1 })
            .where(eq(fleetMembers.id, member.id));

        // 3. Shift intermediate slots to make room
        if (currentSlot < targetSlot) {
            // Moving down the list: shift items between current and target UP (-1)
            await tx
                .update(fleetMembers)
                .set({ slotIndex: sql`${fleetMembers.slotIndex} - 1` })
                .where(
                    and(
                        eq(fleetMembers.fleetId, fleetId),
                        gt(fleetMembers.slotIndex, currentSlot),
                        lte(fleetMembers.slotIndex, targetSlot)
                    )
                );
        } else {
            // Moving up the list: shift items between target and current DOWN (+1)
            await tx
                .update(fleetMembers)
                .set({ slotIndex: sql`${fleetMembers.slotIndex} + 1` })
                .where(
                    and(
                        eq(fleetMembers.fleetId, fleetId),
                        gte(fleetMembers.slotIndex, targetSlot),
                        lt(fleetMembers.slotIndex, currentSlot)
                    )
                );
        }

        // 4. Place the moved member into final target slot
        await tx
            .update(fleetMembers)
            .set({ slotIndex: targetSlot })
            .where(eq(fleetMembers.id, member.id));

        return { success: true };
    });
}


export async function getFleetWithShips(targetFleetId: number) {
    const result = await db.query.fleets.findFirst({
        where: (fleets, { eq }) => eq(fleets.id, targetFleetId),
        with: {
            fleetMembers: {
                orderBy: (fleetMembers, { asc }) => [asc(fleetMembers.slotIndex)],
                with: {
                    rosterEntry: true,
                },
            },
        },
    });

    if (!result) {
        throw new Error(`Fleet #${targetFleetId} does not exist.`)
    }
    return result
}


export async function getPlayerAssignedShips(userId: number) {
    const result = await db.query.rosterEntries.findMany({
        where: (rosterEntries, { eq, and }) => and(
            eq(rosterEntries.userId, userId),
        ),
        with: {
            // This will only return data if the ship is actually in a fleet
            fleetMember: {
                with: {
                    fleet: true
                }
            }
        }
    });
    if (!result) {
        throw new Error(`There are no assigned ships in a fleet for this player`)
    }
    return result
}


async function getActiveSortieforPlayer(){
    
}