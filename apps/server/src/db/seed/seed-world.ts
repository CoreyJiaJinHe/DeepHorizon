

import { ensureUser, syncColumnsOnConflict } from "./seed-index";
import {
  worldTemplates,
  worldStages,
  worldStageNodes,
  worldStageRoutes,
  worldStageRouteConditions,
} from "./../schema";
import { db } from "./../client"
import { eq, and } from "drizzle-orm"



export async function seedWorld1() {
  await db.insert(worldTemplates).values({
    id: 1, // Explicitly pass the world ID coordinate (World 1)
    name: "Nansei Patrol Area",
  }).onConflictDoNothing({ target: worldTemplates.name });

  const world = await db.query.worldTemplates.findFirst({
    where: eq(worldTemplates.name, "Nansei Patrol Area"),
  });

  if (!world) {
    throw new Error("Seed world template missing: Nansei Patrol Area");
  }

  // 2. Insert World Stage using composite primary key keys
  await db.insert(worldStages).values({
    worldTemplateId: world.id,
    id: 1, // Renamed from stageNumber to match schema id field resetting to 1 per world
    stageType: "normal",
    name: "Area 1-1: Coastal Sweep",
    clearsRequired: 1,
    hasBossHealthBar: false,
    nodeCount: 3,
  }).onConflictDoNothing({ 
    target: [worldStages.worldTemplateId, worldStages.id] // Composite conflict target
  });

  const stage11 = await db.query.worldStages.findFirst({
    where: and(
      eq(worldStages.worldTemplateId, world.id),
      eq(worldStages.id, 1)
    ),
  });

  if (!stage11) {
    throw new Error("Seed world stage missing: Nansei Patrol Area 1-1");
  }

  // 3. Insert World Stage Nodes carrying the full context lineage down
  await db.insert(worldStageNodes).values([
    { worldTemplateId: world.id, worldStageId: stage11.id, id: 1, nodeCode: "A", nodeType: "start", nodeIndex: 1 },
    { worldTemplateId: world.id, worldStageId: stage11.id, id: 2, nodeCode: "B", nodeType: "dead_end", nodeIndex: 2 },
    { worldTemplateId: world.id, worldStageId: stage11.id, id: 3, nodeCode: "C", nodeType: "boss", nodeIndex: 3 },
  ]).onConflictDoNothing({
    target: [worldStageNodes.worldTemplateId, worldStageNodes.worldStageId, worldStageNodes.id] // Composite conflict target
  });

  const nodeA = await db.query.worldStageNodes.findFirst({
    where: and(
        eq(worldStageNodes.worldTemplateId, world.id), 
        eq(worldStageNodes.worldStageId, stage11.id), 
        eq(worldStageNodes.nodeCode, "A")
    ),
  });
  const nodeB = await db.query.worldStageNodes.findFirst({
    where: and(
        eq(worldStageNodes.worldTemplateId, world.id), 
        eq(worldStageNodes.worldStageId, stage11.id), 
        eq(worldStageNodes.nodeCode, "B")
    ),
  });
  const nodeC = await db.query.worldStageNodes.findFirst({
    where: and(
        eq(worldStageNodes.worldTemplateId, world.id), 
        eq(worldStageNodes.worldStageId, stage11.id), 
        eq(worldStageNodes.nodeCode, "C")
    ),
  });

  if (!nodeA || !nodeB || !nodeC) {
    throw new Error("Seed world stage nodes missing for Nansei Patrol Area 1-1");
  }

  // 4. Insert World Stage Route passing the isolation context fields
  await db.insert(worldStageRoutes).values({
    worldTemplateId: world.id,
    worldStageId: stage11.id,
    fromNodeId: nodeA.id,
    routeMode: "manual",
    successNodeId: nodeC.id,
    failureNodeId: nodeB.id,
  }).onConflictDoNothing({
    target: [worldStageRoutes.worldTemplateId, worldStageRoutes.worldStageId, worldStageRoutes.fromNodeId]
  });

  const routeFromA = await db.query.worldStageRoutes.findFirst({
    where: and(
      eq(worldStageRoutes.worldTemplateId, world.id),
      eq(worldStageRoutes.worldStageId, stage11.id),
      eq(worldStageRoutes.fromNodeId, nodeA.id)
    ),
  });

  if (!routeFromA) {
    throw new Error("Seed world route missing for Nansei Patrol Area 1-1 from node A");
  }

  // 5. Route conditions still map to routeFromA.id since it is a flat surrogate serial key
  await db.insert(worldStageRouteConditions).values([
    {
      routeId: routeFromA.id,
      conditionType: "composition",
      ruleExpression: "fleet.destroyer_count >= 2",
    },
    {
      routeId: routeFromA.id,
      conditionType: "line_of_sight",
      ruleExpression: "fleet.total_los >= 15",
    },
  ]).onConflictDoNothing();
}
