


import { syncColumnsOnConflict, getWorld, getWorldStage, getWorldStageNode, getFleetWithShips , seedUsers} from "../utils";
import {
    playerSorties,
    playerSortieNodeVisits,
    playerSortieManualChoices,
    playerSortieBattleSnapshots,
    playerSortiePhaseTransitions
} from "../../schema";
import { db } from "../../client"
import { eq, and } from "drizzle-orm"

export async function seedPlayerActiveSortie() {
    const seededUser = await seedUsers();
    const world = await getWorld("Canada St. Lawrence River");
    // 2. Fetch target node via localized parameters
    const stage11 = await getWorldStage(world.id, 1);
    const nodeA = await getWorldStageNode(world.id, stage11.id, "A");


    // 3. Check if an active sortie already exists for this specific player
    const existingSortie = await db.query.playerSorties.findFirst({
        where: (sorties, { and, eq, inArray }) => and(
            eq(sorties.userId, seededUser.id),
            inArray(sorties.state, ['started', 'navigating', 'resolving_node', 'awaiting_manual_choice', 'battle_result'])
        )
    });

    // 4. Overwrite if an old active block is present to maintain the max-one rule
    if (existingSortie) {
        await db.delete(playerSorties)
            .where(eq(playerSorties.id, existingSortie.id));
    }

    // 3. TABLE 1: Insert the primary active session tracking row (Standing on Node A)
    const [activeSortie] = await db.insert(playerSorties).values({
        userId: seededUser.id,
        fleetId: 1, 
        worldId: world.id,
        worldStageId: stage11.id,
        currentNodeId: nodeA.id, 
        state: "awaiting_manual_choice", // Updated state matching the pending decision
        phaseToken: "phase_node_a_decision",
        phaseIndex: 1,
    }).returning();

    // 4. TABLE 2: Record the historical node traversal step reaching Node A
    const [nodeVisit] = await db.insert(playerSortieNodeVisits).values({
        playerSortieId: activeSortie.id,
        worldId: world.id,
        worldStageId: stage11.id,
        nodeId: nodeA.id,
        visitOrder: 1,
        routeMode: "manual", // Matches the routeMode from seedWorld1
        outcomeType: "navigation", 
        outcomePayload: { note: "Departed base camps cleanly" }
    }).returning();

    // 5. TABLE 3: Seed the pending manual choice route options available at Node A
    // Fetch the route ID leading out of Node A to supply the allowed edges constraint
    const routeFromA = await db.query.worldStageRouteBranches.findFirst({
        where: (routes, { and, eq }) => and(
            eq(routes.worldTemplateId, world.id),
            eq(routes.worldStageId, stage11.id),
            eq(routes.fromNodeId, nodeA.id)
        ),
    });
    const allowedEdges = routeFromA ? [routeFromA.id] : [];

    await db.insert(playerSortieManualChoices).values({
        playerSortieId: activeSortie.id,
        nodeVisitId: nodeVisit.id,
        worldId: world.id,
        worldStageId: stage11.id,
        nodeId: nodeA.id,
        choiceToken: "choice_token_node_a_split",
        allowedEdgeIds: allowedEdges, // Legitimate route array leading out of Node A
        status: "pending",
    });

    // 6. TABLE 4: Log a resource gathering or scout snapshot if applicable for Node A
    await db.insert(playerSortieBattleSnapshots).values({
        playerSortieId: activeSortie.id,
        nodeVisitId: nodeVisit.id,
        worldId: world.id,
        worldStageId: stage11.id,
        nodeId: nodeA.id,
        formation: "line_ahead",
        battleResult: "s_victory", 
        expDelta: 50,
        resourceDelta: { fuel: -5 },
        rewardPayload: {}
    });

    // 7. TABLE 5: Provide the accompanying audit row for deterministic replay tracking
    await db.insert(playerSortiePhaseTransitions).values({
        playerSortieId: activeSortie.id,
        phaseIndex: 0,
        fromState: "started",
        toState: "awaiting_manual_choice",
        phaseToken: "phase_init_started",
        requiredAction: "none",
    });
}