import { db } from '../db/client'; // Adjust path to your drizzle client
import { sql, eq, and, inArray } from "drizzle-orm";
import { dropPoolItems, rosterEntries, shipTemplates, worldStageNodeDrops } from '../db/schema';

export async function rollDropFromNode(dropPoolId: number): Promise<string | null> {
    // 1. Fetch the drop pool structure
    const poolItems = await db
        .select()
        .from(dropPoolItems)
        .where(eq(dropPoolItems.dropPoolId, dropPoolId));

    if (poolItems.length === 0) return null;

    // 2. First-tier roll: Select the drop rule based on weights
    const totalWeight = poolItems.reduce((sum, item) => sum + item.weight, 0);
    let roll = Math.floor(Math.random() * totalWeight) + 1;

    let selectedRule = poolItems[poolItems.length - 1];
    for (const item of poolItems) {
        roll -= item.weight;
        if (roll <= 0) {
            selectedRule = item;
            break;
        }
    }

    // 3. Second-tier resolution: Figure out the actual ship template code
    if (selectedRule.targetType === "single_ship") {
        return selectedRule.shipTemplateCode ?? null; // Direct resolution
    }

    if (selectedRule.targetType === "ship_class" && selectedRule.shipClass) {
        // Fetch all available friendly template IDs belonging to this specific class
        const dynamicShips = await db
            .select({ code: shipTemplates.code })
            .from(shipTemplates)
            .where(
                and(
                    eq(shipTemplates.shipClass, selectedRule.shipClass),
                    eq(shipTemplates.templateType, "friendly") // Prevent pulling Abyssal variants!
                )
            );

        if (dynamicShips.length === 0) return null;

        // Pick an evenly distributed random index out of that class list
        const randomTemplateIndex = Math.floor(Math.random() * dynamicShips.length);
        return dynamicShips[randomTemplateIndex].code;
    }

    return null;
}


export async function awardShipToUser(userId: number, shipTemplateCode: string): Promise<number> {
    return await db.transaction(async (tx) => {
        // 1. Fetch the base template to populate starter stats
        const [template] = await tx
            .select()
            .from(shipTemplates)
            .where(eq(shipTemplates.code, shipTemplateCode));

        if (!template) throw new Error("Ship template does not exist");

        // Guardrail safety check: Ensure you aren't accidentally giving players enemy abyssal ships
        if (template.templateType === "abyssal_unit") {
            throw new Error("Cannot add an Abyssal unit to player roster");
        }

        // 2. Safely compute the NEXT sequential player_ship_id for this unique user
        const maxShipIdResult = await tx
            .select({ maxId: sql<number>`COALESCE(MAX(${rosterEntries.playerShipId}), 0)` })
            .from(rosterEntries)
            .where(eq(rosterEntries.userId, userId));

        const nextPlayerShipId = maxShipIdResult[0].maxId + 1;

        // 3. Insert into roster, copying template constants into user's state variables
        await tx.insert(rosterEntries).values({
            userId,
            playerShipId: nextPlayerShipId,
            shipTemplateCode: template.code,
            level: 1,
            maxLevel: 100, // Matches your constraint check: 100 + (0 limit breaks * 10)
            limitBreakCount: 0,

            // Map over initial starter stats from template definitions
            currentFirepower: template.firepower,
            currentTorpedo: template.torpedo,
            currentAa: template.aa,
            currentArmor: template.armor,
            currentEvasion: template.evasion,
            currentAsw: template.asw,
            currentLos: template.los,
            currentLuck: template.luck,

            maxHp: template.hp,
            currentHp: template.hp, // Fresh ship starts completely repaired
            currentFuel: template.totalFuel, // Filled up and ready to deploy
            currentAmmo: template.totalAmmo,
            currentAircraftCount: template.aircraftCount,

            isLocked: false
        });

        return nextPlayerShipId; // Pass back the serial identifier sequence number
    });
}

/**
 * SPECIALIZED MINT SYSTEM: Safely handles specific monthly operational milestone rewards.
 * This bypasses normal drop logic to explicitly allow collectible Abyssal units.
 */
export async function awardAbyssalShipToUser(userId: number, shipTemplateCode: string): Promise<number> {
    return await db.transaction(async (tx) => {
        // 1. Fetch the base template to populate starter stats
        const [template] = await tx
            .select()
            .from(shipTemplates)
            .where(eq(shipTemplates.code, shipTemplateCode));

        if (!template) throw new Error("Ship template does not exist");

        // INVERSE GUARDRAIL: Ensure this function is ONLY processing explicit Abyssal units
        if (template.templateType !== "abyssal_unit") {
            throw new Error("awardAbyssalShipToUser can only be used to award Abyssal units");
        }

        // OPTIONAL: Add an extra safety check if your schema tracks a flag like `isCollectible`
        // if (!template.isCollectible) {
        //     throw new Error("This specific Abyssal unit is a non-playable boss asset.");
        // }

        // 2. Safely compute the NEXT sequential player_ship_id for this unique user
        const maxShipIdResult = await tx
            .select({ maxId: sql<number>`COALESCE(MAX(${rosterEntries.playerShipId}), 0)` })
            .from(rosterEntries)
            .where(eq(rosterEntries.userId, userId));

        const nextPlayerShipId = maxShipIdResult[0].maxId + 1;

        // 3. Insert into roster, copying template constants into user's state variables
        await tx.insert(rosterEntries).values({
            userId,
            playerShipId: nextPlayerShipId,
            shipTemplateCode: template.code,
            level: 1,
            maxLevel: 100, 
            limitBreakCount: 0,

            // Map over initial starter stats from template definitions
            currentFirepower: template.firepower,
            currentTorpedo: template.torpedo,
            currentAa: template.aa,
            currentArmor: template.armor,
            currentEvasion: template.evasion,
            currentAsw: template.asw,
            currentLos: template.los,
            currentLuck: template.luck,

            maxHp: template.hp,
            currentHp: template.hp, 
            currentFuel: template.totalFuel, // Filled up or set to 0 depending on your lore
            currentAmmo: template.totalAmmo,
            currentAircraftCount: template.aircraftCount,

            // Good practice: You might want to auto-lock rare Abyssal acquisitions so players don't accidentally scrap them
            isLocked: true 
        });

        return nextPlayerShipId;
    });
}

