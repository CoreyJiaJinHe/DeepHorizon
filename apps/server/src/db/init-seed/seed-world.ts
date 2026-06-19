

import { ensureUser, syncColumnsOnConflict } from "./seed-index";
import {
  worldTemplates,
  worldStages,
  worldStageNodes,
  worldStageRouteBranches,
} from "../schema";
import { db } from "../client"
import { eq, and, type InferSelectModel } from "drizzle-orm"



export async function seedWorld1() {
  await db.insert(worldTemplates).values({
    id: 1, // Explicitly pass the world ID coordinate (World 1)
    name: "Canada St. Lawrence River",
  }).onConflictDoNothing({ target: worldTemplates.name });

  const world = await db.query.worldTemplates.findFirst({
    where: eq(worldTemplates.name, "Canada St. Lawrence River"),
  });

  if (!world) {
    throw new Error("Seed world template missing: Canada St. Lawrence River");
  }

  await seedWorld1Stage1(world)
  await seedWorld1Stage2(world)
}

type WorldTemplate = InferSelectModel<typeof worldTemplates>;

export async function seedWorld1Stage1(world: WorldTemplate) {
  // 1. Insert World Stage using composite primary key keys
  await db.insert(worldStages).values({
    worldTemplateId: world.id,
    id: 1, 
    stageType: "normal",
    name: "Area 1-1: River Sweep",
    clearsRequired: 1,
    hasBossHealthBar: false,
    nodeCount: 3,
  }).onConflictDoNothing({ 
    target: [worldStages.worldTemplateId, worldStages.id] 
  });

  const stage11 = await db.query.worldStages.findFirst({
    where: and(
      eq(worldStages.worldTemplateId, world.id),
      eq(worldStages.id, 1)
    ),
  });

  if (!stage11) {
    throw new Error("Seed world stage missing: River Area 1-1");
  }

  // 2. Insert World Stage Nodes carrying the full context lineage down
  await db.insert(worldStageNodes).values([
    { worldTemplateId: world.id, worldStageId: stage11.id, id: 1, nodeCode: "A", nodeType: "start", nodeIndex: 1, enemyEncounterPoolName: null },
    { worldTemplateId: world.id, worldStageId: stage11.id, id: 2, nodeCode: "B", nodeType: "dead_end", nodeIndex: 2, enemyEncounterPoolName: null },
    { worldTemplateId: world.id, worldStageId: stage11.id, id: 3, nodeCode: "C", nodeType: "boss", nodeIndex: 3, enemyEncounterPoolName: "Stage_1_1_Boss_Node" },
  ]).onConflictDoUpdate({
    target: [worldStageNodes.worldTemplateId, worldStageNodes.worldStageId, worldStageNodes.id],
    set: syncColumnsOnConflict(worldStageNodes, ["worldTemplateId", "worldStageId", "id"])
  });

  // 3. Insert World Stage Route Branches incorporating the rules directly
  // We model your 2 conditions as 2 sequential branches leaving Node A (id: 1)
  await db.insert(worldStageRouteBranches).values([
    {
      worldTemplateId: world.id,
      worldStageId: stage11.id,
      fromNodeId: 1,       // Leaving Node A
      toNodeId: 3,         // Heading to Node C (Boss) if successful
      priority: 1,         // Evaluated first!
      routeMode: "manual",
      ruleExpression: "fleet.destroyer_count >= 2", // Condition 1
    },
    {
      worldTemplateId: world.id,
      worldStageId: stage11.id,
      fromNodeId: 1,       // Leaving Node A
      toNodeId: 3,         // Heading to Node C (Boss) if successful
      priority: 2,         // Evaluated second if priority 1 fails!
      routeMode: "manual",
      ruleExpression: "fleet.total_los >= 15",      // Condition 2
    },
    {
      worldTemplateId: world.id,
      worldStageId: stage11.id,
      fromNodeId: 1,       // Leaving Node A
      toNodeId: 2,         // Heading to Node B (Dead-End) if ALL else fails
      priority: 3,         // The ultimate fallback catch-all loop
      routeMode: "manual",
      ruleExpression: null, // 👈 null acts as your fallback 'ELSE' branch
    }
  ]).onConflictDoUpdate({
    target: [
      worldStageRouteBranches.worldTemplateId, 
      worldStageRouteBranches.worldStageId, 
      worldStageRouteBranches.fromNodeId, 
      worldStageRouteBranches.priority
    ],
    set: syncColumnsOnConflict(worldStageRouteBranches, ["worldTemplateId", "worldStageId", "fromNodeId", "priority"])
  });
}


