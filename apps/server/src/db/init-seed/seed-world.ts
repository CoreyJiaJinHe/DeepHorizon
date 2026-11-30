

import { ensureUser, syncColumnsOnConflict } from "./seed-index";
import {
  worldTemplates,
  worldStages,
  worldStageNodes,
  worldStageRouteBranches,
  enemyEncounterPools,
} from "../schema";
import { db } from "../client"
import { eq, and, type InferSelectModel, sql } from "drizzle-orm"

import fs from "fs/promises";
import path from "path";
import { MapBridge, sanitizeRecommendedFleetStats, WorldStageType, WorldTemplateData } from "@deephorizon/shared";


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


export async function seedWorldFromJson(fileContent: string) {
    const parsed = JSON.parse(fileContent);
    const masterWorldList: WorldTemplateData[] = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.worlds)
          ? parsed.worlds
          : [parsed];

    if (masterWorldList.length === 0) {
        console.warn("⚠️ No world templates found in JSON payload.");
        return;
    }

    console.log(`🗺️ Compiling unified world ledger (${masterWorldList.length} worlds)...`);

    // Pre-fetch valid enemy encounter pools so FK references never fail on missing/blank strings
    const poolRows = await db.select({ name: enemyEncounterPools.name }).from(enemyEncounterPools);
    const validPoolNames = new Set<string>(poolRows.map((r) => r.name));

    // 1. BULK UPSERT WORLD TEMPLATES
    const worldRows = masterWorldList.map((w) => ({
        id: Number(w.id),
        name: String(w.name).trim(),
        description: w.description ?? null,
    }));

    console.log(`🌍 Bulk upserting ${worldRows.length} world templates...`);
    await db
        .insert(worldTemplates)
        .values(worldRows)
        .onConflictDoUpdate({
            target: worldTemplates.id,
            set: syncColumnsOnConflict(worldTemplates, ["id"]),
        });

    // 2. FLATTEN STAGES, NODES, AND ROUTE BRANCHES
    const pendingStages: Array<typeof worldStages.$inferInsert & { id: number }> = [];
    const pendingNodes: Array<typeof worldStageNodes.$inferInsert> = [];
    const pendingBranches: Array<typeof worldStageRouteBranches.$inferInsert> = [];

    for (const world of masterWorldList) {
        const worldTemplateId = Number(world.id);
        const stages = Array.isArray(world.stages) ? world.stages : [];

        for (const stage of stages) {
            const stageId = Number(stage.id);
            const rawNodes = Array.isArray(stage.nodes) ? stage.nodes : [];
            const rawBridges = Array.isArray(stage.bridges) ? stage.bridges : [];

            // Enforce DB check constraints on world_stages
            const hasBossHealthBar = Boolean(stage.hasBossHealthBar);
            const clearsRequired = hasBossHealthBar
                ? Math.max(2, Number(stage.clearsRequired ?? 2))
                : Math.max(1, Number(stage.clearsRequired ?? 1));

            // world_stages_node_count_bounds_chk requires nodeCount between 2 and 19
            const computedNodeCount = rawNodes.length > 0 ? rawNodes.length : Number(stage.nodeCount ?? 2);
            const safeNodeCount = Math.max(2, Math.min(19, computedNodeCount));

            // world_stages_stage_type_by_number_chk: 1-4 -> 'normal', 5-7 -> 'special'
            const normalizedStageType: WorldStageType = stageId >= 5 ? "monthly" : "normal";
            const recommendedFleetStats = sanitizeRecommendedFleetStats(
              stage.recommendedFleetStats
            )

            pendingStages.push({
                worldTemplateId,
                id: stageId,
                stageType: normalizedStageType,
                name: String(stage.name).trim(),
                description: stage.description ?? null,
                recommendedFleetStats,
                clearsRequired,
                hasBossHealthBar,
                nodeCount: safeNodeCount,
            });

            // Build lookup maps for node IDs and routeModes within this stage
            const validNodeIds = new Set<number>();
            const nodeRouteModeMap = new Map<number, "auto" | "manual">();

            for (const node of rawNodes) {
                const nodeId = Number(node.id);
                validNodeIds.add(nodeId);
                nodeRouteModeMap.set(nodeId, node.routeMode === "manual" ? "manual" : "auto");

                let resolvedPool: string | null = null;
                if (node.nodeType !== "start" && node.encounterPool && node.encounterPool.trim() !== "") {
                    const trimmedPool = node.encounterPool.trim();
                    if (validPoolNames.has(trimmedPool)) {
                        resolvedPool = trimmedPool;
                    } else {
                        console.warn(
                            `⚠️ Encounter pool '${trimmedPool}' not found in DB. Left null on World ${worldTemplateId} Stage ${stageId} Node [${node.nodeCode}].`
                        );
                    }
                }

                pendingNodes.push({
                    worldTemplateId,
                    worldStageId: stageId,
                    id: nodeId,
                    nodeCode: String(node.nodeCode),
                    nodeType: node.nodeType || "normal",
                    nodeIndex: Number(node.nodeIndex),
                    enemyEncounterPoolName: resolvedPool,
                    phase: 1,
                    positionX: Math.round(Number(node.x ?? 0)),
                    positionY: Math.round(Number(node.y ?? 0)),
                });
            }

            // Group outgoing bridges per source node to assign deterministic priorities (conditional first, default last)
            const bridgesByFromNode = new Map<number, MapBridge[]>();
            for (const bridge of rawBridges) {
                const fromId = Number(bridge.from);
                const toId = Number(bridge.to);

                if (!validNodeIds.has(fromId) || !validNodeIds.has(toId) || fromId === toId) {
                    continue;
                }

                const list = bridgesByFromNode.get(fromId) ?? [];
                list.push(bridge);
                bridgesByFromNode.set(fromId, list);
            }

            for (const [fromNodeId, outgoingBridges] of bridgesByFromNode.entries()) {
                // Sort so conditional rules evaluate first (priority 1..N) and 'default' / empty acts as fallback last
                const sortedBridges = [...outgoingBridges].sort((a, b) => {
                    const aIsDefault = !a.condition || a.condition.trim().toLowerCase() === "default";
                    const bIsDefault = !b.condition || b.condition.trim().toLowerCase() === "default";
                    if (aIsDefault === bIsDefault) return 0;
                    return aIsDefault ? 1 : -1;
                });

                const routeMode = nodeRouteModeMap.get(fromNodeId) ?? "auto";

                sortedBridges.forEach((bridge, idx) => {
                    const rawCond = bridge.condition?.trim();
                    const isDefault = !rawCond || rawCond.toLowerCase() === "default";

                    pendingBranches.push({
                        worldTemplateId,
                        worldStageId: stageId,
                        fromNodeId,
                        toNodeId: Number(bridge.to),
                        priority: idx + 1,
                        routeMode,
                        ruleExpression: isDefault ? null : (rawCond as any),
                        phase: 1,
                    });
                });
            }
        }
    }

    // 3. BULK UPSERT STAGES
    if (pendingStages.length > 0) {
        console.log(`🧭 Bulk upserting ${pendingStages.length} world stages...`);
        await db
            .insert(worldStages)
            .values(pendingStages)
            .onConflictDoUpdate({
                target: [worldStages.worldTemplateId, worldStages.id],
                set: syncColumnsOnConflict(worldStages, ["worldTemplateId", "id"]),
            });
    }

    // 4. BULK UPSERT NODES (Prune removed nodes for seeded stages first so stale nodes don't linger)
    if (pendingStages.length > 0) {
        for (const stage of pendingStages) {
            const activeNodeIds = pendingNodes
                .filter((n) => n.worldTemplateId === stage.worldTemplateId && n.worldStageId === stage.id)
                .map((n) => n.id);

            if (activeNodeIds.length > 0) {
                await db
                    .delete(worldStageNodes)
                    .where(
                        and(
                            eq(worldStageNodes.worldTemplateId, stage.worldTemplateId),
                            eq(worldStageNodes.worldStageId, stage.id),
                            sql`${worldStageNodes.id} NOT IN (${sql.join(
                                activeNodeIds.map((id) => sql`${id}`),
                                sql`, `
                            )})`
                        )
                    );
            } else {
                await db
                    .delete(worldStageNodes)
                    .where(
                        and(
                            eq(worldStageNodes.worldTemplateId, stage.worldTemplateId),
                            eq(worldStageNodes.worldStageId, stage.id)
                        )
                    );
            }
        }
    }

    if (pendingNodes.length > 0) {
        console.log(`📍 Bulk upserting ${pendingNodes.length} stage nodes...`);
        await db
            .insert(worldStageNodes)
            .values(pendingNodes)
            .onConflictDoUpdate({
                target: [worldStageNodes.worldTemplateId, worldStageNodes.worldStageId, worldStageNodes.id],
                set: syncColumnsOnConflict(worldStageNodes, ["worldTemplateId", "worldStageId", "id"]),
            });
    }

    // 5. SYNCHRONIZE ROUTE BRANCHES (Clear existing branches on touched stages & batch insert)
    if (pendingStages.length > 0) {
        for (const stage of pendingStages) {
            await db
                .delete(worldStageRouteBranches)
                .where(
                    and(
                        eq(worldStageRouteBranches.worldTemplateId, stage.worldTemplateId),
                        eq(worldStageRouteBranches.worldStageId, stage.id)
                    )
                );
        }
    }

    if (pendingBranches.length > 0) {
        console.log(`🔀 Writing ${pendingBranches.length} stage route branches...`);
        await db.insert(worldStageRouteBranches).values(pendingBranches);
    }

    console.log("✅ World sync completed in batch mode!");
}

