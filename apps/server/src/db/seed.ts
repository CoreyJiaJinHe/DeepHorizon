import "dotenv/config";

import { and, eq } from "drizzle-orm";

import {
  baseUpgradeCategoryEnum,
  baseUpgradeTemplateCosts,
  baseUpgradeTemplates,
  equipmentTemplateUpgradeCosts,
  equipmentTemplates,
  expeditionRewards,
  expeditionTemplates,
  fleets,
  playerAccountCaps,
  playerBase,
  playerWorldProgression,
  playerResources,
  repairRunStatusEnum,
  resourceTypes,
  rosterEntries,
  shipClassSlotRules,
  shipClassEnum,
  shipRangeEnum,
  shipSpeedEnum,
  shipTemplates,
  users,
  worldStageNodes,
  worldStageRouteConditions,
  worldStageRoutes,
  worldStages,
  worldTemplates,
} from "./schema";
import { db } from "./client";

async function ensureUser(username: string, passwordHash: string) {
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

async function main() {
  // 1) Seed class slot rules.
  await db.insert(shipClassSlotRules).values([
    { shipClass: "coastal", minSlots: 1, maxSlots: 3 },
    { shipClass: "destroyer", minSlots: 2, maxSlots: 4 },
    { shipClass: "auxiliary", minSlots: 2, maxSlots: 4 },
    { shipClass: "light_cruiser", minSlots: 3, maxSlots: 5 },
    { shipClass: "heavy_cruiser", minSlots: 4, maxSlots: 6 },
    { shipClass: "aircraft_carrier", minSlots: 4, maxSlots: 6 },
    { shipClass: "battleship", minSlots: 4, maxSlots: 6 },
  ]).onConflictDoNothing();

  // 2) Seed a small ship template set.
  await db.insert(shipTemplates).values([
    {
      code: "fubuki_base",
      name: "Fubuki",
      description: "Starter destroyer template",
      rarity: 2,
      shipClass: "destroyer",
      firepower: 12,
      torpedo: 24,
      aa: 10,
      armor: 9,
      hp: 15,
      evasion: 18,
      airplaneCount: 0,
      asw: 20,
      speed: "fast",
      los: 7,
      range: "short",
      luck: 10,
      weight: 8,
      slotCount: 3,
    },
    {
      code: "akagi_base",
      name: "Akagi",
      description: "Starter carrier template",
      rarity: 4,
      shipClass: "aircraft_carrier",
      firepower: 0,
      torpedo: 0,
      aa: 28,
      armor: 32,
      hp: 44,
      evasion: 20,
      airplaneCount: 72,
      asw: 0,
      speed: "fast",
      los: 42,
      range: "long",
      luck: 12,
      weight: 36,
      slotCount: 4,
    },
  ]).onConflictDoNothing({ target: shipTemplates.code });

  // 3) Seed a small equipment template set.
  await db.insert(equipmentTemplates).values([
    {
      code: "drum_canister",
      name: "Drum Canister",
      description: "Auxiliary logistics equipment",
      type: "special",
      rarity: 2,
      behaviorKey: "none",
      maxUpgradeLevel: 0,
    },
    {
      code: "basic_repair_team",
      name: "Basic Repair Team",
      description: "Emergency repair consumable",
      type: "special",
      rarity: 3,
      behaviorKey: "none",
      maxUpgradeLevel: 0,
    },
    {
      code: "127mm_twin_gun",
      name: "12.7cm Twin Gun Mount",
      description: "Upgradeable starter main gun",
      type: "main_gun",
      rarity: 2,
      behaviorKey: "none",
      maxUpgradeLevel: 10,
    },
  ]).onConflictDoNothing({ target: equipmentTemplates.code });

  // 3.1) Seed equipment upgrade costs with multi-resource combinations per level.
  const twinGun = await db.query.equipmentTemplates.findFirst({
    where: eq(equipmentTemplates.code, "127mm_twin_gun"),
  });

  if (!twinGun) {
    throw new Error("Seed equipment template missing: 127mm_twin_gun");
  }

  await db.insert(equipmentTemplateUpgradeCosts).values([
    // Level 1 consumes multiple resources at once.
    { equipmentTemplateId: twinGun.id, upgradeLevel: 1, resourceType: "fuel", amount: 30 },
    { equipmentTemplateId: twinGun.id, upgradeLevel: 1, resourceType: "steel", amount: 40 },
    { equipmentTemplateId: twinGun.id, upgradeLevel: 1, resourceType: "improvement_material", amount: 1 },
    // Level 2 also uses a mixed resource bundle.
    { equipmentTemplateId: twinGun.id, upgradeLevel: 2, resourceType: "ammo", amount: 25 },
    { equipmentTemplateId: twinGun.id, upgradeLevel: 2, resourceType: "steel", amount: 55 },
    { equipmentTemplateId: twinGun.id, upgradeLevel: 2, resourceType: "improvement_material", amount: 2 },
  ]).onConflictDoNothing();

  // 4) Seed one player and baseline account state.
  const seededUser = await ensureUser("test_admiral", "dev_only_hash_change_me");

  await db.insert(playerBase).values({
    userId: seededUser.id,
    level: 1,
    experience: 0,
  }).onConflictDoNothing();

  await db.insert(playerAccountCaps).values({
    userId: seededUser.id,
    shipgirlCapLevel: 1,
    shipgirlCapAmount: 50,
    equipmentCapLevel: 1,
    equipmentCapAmount: 200,
  }).onConflictDoNothing();

  // 5) Seed baseline resources.
  await db.insert(playerResources).values([
    { userId: seededUser.id, resourceType: "fuel", amount: 1500 },
    { userId: seededUser.id, resourceType: "ammo", amount: 1500 },
    { userId: seededUser.id, resourceType: "steel", amount: 1200 },
    { userId: seededUser.id, resourceType: "bauxite", amount: 900 },
    { userId: seededUser.id, resourceType: "instant_repair", amount: 5 },
    { userId: seededUser.id, resourceType: "instant_construction", amount: 2 },
    { userId: seededUser.id, resourceType: "premium_material", amount: 20 },
  ]).onConflictDoNothing();

  // 6) Seed one roster row if player has none.
  const existingRoster = await db.query.rosterEntries.findFirst({
    where: eq(rosterEntries.userId, seededUser.id),
  });

  if (!existingRoster) {
    const fubuki = await db.query.shipTemplates.findFirst({ where: eq(shipTemplates.code, "fubuki_base") });
    if (!fubuki) throw new Error("Seed ship template missing: fubuki_base");

    await db.insert(rosterEntries).values({
      userId: seededUser.id,
      shipTemplateId: fubuki.id,
      level: 1,
      maxHp: fubuki.hp,
      currentHp: fubuki.hp,
      isLocked: false,
    });
  }

  // 7) Seed one fleet if player has none.
  const existingFleet = await db.query.fleets.findFirst({
    where: eq(fleets.userId, seededUser.id),
  });

  if (!existingFleet) {
    await db.insert(fleets).values({
      userId: seededUser.id,
      name: "First Fleet",
      isLocked: false,
    });
  }

  // 8) Seed one expedition template and rewards.
  await db.insert(expeditionTemplates).values({
    code: "expedition_001",
    name: "Coastal Patrol",
    description: "Short logistics patrol with basic returns",
    durationMinutes: 30,
    minFleetSize: 2,
    maxFleetSize: 6,
    fuelCost: 20,
    ammoCost: 20,
    isSpecial: false,
  }).onConflictDoNothing({ target: expeditionTemplates.code });

  const expedition = await db.query.expeditionTemplates.findFirst({
    where: eq(expeditionTemplates.code, "expedition_001"),
  });

  if (!expedition) {
    throw new Error("Seed expedition template missing: expedition_001");
  }

  await db.insert(expeditionRewards).values([
    { expeditionTemplateId: expedition.id, resourceType: "fuel", baseAmount: 60 },
    { expeditionTemplateId: expedition.id, resourceType: "ammo", baseAmount: 40 },
    { expeditionTemplateId: expedition.id, resourceType: "steel", baseAmount: 30 },
    { expeditionTemplateId: expedition.id, resourceType: "instant_repair", baseAmount: 1 },
  ]).onConflictDoNothing();

  // 8.5) Seed world/stage graph content used by routing and progression.
  await db.insert(worldTemplates).values({
    name: "Nansei Patrol Area",
  }).onConflictDoNothing({ target: worldTemplates.name });

  const world = await db.query.worldTemplates.findFirst({
    where: eq(worldTemplates.name, "Nansei Patrol Area"),
  });

  if (!world) {
    throw new Error("Seed world template missing: Nansei Patrol Area");
  }

  await db.insert(worldStages).values({
    worldTemplateId: world.id,
    stageNumber: 1,
    stageType: "normal",
    name: "Area 1-1: Coastal Sweep",
    clearsRequired: 1,
    hasBossHealthBar: false,
    nodeCount: 3,
  }).onConflictDoNothing();

  const stage11 = await db.query.worldStages.findFirst({
    where: and(
      eq(worldStages.worldTemplateId, world.id),
      eq(worldStages.stageNumber, 1)
    ),
  });

  if (!stage11) {
    throw new Error("Seed world stage missing: Nansei Patrol Area 1-1");
  }

  await db.insert(worldStageNodes).values([
    { worldStageId: stage11.id, nodeCode: "A", nodeType: "start", nodeIndex: 1 },
    { worldStageId: stage11.id, nodeCode: "B", nodeType: "dead_end", nodeIndex: 2 },
    { worldStageId: stage11.id, nodeCode: "C", nodeType: "boss", nodeIndex: 3 },
  ]).onConflictDoNothing();

  const nodeA = await db.query.worldStageNodes.findFirst({
    where: and(eq(worldStageNodes.worldStageId, stage11.id), eq(worldStageNodes.nodeCode, "A")),
  });
  const nodeB = await db.query.worldStageNodes.findFirst({
    where: and(eq(worldStageNodes.worldStageId, stage11.id), eq(worldStageNodes.nodeCode, "B")),
  });
  const nodeC = await db.query.worldStageNodes.findFirst({
    where: and(eq(worldStageNodes.worldStageId, stage11.id), eq(worldStageNodes.nodeCode, "C")),
  });

  if (!nodeA || !nodeB || !nodeC) {
    throw new Error("Seed world stage nodes missing for Nansei Patrol Area 1-1");
  }

  await db.insert(worldStageRoutes).values({
    worldStageId: stage11.id,
    fromNodeId: nodeA.id,
    successNodeId: nodeC.id,
    failureNodeId: nodeB.id,
  }).onConflictDoNothing();

  const routeFromA = await db.query.worldStageRoutes.findFirst({
    where: and(
      eq(worldStageRoutes.worldStageId, stage11.id),
      eq(worldStageRoutes.fromNodeId, nodeA.id)
    ),
  });

  if (!routeFromA) {
    throw new Error("Seed world route missing for Nansei Patrol Area 1-1 from node A");
  }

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

  // Ensure the seeded account has baseline world progression.
  await db.insert(playerWorldProgression).values({
    userId: seededUser.id,
    worldStageId: stage11.id,
    clearCount: 0,
    isCleared: false,
  }).onConflictDoNothing();

  // 9) Seed base-upgrade templates and costs.
  await db.insert(baseUpgradeTemplates).values([
    {
      code: "resource_cap_fuel_lv1",
      category: "resource_cap",
      level: 1,
      resourceType: "fuel",
      increaseAmount: 500,
    },
    {
      code: "passive_regen_fuel_lv1",
      category: "passive_regen",
      level: 1,
      resourceType: "fuel",
      increaseAmount: 10,
    },
    {
      code: "account_cap_shipgirl_lv1",
      category: "account_cap",
      level: 1,
      accountCapType: "shipgirl",
      increaseAmount: 10,
    },
  ]).onConflictDoNothing();

  const resourceCapFuelLv1 = await db.query.baseUpgradeTemplates.findFirst({
    where: eq(baseUpgradeTemplates.code, "resource_cap_fuel_lv1"),
  });
  const passiveRegenFuelLv1 = await db.query.baseUpgradeTemplates.findFirst({
    where: eq(baseUpgradeTemplates.code, "passive_regen_fuel_lv1"),
  });
  const accountCapShipgirlLv1 = await db.query.baseUpgradeTemplates.findFirst({
    where: eq(baseUpgradeTemplates.code, "account_cap_shipgirl_lv1"),
  });

  if (!resourceCapFuelLv1 || !passiveRegenFuelLv1 || !accountCapShipgirlLv1) {
    throw new Error("Seed base upgrade templates not found after insert");
  }

  await db.insert(baseUpgradeTemplateCosts).values([
    { baseUpgradeTemplateId: resourceCapFuelLv1.id, resourceType: "fuel", amount: 200 },
    { baseUpgradeTemplateId: resourceCapFuelLv1.id, resourceType: "steel", amount: 120 },
    { baseUpgradeTemplateId: resourceCapFuelLv1.id, resourceType: "bauxite", amount: 80 },
    { baseUpgradeTemplateId: passiveRegenFuelLv1.id, resourceType: "fuel", amount: 300 },
    { baseUpgradeTemplateId: passiveRegenFuelLv1.id, resourceType: "ammo", amount: 150 },
    { baseUpgradeTemplateId: accountCapShipgirlLv1.id, resourceType: "premium_material", amount: 2 },
  ]).onConflictDoNothing();

  console.log("Seed completed successfully");
}

main()
  .catch((error) => {
    console.error("Seed failed", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    process.exit();
  });