export async function seedWorld1Stage2(world: WorldTemplate) {

  // 2. Insert World Stage using composite primary key keys
  await db.insert(worldStages).values({
    worldTemplateId: world.id,
    id: 2, // Renamed from stageNumber to match schema id field resetting to 1 per world
    stageType: "normal",
    name: "Area 1-2: Coastal Sweep #2",
    clearsRequired: 1,
    hasBossHealthBar: false,
    nodeCount: 5,
  }).onConflictDoUpdate({ 
    target: [worldStages.worldTemplateId, worldStages.id], // Composite conflict target
    set: syncColumnsOnConflict(worldStages, ["worldTemplateId","id"])
  });

  const stage11 = await db.query.worldStages.findFirst({
    where: and(
      eq(worldStages.worldTemplateId, world.id),
      eq(worldStages.id, 1)
    ),
  });

  if (!stage11) {
    throw new Error("Seed world stage missing: Coastal Sweep 1-2");
  }

  // 3. Insert World Stage Nodes carrying the full context lineage down
  await db.insert(worldStageNodes).values([
    { worldTemplateId: world.id, worldStageId: stage11.id, id: 1, nodeCode: "A", nodeType: "start", nodeIndex: 1, enemyEncounterPoolName: null },
    { worldTemplateId: world.id, worldStageId: stage11.id, id: 2, nodeCode: "B", nodeType: "dead_end", nodeIndex: 2, enemyEncounterPoolName: null },
    { worldTemplateId: world.id, worldStageId: stage11.id, id: 3, nodeCode: "C", nodeType: "boss", nodeIndex: 3, enemyEncounterPoolName: "Stage_1_1_Boss_Node" },
  ]).onConflictDoUpdate({
    // 1. Keep your target database keys matching the primary key
    target: [worldStageNodes.worldTemplateId, worldStageNodes.worldStageId, worldStageNodes.id],
    
    // 2. Pass strings wrapped in quotes, and include all 3 composite primary keys!
    set: syncColumnsOnConflict(worldStageNodes, ["worldTemplateId", "worldStageId", "id"])
  });
  await db.insert(worldStageRouteBranches).values([
    {
      worldTemplateId: world.id,
      worldStageId: stage11.id,
      fromNodeId: 1,       // Leaving Node A
      toNodeId: 3,         // Heading to Node C (Boss) if successful
      priority: 1,         // Evaluated first!
      routeMode: "manual",
      ruleExpression: "fleet.destroyer_count >= 2", // Condition 1
    },
    {
      worldTemplateId: world.id,
      worldStageId: stage11.id,
      fromNodeId: 1,       // Leaving Node A
      toNodeId: 3,         // Heading to Node C (Boss) if successful
      priority: 2,         // Evaluated second if priority 1 fails!
      routeMode: "manual",
      ruleExpression: "fleet.total_los >= 15",      // Condition 2
    },
    {
      worldTemplateId: world.id,
      worldStageId: stage11.id,
      fromNodeId: 1,       // Leaving Node A
      toNodeId: 2,         // Heading to Node B (Dead-End) if ALL else fails
      priority: 3,         // The ultimate fallback catch-all loop
      routeMode: "manual",
      ruleExpression: null, // 👈 null acts as your fallback 'ELSE' branch
    }
  ]).onConflictDoUpdate({
    target: [
      worldStageRouteBranches.worldTemplateId, 
      worldStageRouteBranches.worldStageId, 
      worldStageRouteBranches.fromNodeId, 
      worldStageRouteBranches.priority
    ],
    set: syncColumnsOnConflict(worldStageRouteBranches, ["worldTemplateId", "worldStageId", "fromNodeId", "priority"])
  });
}