export async function seedWorldDatabase() {
    try {
        const envPath = process.env.WORLD_DATA_PATH;

        if (!envPath) {
            throw new Error("Missing required environment variable: WORLD_DATA_PATH.");
        }

        const folderPath = path.resolve(envPath);
        console.log(`[Seed] Scanning directory for world data: ${folderPath}`);

        const allFiles = await fs.readdir(folderPath);
        const jsonFiles = allFiles.filter((file) => file.endsWith(".json"));

        if (jsonFiles.length === 0) {
            console.warn(`[Seed] No JSON files found in ${folderPath}`);
            return;
        }

        // Read and parse all JSON files in parallel (supports single worlds.json or split world-*.json files)
        const allWorldsData = await Promise.all(
            jsonFiles.map(async (fileName) => {
                const filePath = path.join(folderPath, fileName);
                const fileContent = await fs.readFile(filePath, "utf8");
                const parsed = JSON.parse(fileContent);
                return Array.isArray(parsed) ? parsed : Array.isArray(parsed?.worlds) ? parsed.worlds : parsed;
            })
        );

        const unifiedWorldsData = allWorldsData.flat();
        const stringifiedPayload = JSON.stringify(unifiedWorldsData);

        await seedWorldFromJson(stringifiedPayload);
        console.log("[Seed] World database successfully seeded!");
    } catch (error) {
        console.error("[Seed] Failed to seed world database:", error);
        throw error;
    }
}