/**
 * REWIRED ORCHESTRATION GATEWAY: Orchestrates the clearance phase using your game metrics.
 * Connects the map routing evaluation output directly to the roster inventory transaction block.
 */
export async function handleNodeClearanceDrops(
    userId: number, 
    node: NodeIdentity, 
    achievedRank: BattleRank
) {
    // 1. Evaluate performance parameters to locate a matching pool, then roll the RNG drop template
    const rolledTemplateCode = await processNodeClearanceWithRank(node, achievedRank);
    
    if (!rolledTemplateCode) {
        return { rewardAwarded: false, playerShipId: null, shipTemplateCode: null };
    }

    // 2. Mint the asset safely to user roster
    const newPlayerShipId = await awardShipToUser(userId, rolledTemplateCode);

    return { 
        rewardAwarded: true, 
        playerShipId: newPlayerShipId, // Returns the specific dock position index number
        shipTemplateCode: rolledTemplateCode 
    };
}





type BattleRank = "S" | "A" | "B" | "C";
const rankHierarchy: Record<BattleRank, BattleRank[]> = {
    S: ["S", "A", "B", "C"], // An S-rank can fall back to A drops if no distinct S pool exists
    A: ["A", "B", "C"],
    B: ["B", "C"],
    C: ["C"],
};

interface NodeIdentity {
    worldTemplateId: number;
    worldStageId: number;
    nodeId: number;
}

export async function processNodeClearanceWithRank(
    node: NodeIdentity,
    achievedRank: BattleRank
): Promise<string | null> {
    // 1. Fetch the map node tracking routes
    const targetNode = await db.query.worldStageNodes.findFirst({
        where: (nodes, { and, eq }) => and(
            eq(nodes.worldTemplateId, node.worldTemplateId),
            eq(nodes.worldStageId, node.worldStageId),
            eq(nodes.id, node.nodeId)
        ),
        with: {
            nodeDrops: true 
        }
    });

    if (!targetNode || !targetNode.nodeDrops || targetNode.nodeDrops.length === 0) {
        return null;
    }

    // 2. Identify ALL pool tiers the player is qualified to draw from
    const allowedRanks = rankHierarchy[achievedRank];
    const eligiblePoolIds: number[] = [];

    for (const rankPreference of allowedRanks) {
        const matchingRules = targetNode.nodeDrops.filter(
            (rule) => rule.minRank === rankPreference
        );
        
        for (const rule of matchingRules) {
            eligiblePoolIds.push(rule.dropPoolId);
        }
    }

    if (eligiblePoolIds.length === 0) return null;

    // 3. Execute the final collection roll across the combined pool items
    return await rollFromCombinedPools(eligiblePoolIds);
}

/**
 * COMBINED POOL RNG LAYER: Merges multiple database tables in memory to execute the roll.
 */
export async function rollFromCombinedPools(
    dropPoolIds: number[]
)
: Promise<string | null> {
    // Fetch all items across ALL qualified target pools in a single batch query
    const combinedPoolItems = await db
        .select()
        .from(dropPoolItems)
        .where(inArray(dropPoolItems.dropPoolId, dropPoolIds));

    if (combinedPoolItems.length === 0) return null;

    // Execute standard first-tier weighted selection across the expanded array
    const totalWeight = combinedPoolItems.reduce((sum, item) => sum + item.weight, 0);
    let roll = Math.floor(Math.random() * totalWeight) + 1;

    let selectedRule = combinedPoolItems[combinedPoolItems.length - 1];
    for (const item of combinedPoolItems) {
        roll -= item.weight;
        if (roll <= 0) {
            selectedRule = item;
            break;
        }
    }

    // Execute standard second-tier resolution (Your original polymorphic engine)
    if (selectedRule.targetType === "single_ship") {
        return selectedRule.shipTemplateCode ?? null;
    }

    if (selectedRule.targetType === "ship_class" && selectedRule.shipClass) {
        const dynamicShips = await db
            .select({ code: shipTemplates.code })
            .from(shipTemplates)
            .where(
                and(
                    eq(shipTemplates.shipClass, selectedRule.shipClass),
                    eq(shipTemplates.templateType, "friendly"),
                    eq(shipTemplates.tier, 1)
                )
            );

        if (dynamicShips.length === 0) return null;

        const randomTemplateIndex = Math.floor(Math.random() * dynamicShips.length);
        return dynamicShips[randomTemplateIndex].code;
    }

    return null;
}