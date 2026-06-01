import "dotenv/config";

import { and, eq } from "drizzle-orm";

import {
  auditEvents,
  baseUpgradeCategoryEnum,
  baseUpgradeTemplateCosts,
  baseUpgradeTemplates,
  clearGradeEnum,
  equipmentTemplateStats,
  equipmentTemplateTags,
  equipmentTemplateUpgradeStats,
  equipmentTemplateUpgradeCosts,
  equipmentTemplates,
  expeditionEquipmentRequirements,
  expeditionRewardModifiers,
  expeditionRewards,
  expeditionRunStatusEnum,
  expeditionShipClassRequirements,
  expeditionStatRequirements,
  expeditionTemplates,
  fleets,
  fleetMembers,
  fleetPresetMembers,
  fleetPresets,
  playerEquipment,
  playerExpeditionRunRewards,
  playerExpeditionRuns,
  questCadenceTypeEnum,
  questCadenceWindows,
  questDefinitions,
  questGradeRanks,
  questObjectiveTypeEnum,
  questObjectives,
  questRewardTypeEnum,
  questRewards,
  playerAccountCaps,
  playerBase,
  playerPassiveRegen,
  playerQuestObjectiveProgress,
  playerQuests,
  playerQuestStatusEnum,
  playerRepairRuns,
  playerResourceCaps,
  shipLevelExpThresholds,
  shipEquipmentPresetItems,
  shipEquipmentPresets,
  shipTemplateEquipmentSlots,
  shipTemplateStatCaps,
  playerWorldProgression,
  playerResources,
  repairRunStatusEnum,
  resourceTypes,
  rosterEquipmentAssignments,
  rosterEntries,
  shipLimitBreakEvents,
  shipLuckGrowthEvents,
  shipClassSlotRules,
  shipClassEnum,
  shipRangeEnum,
  shipSpeedEnum,
  shipTemplates,
  sortieBattleResultEnum,
  sortieFinalizationReasonEnum,
  sortieFormationEnum,
  sortieRequiredActionEnum,
  sortieStateEnum,
  playerSortieBattleSnapshots,
  playerSortieManualChoices,
  playerSortieNodeVisits,
  playerSortiePhaseTransitions,
  playerSorties,
  userSessions,
  users,
  worldStageNodes,
  worldStageRouteConditions,
  worldStageRoutes,
  worldRouteModeType,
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
      totalFuel: 15,
      totalAmmo: 15,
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
      totalFuel: 60,
      totalAmmo: 60,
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

  const fubukiTemplateForSlots = await db.query.shipTemplates.findFirst({ where: eq(shipTemplates.code, "fubuki_base") });
  const akagiTemplateForSlots = await db.query.shipTemplates.findFirst({ where: eq(shipTemplates.code, "akagi_base") });

  if (!fubukiTemplateForSlots || !akagiTemplateForSlots) {
    throw new Error("Seed ship templates missing for slot seed baseline");
  }

  await db.insert(shipTemplateEquipmentSlots).values([
    { shipTemplateId: fubukiTemplateForSlots.id, slotIndex: 0, unlockLevel: 1 },
    { shipTemplateId: fubukiTemplateForSlots.id, slotIndex: 1, unlockLevel: 1 },
    { shipTemplateId: fubukiTemplateForSlots.id, slotIndex: 2, unlockLevel: 5 },
    { shipTemplateId: akagiTemplateForSlots.id, slotIndex: 0, unlockLevel: 1 },
    { shipTemplateId: akagiTemplateForSlots.id, slotIndex: 1, unlockLevel: 1 },
    { shipTemplateId: akagiTemplateForSlots.id, slotIndex: 2, unlockLevel: 10 },
    { shipTemplateId: akagiTemplateForSlots.id, slotIndex: 3, unlockLevel: 15 },
  ]).onConflictDoNothing();

  await db.insert(equipmentTemplateStats).values([
    { equipmentTemplateId: twinGun.id, statKey: "firepower", statValue: 2 },
    { equipmentTemplateId: twinGun.id, statKey: "aa", statValue: 1 },
  ]).onConflictDoNothing();

  await db.insert(equipmentTemplateTags).values([
    { equipmentTemplateId: twinGun.id, tag: "main_gun" },
    { equipmentTemplateId: twinGun.id, tag: "other" },
  ]).onConflictDoNothing();

  await db.insert(equipmentTemplateUpgradeStats).values([
    { equipmentTemplateId: twinGun.id, upgradeLevel: 1, statKey: "firepower", statDelta: 1 },
    { equipmentTemplateId: twinGun.id, upgradeLevel: 2, statKey: "firepower", statDelta: 1 },
  ]).onConflictDoNothing();

  // 4) Seed one player and baseline account state.
  const seededUser = await ensureUser("test_admiral", "dev_only_hash_change_me");

  const existingSession = await db.query.userSessions.findFirst({
    where: eq(userSessions.userId, seededUser.id),
  });

  if (!existingSession) {
    const nowTs = new Date();
    const expiresAt = new Date(nowTs);
    expiresAt.setUTCDate(expiresAt.getUTCDate() + 7);

    await db.insert(userSessions).values({
      userId: seededUser.id,
      sessionTokenHash: `seed_session_${seededUser.id}`,
      expiresAt,
    });
  }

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
    fleetPresetCapacity: 10,
    shipEquipmentPresetCapacity: 20,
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

  await db.insert(playerResourceCaps).values([
    { userId: seededUser.id, resourceType: "fuel", level: 1, capAmount: 3000 },
    { userId: seededUser.id, resourceType: "ammo", level: 1, capAmount: 3000 },
    { userId: seededUser.id, resourceType: "steel", level: 1, capAmount: 3000 },
    { userId: seededUser.id, resourceType: "bauxite", level: 1, capAmount: 3000 },
  ]).onConflictDoNothing();

  await db.insert(playerPassiveRegen).values([
    { userId: seededUser.id, resourceType: "fuel", level: 1, regenPerHour: 10 },
    { userId: seededUser.id, resourceType: "ammo", level: 1, regenPerHour: 10 },
    { userId: seededUser.id, resourceType: "steel", level: 1, regenPerHour: 8 },
    { userId: seededUser.id, resourceType: "bauxite", level: 1, regenPerHour: 6 },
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
      currentFirepower: fubuki.firepower,
      currentTorpedo: fubuki.torpedo,
      currentAa: fubuki.aa,
      currentArmor: fubuki.armor,
      currentEvasion: fubuki.evasion,
      currentAsw: fubuki.asw,
      currentLos: fubuki.los,
      currentLuck: fubuki.luck,
      maxHp: fubuki.hp,
      currentHp: fubuki.hp,
      currentFuel: fubuki.totalFuel,
      currentAmmo: fubuki.totalAmmo,
      currentAirplaneCount: fubuki.airplaneCount,
      isLocked: false,
    });
  }

  const seededRoster = await db.query.rosterEntries.findFirst({
    where: eq(rosterEntries.userId, seededUser.id),
  });

  if (!seededRoster) {
    throw new Error("Seed roster entry missing after roster baseline insert");
  }

  const existingLimitBreakEvent = await db.query.shipLimitBreakEvents.findFirst({
    where: eq(shipLimitBreakEvents.rosterEntryId, seededRoster.id),
  });

  if (!existingLimitBreakEvent) {
    await db.insert(shipLimitBreakEvents).values({
      userId: seededUser.id,
      rosterEntryId: seededRoster.id,
      consumedShipTemplateId: fubukiTemplateForSlots.id,
      consumedRosterEntryId: null,
      previousLimitBreakCount: 0,
      newLimitBreakCount: 1,
      previousMaxLevel: 100,
      newMaxLevel: 110,
      idempotencyKey: `seed_limit_break_${seededUser.id}`,
    });
  }

  const existingLuckGrowthEvent = await db.query.shipLuckGrowthEvents.findFirst({
    where: eq(shipLuckGrowthEvents.rosterEntryId, seededRoster.id),
  });

  if (!existingLuckGrowthEvent) {
    await db.insert(shipLuckGrowthEvents).values({
      userId: seededUser.id,
      rosterEntryId: seededRoster.id,
      consumedShipTemplateId: fubukiTemplateForSlots.id,
      consumedRosterEntryId: null,
      previousLuckBonus: 0,
      newLuckBonus: 1,
      idempotencyKey: `seed_luck_growth_${seededUser.id}`,
    });
  }

  const existingPlayerEquipment = await db.query.playerEquipment.findFirst({
    where: eq(playerEquipment.userId, seededUser.id),
  });

  if (!existingPlayerEquipment) {
    await db.insert(playerEquipment).values({
      userId: seededUser.id,
      equipmentTemplateId: twinGun.id,
      upgradeLevel: 1,
      isLocked: false,
    });
  }

  const seededPlayerEquipment = await db.query.playerEquipment.findFirst({
    where: eq(playerEquipment.userId, seededUser.id),
  });

  if (!seededPlayerEquipment) {
    throw new Error("Seed player equipment missing after insert");
  }

  await db.insert(rosterEquipmentAssignments).values({
    rosterEntryId: seededRoster.id,
    slotIndex: 0,
    playerEquipmentId: seededPlayerEquipment.id,
  }).onConflictDoNothing();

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

  const seededFleet = await db.query.fleets.findFirst({
    where: eq(fleets.userId, seededUser.id),
  });

  if (!seededFleet) {
    throw new Error("Seed fleet missing after fleet baseline insert");
  }

  await db.insert(fleetMembers).values({
    fleetId: seededFleet.id,
    rosterEntryId: seededRoster.id,
    slotIndex: 0,
  }).onConflictDoNothing();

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

  await db.insert(expeditionShipClassRequirements).values([
    { expeditionTemplateId: expedition.id, shipClass: "destroyer", minimumCount: 1 },
  ]).onConflictDoNothing();

  await db.insert(expeditionStatRequirements).values([
    { expeditionTemplateId: expedition.id, statKey: "los", minimumValue: 5 },
  ]).onConflictDoNothing();

  await db.insert(expeditionEquipmentRequirements).values([
    { expeditionTemplateId: expedition.id, equipmentTag: "drum", minimumCount: 1 },
  ]).onConflictDoNothing();

  await db.insert(expeditionRewardModifiers).values([
    {
      expeditionTemplateId: expedition.id,
      triggerEquipmentTag: "drum",
      minimumTagCount: 1,
      resourceType: "fuel",
      bonusPercentBps: 500,
      maxBonusPercentBps: 1500,
    },
  ]).onConflictDoNothing();

  const existingExpeditionRun = await db.query.playerExpeditionRuns.findFirst({
    where: eq(playerExpeditionRuns.userId, seededUser.id),
  });

  if (!existingExpeditionRun) {
    const nowTs = new Date();
    const startedAt = new Date(nowTs.getTime() - 45 * 60 * 1000);
    const endsAt = new Date(startedAt.getTime() + expedition.durationMinutes * 60 * 1000);
    const completedAt = new Date(endsAt.getTime() + 60 * 1000);
    const claimedAt = new Date(completedAt.getTime() + 60 * 1000);

    await db.insert(playerExpeditionRuns).values({
      userId: seededUser.id,
      fleetId: seededFleet.id,
      expeditionTemplateId: expedition.id,
      status: "claimed",
      fuelCostSnapshot: expedition.fuelCost,
      ammoCostSnapshot: expedition.ammoCost,
      rewardBonusSnapshotBps: 500,
      startedAt,
      endsAt,
      completedAt,
      claimedAt,
      claimIdempotencyKey: `seed_expedition_claim_${seededUser.id}`,
    });
  }

  const seededExpeditionRun = await db.query.playerExpeditionRuns.findFirst({
    where: eq(playerExpeditionRuns.userId, seededUser.id),
  });

  if (!seededExpeditionRun) {
    throw new Error("Seed expedition run missing after runtime seed insert");
  }

  await db.insert(playerExpeditionRunRewards).values([
    {
      playerExpeditionRunId: seededExpeditionRun.id,
      resourceType: "fuel",
      baseAmount: 60,
      bonusAmount: 3,
      totalAmount: 63,
    },
    {
      playerExpeditionRunId: seededExpeditionRun.id,
      resourceType: "ammo",
      baseAmount: 40,
      bonusAmount: 2,
      totalAmount: 42,
    },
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
    routeMode: "manual",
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

  // 10) Seed growth-cap domain tables.
  const fubukiTemplate = await db.query.shipTemplates.findFirst({ where: eq(shipTemplates.code, "fubuki_base") });
  const akagiTemplate = await db.query.shipTemplates.findFirst({ where: eq(shipTemplates.code, "akagi_base") });

  if (!fubukiTemplate || !akagiTemplate) {
    throw new Error("Seed ship templates missing for growth-cap baseline");
  }

  await db.insert(shipTemplateStatCaps).values([
    { shipTemplateId: fubukiTemplate.id, statKey: "firepower", baseCap: 69 },
    { shipTemplateId: fubukiTemplate.id, statKey: "torpedo", baseCap: 89 },
    { shipTemplateId: fubukiTemplate.id, statKey: "aa", baseCap: 59 },
    { shipTemplateId: fubukiTemplate.id, statKey: "armor", baseCap: 49 },
    { shipTemplateId: fubukiTemplate.id, statKey: "evasion", baseCap: 89 },
    { shipTemplateId: fubukiTemplate.id, statKey: "asw", baseCap: 79 },
    { shipTemplateId: fubukiTemplate.id, statKey: "los", baseCap: 49 },
    { shipTemplateId: fubukiTemplate.id, statKey: "luck", baseCap: 49 },

    { shipTemplateId: akagiTemplate.id, statKey: "firepower", baseCap: 59 },
    { shipTemplateId: akagiTemplate.id, statKey: "torpedo", baseCap: 0 },
    { shipTemplateId: akagiTemplate.id, statKey: "aa", baseCap: 119 },
    { shipTemplateId: akagiTemplate.id, statKey: "armor", baseCap: 89 },
    { shipTemplateId: akagiTemplate.id, statKey: "evasion", baseCap: 79 },
    { shipTemplateId: akagiTemplate.id, statKey: "asw", baseCap: 0 },
    { shipTemplateId: akagiTemplate.id, statKey: "los", baseCap: 99 },
    { shipTemplateId: akagiTemplate.id, statKey: "luck", baseCap: 69 },
  ]).onConflictDoNothing();

  const expRows: Array<{ level: number; requiredExpToNext: bigint; totalExpToReach: bigint }> = [];
  let cumulativeExp = 0n;
  for (let level = 1; level <= 150; level += 1) {
    const required = level === 150 ? 0n : BigInt(100 + (level * 20));
    expRows.push({ level, requiredExpToNext: required, totalExpToReach: cumulativeExp });
    cumulativeExp += required;
  }

  await db.insert(shipLevelExpThresholds).values(expRows).onConflictDoNothing();

  // 11) Seed quest cadence windows and baseline quest set.
  const resetHourUtc = Number.parseInt(process.env.DAILY_RESET_HOUR_UTC ?? "0", 10);
  const normalizedResetHourUtc = Number.isFinite(resetHourUtc) ? Math.min(23, Math.max(0, resetHourUtc)) : 0;
  const now = new Date();
  const currentUtcYear = now.getUTCFullYear();
  const currentUtcMonth = now.getUTCMonth();
  const currentUtcDate = now.getUTCDate();

  const dailyStart = new Date(Date.UTC(currentUtcYear, currentUtcMonth, currentUtcDate, normalizedResetHourUtc, 0, 0, 0));
  if (now < dailyStart) {
    dailyStart.setUTCDate(dailyStart.getUTCDate() - 1);
  }
  const dailyEnd = new Date(dailyStart);
  dailyEnd.setUTCDate(dailyEnd.getUTCDate() + 1);

  const weeklyStart = new Date(dailyStart);
  const dayOfWeek = weeklyStart.getUTCDay();
  const mondayOffset = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  weeklyStart.setUTCDate(weeklyStart.getUTCDate() - mondayOffset);
  const weeklyEnd = new Date(weeklyStart);
  weeklyEnd.setUTCDate(weeklyEnd.getUTCDate() + 7);

  const monthlyStart = new Date(Date.UTC(dailyStart.getUTCFullYear(), dailyStart.getUTCMonth(), 1, normalizedResetHourUtc, 0, 0, 0));
  const monthlyEnd = new Date(Date.UTC(dailyStart.getUTCFullYear(), dailyStart.getUTCMonth() + 1, 1, normalizedResetHourUtc, 0, 0, 0));

  const yearlyStart = new Date(Date.UTC(dailyStart.getUTCFullYear(), 0, 1, normalizedResetHourUtc, 0, 0, 0));
  const yearlyEnd = new Date(Date.UTC(dailyStart.getUTCFullYear() + 1, 0, 1, normalizedResetHourUtc, 0, 0, 0));

  const weekOneAnchor = new Date(Date.UTC(weeklyStart.getUTCFullYear(), 0, 4));
  const weekOneDay = weekOneAnchor.getUTCDay() || 7;
  weekOneAnchor.setUTCDate(weekOneAnchor.getUTCDate() - (weekOneDay - 1));
  const isoWeek = Math.floor((weeklyStart.getTime() - weekOneAnchor.getTime()) / (7 * 24 * 60 * 60 * 1000)) + 1;

  await db.insert(questCadenceWindows).values([
    {
      cadenceType: "daily",
      periodKey: dailyStart.toISOString().slice(0, 10),
      windowStartAt: dailyStart,
      windowEndAt: dailyEnd,
    },
    {
      cadenceType: "weekly",
      periodKey: `${weeklyStart.getUTCFullYear()}-W${String(isoWeek).padStart(2, "0")}`,
      windowStartAt: weeklyStart,
      windowEndAt: weeklyEnd,
    },
    {
      cadenceType: "monthly",
      periodKey: `${monthlyStart.getUTCFullYear()}-${String(monthlyStart.getUTCMonth() + 1).padStart(2, "0")}`,
      windowStartAt: monthlyStart,
      windowEndAt: monthlyEnd,
    },
    {
      cadenceType: "yearly",
      periodKey: `${yearlyStart.getUTCFullYear()}`,
      windowStartAt: yearlyStart,
      windowEndAt: yearlyEnd,
    },
  ]).onConflictDoNothing();

  await db.insert(questGradeRanks).values([
    { grade: "SS", rankValue: 7 },
    { grade: "S", rankValue: 6 },
    { grade: "A", rankValue: 5 },
    { grade: "B", rankValue: 4 },
    { grade: "C", rankValue: 3 },
    { grade: "D", rankValue: 2 },
    { grade: "F", rankValue: 1 },
  ]).onConflictDoNothing();

  await db.insert(questDefinitions).values([
    {
      code: "daily_sortie_clear_1",
      name: "Daily Sortie Drill",
      description: "Clear one stage today",
      cadenceType: "daily",
      isActive: true,
    },
    {
      code: "weekly_boss_clear_3",
      name: "Weekly Boss Pressure",
      description: "Clear three boss encounters this week",
      cadenceType: "weekly",
      isActive: true,
    },
    {
      code: "monthly_clear_a_plus",
      name: "Monthly Elite Sweep",
      description: "Clear a stage with A rank or better",
      cadenceType: "monthly",
      isActive: true,
    },
    {
      code: "yearly_stage_enter_11",
      name: "Yearly Patrol Entry",
      description: "Enter stage 1-1",
      cadenceType: "yearly",
      isActive: true,
    },
    {
      code: "one_time_first_clear",
      name: "First Victory",
      description: "Clear your first stage",
      cadenceType: "one_time",
      isActive: true,
    },
    {
      code: "chain_starter_1",
      name: "Starter Chain I",
      description: "Defeat 2 enemies",
      cadenceType: "one_time",
      isActive: true,
      chainId: "starter_chain",
      chainStep: 1,
      requiresClaimToUnlockNext: true,
    },
    {
      code: "chain_starter_2",
      name: "Starter Chain II",
      description: "Enter stage 1-1",
      cadenceType: "one_time",
      isActive: true,
      chainId: "starter_chain",
      chainStep: 2,
      requiresClaimToUnlockNext: true,
    },
    {
      code: "chain_starter_3",
      name: "Starter Chain III",
      description: "Clear stage 1-1",
      cadenceType: "one_time",
      isActive: true,
      chainId: "starter_chain",
      chainStep: 3,
      requiresClaimToUnlockNext: true,
    },
  ]).onConflictDoNothing({ target: questDefinitions.code });

  const questCodes = [
    "daily_sortie_clear_1",
    "weekly_boss_clear_3",
    "monthly_clear_a_plus",
    "yearly_stage_enter_11",
    "one_time_first_clear",
    "chain_starter_1",
    "chain_starter_2",
    "chain_starter_3",
  ] as const;

  const questByCode = new Map<string, number>();
  for (const code of questCodes) {
    const quest = await db.query.questDefinitions.findFirst({ where: eq(questDefinitions.code, code) });
    if (!quest) {
      throw new Error(`Seed quest definition missing: ${code}`);
    }
    questByCode.set(code, quest.id);
  }

  await db.insert(questObjectives).values([
    {
      questDefinitionId: questByCode.get("daily_sortie_clear_1")!,
      objectiveOrder: 1,
      objectiveType: "stage_clear",
      targetCount: 1,
      targetMapId: world.id,
      targetStageId: stage11.id,
    },
    {
      questDefinitionId: questByCode.get("weekly_boss_clear_3")!,
      objectiveOrder: 1,
      objectiveType: "kill_count",
      targetCount: 3,
      targetEnemyKey: "boss",
    },
    {
      questDefinitionId: questByCode.get("monthly_clear_a_plus")!,
      objectiveOrder: 1,
      objectiveType: "stage_clear_min_grade",
      targetCount: 1,
      targetMapId: world.id,
      targetStageId: stage11.id,
      targetMinClearGrade: "A",
    },
    {
      questDefinitionId: questByCode.get("yearly_stage_enter_11")!,
      objectiveOrder: 1,
      objectiveType: "stage_enter",
      targetCount: 1,
      targetMapId: world.id,
      targetStageId: stage11.id,
    },
    {
      questDefinitionId: questByCode.get("one_time_first_clear")!,
      objectiveOrder: 1,
      objectiveType: "stage_clear",
      targetCount: 1,
      targetMapId: world.id,
      targetStageId: stage11.id,
    },
    {
      questDefinitionId: questByCode.get("chain_starter_1")!,
      objectiveOrder: 1,
      objectiveType: "kill_count",
      targetCount: 2,
      targetEnemyKey: "normal",
    },
    {
      questDefinitionId: questByCode.get("chain_starter_2")!,
      objectiveOrder: 1,
      objectiveType: "stage_enter",
      targetCount: 1,
      targetMapId: world.id,
      targetStageId: stage11.id,
    },
    {
      questDefinitionId: questByCode.get("chain_starter_3")!,
      objectiveOrder: 1,
      objectiveType: "stage_clear",
      targetCount: 1,
      targetMapId: world.id,
      targetStageId: stage11.id,
    },
  ]).onConflictDoNothing();

  await db.insert(questRewards).values([
    {
      questDefinitionId: questByCode.get("daily_sortie_clear_1")!,
      rewardType: "resource",
      resourceType: "fuel",
      amount: 100,
    },
    {
      questDefinitionId: questByCode.get("weekly_boss_clear_3")!,
      rewardType: "resource",
      resourceType: "ammo",
      amount: 150,
    },
    {
      questDefinitionId: questByCode.get("monthly_clear_a_plus")!,
      rewardType: "equipment",
      equipmentTemplateId: twinGun.id,
      amount: 1,
    },
    {
      questDefinitionId: questByCode.get("yearly_stage_enter_11")!,
      rewardType: "resource",
      resourceType: "premium_material",
      amount: 5,
    },
    {
      questDefinitionId: questByCode.get("one_time_first_clear")!,
      rewardType: "ship",
      shipTemplateId: fubukiTemplate.id,
      amount: 1,
    },
    {
      questDefinitionId: questByCode.get("chain_starter_1")!,
      rewardType: "resource",
      resourceType: "steel",
      amount: 80,
    },
    {
      questDefinitionId: questByCode.get("chain_starter_2")!,
      rewardType: "resource",
      resourceType: "bauxite",
      amount: 80,
    },
    {
      questDefinitionId: questByCode.get("chain_starter_3")!,
      rewardType: "equipment",
      equipmentTemplateId: twinGun.id,
      amount: 1,
    },
  ]).onConflictDoNothing();

  // 12) Seed preset tables.
  await db.insert(fleetPresets).values({
    userId: seededUser.id,
    name: "Starter Preset",
    sortOrder: 0,
  }).onConflictDoNothing();

  const seededFleetPreset = await db.query.fleetPresets.findFirst({
    where: eq(fleetPresets.userId, seededUser.id),
  });

  if (!seededFleetPreset) {
    throw new Error("Seed fleet preset missing after insert");
  }

  await db.insert(fleetPresetMembers).values([
    { fleetPresetId: seededFleetPreset.id, slotIndex: 0, shipTemplateId: fubukiTemplate.id },
    { fleetPresetId: seededFleetPreset.id, slotIndex: 1, shipTemplateId: akagiTemplate.id },
  ]).onConflictDoNothing();

  await db.insert(shipEquipmentPresets).values({
    userId: seededUser.id,
    name: "Starter DD Gun Preset",
    shipTemplateId: fubukiTemplate.id,
    sortOrder: 0,
  }).onConflictDoNothing();

  const seededShipEquipPreset = await db.query.shipEquipmentPresets.findFirst({
    where: eq(shipEquipmentPresets.userId, seededUser.id),
  });

  if (!seededShipEquipPreset) {
    throw new Error("Seed ship equipment preset missing after insert");
  }

  await db.insert(shipEquipmentPresetItems).values([
    { shipEquipmentPresetId: seededShipEquipPreset.id, slotIndex: 0, equipmentTemplateId: twinGun.id },
  ]).onConflictDoNothing();

  // 13) Seed repair runtime table.
  const existingRepairRun = await db.query.playerRepairRuns.findFirst({
    where: eq(playerRepairRuns.userId, seededUser.id),
  });

  if (!existingRepairRun) {
    const nowTs = new Date();
    const startedAt = new Date(nowTs.getTime() - 120 * 60 * 1000);
    const endsAt = new Date(startedAt.getTime() + 30 * 60 * 1000);
    const completedAt = new Date(endsAt.getTime() + 60 * 1000);
    const claimedAt = new Date(completedAt.getTime() + 60 * 1000);

    await db.insert(playerRepairRuns).values({
      userId: seededUser.id,
      rosterEntryId: seededRoster.id,
      status: "claimed",
      hpLostSnapshot: 5,
      shipWeightSnapshot: fubukiTemplate.weight,
      shipLevelSnapshot: seededRoster.level,
      durationMinutesSnapshot: 30,
      startedAt,
      endsAt,
      completedAt,
      claimedAt,
      claimIdempotencyKey: `seed_repair_claim_${seededUser.id}`,
    });
  }

  // 14) Seed player quest runtime tables.
  const dailyWindow = await db.query.questCadenceWindows.findFirst({
    where: eq(questCadenceWindows.cadenceType, "daily"),
  });
  const dailyQuestDef = await db.query.questDefinitions.findFirst({
    where: eq(questDefinitions.code, "daily_sortie_clear_1"),
  });

  if (!dailyWindow || !dailyQuestDef) {
    throw new Error("Seed daily quest runtime prerequisites missing");
  }

  await db.insert(playerQuests).values({
    userId: seededUser.id,
    questDefinitionId: dailyQuestDef.id,
    cadenceWindowId: dailyWindow.id,
    status: "available",
  }).onConflictDoNothing();

  const seededPlayerQuest = await db.query.playerQuests.findFirst({
    where: and(
      eq(playerQuests.userId, seededUser.id),
      eq(playerQuests.questDefinitionId, dailyQuestDef.id),
      eq(playerQuests.cadenceWindowId, dailyWindow.id)
    ),
  });

  const dailyQuestObjective = await db.query.questObjectives.findFirst({
    where: eq(questObjectives.questDefinitionId, dailyQuestDef.id),
  });

  if (!seededPlayerQuest || !dailyQuestObjective) {
    throw new Error("Seed player quest runtime rows missing after insert");
  }

  await db.insert(playerQuestObjectiveProgress).values({
    playerQuestId: seededPlayerQuest.id,
    questObjectiveId: dailyQuestObjective.id,
    progressCount: 0,
    isComplete: false,
  }).onConflictDoNothing();

  // 15) Seed sortie runtime tables with one finalized sample.
  const sortiePhaseToken = `seed_sortie_${seededUser.id}`;
  let seededSortie = await db.query.playerSorties.findFirst({
    where: eq(playerSorties.phaseToken, sortiePhaseToken),
  });

  if (!seededSortie) {
    const startedAt = new Date(Date.now() - 30 * 60 * 1000);
    const endedAt = new Date(startedAt.getTime() + 20 * 60 * 1000);
    const finalizedAt = new Date(endedAt.getTime() + 60 * 1000);

    await db.insert(playerSorties).values({
      userId: seededUser.id,
      fleetId: seededFleet.id,
      worldStageId: stage11.id,
      currentNodeId: nodeC.id,
      state: "finalized",
      phaseToken: sortiePhaseToken,
      phaseIndex: 1,
      pendingManualChoice: false,
      disconnectFinalizationPending: false,
      startedAt,
      lastTransitionAt: endedAt,
      endedAt,
      finalizedAt,
      finalizationReason: "explicit",
    });

    seededSortie = await db.query.playerSorties.findFirst({
      where: eq(playerSorties.phaseToken, sortiePhaseToken),
    });
  }

  if (!seededSortie) {
    throw new Error("Seed sortie missing after insert");
  }

  await db.insert(playerSortieNodeVisits).values({
    playerSortieId: seededSortie.id,
    nodeId: nodeA.id,
    visitOrder: 1,
    routeMode: "manual",
    selectedRouteId: routeFromA.id,
    outcomeType: "navigation",
    outcomePayload: { selectedRouteId: routeFromA.id },
  }).onConflictDoNothing();

  const seededNodeVisit = await db.query.playerSortieNodeVisits.findFirst({
    where: and(
      eq(playerSortieNodeVisits.playerSortieId, seededSortie.id),
      eq(playerSortieNodeVisits.visitOrder, 1)
    ),
  });

  if (!seededNodeVisit) {
    throw new Error("Seed sortie node visit missing after insert");
  }

  await db.insert(playerSortieManualChoices).values({
    playerSortieId: seededSortie.id,
    nodeVisitId: seededNodeVisit.id,
    nodeId: nodeA.id,
    choiceToken: `seed_choice_${seededSortie.id}`,
    allowedEdgeIds: [routeFromA.id],
    selectedRouteId: routeFromA.id,
    status: "resolved",
    resolvedAt: new Date(),
  }).onConflictDoNothing();

  const existingBattleSnapshot = await db.query.playerSortieBattleSnapshots.findFirst({
    where: eq(playerSortieBattleSnapshots.playerSortieId, seededSortie.id),
  });

  if (!existingBattleSnapshot) {
    await db.insert(playerSortieBattleSnapshots).values({
      playerSortieId: seededSortie.id,
      nodeVisitId: seededNodeVisit.id,
      nodeId: nodeC.id,
      formation: "line_ahead",
      battleResult: "victory",
      expDelta: 20,
      resourceDelta: { fuel: -3, ammo: -2 },
      rewardPayload: { steel: 10 },
    });
  }

  await db.insert(playerSortiePhaseTransitions).values({
    playerSortieId: seededSortie.id,
    phaseIndex: 1,
    fromState: "started",
    toState: "finalized",
    phaseToken: `seed_phase_transition_${seededSortie.id}`,
    requiredAction: "ack_result",
    payload: { reason: "seed_finalization" },
  }).onConflictDoNothing();

  // 16) Seed audit table.
  const existingAuditEvent = await db.query.auditEvents.findFirst({
    where: and(
      eq(auditEvents.userId, seededUser.id),
      eq(auditEvents.action, "seed_setup")
    ),
  });

  if (!existingAuditEvent) {
    await db.insert(auditEvents).values({
      userId: seededUser.id,
      action: "seed_setup",
      source: "seed",
      entityType: "user",
      entityId: String(seededUser.id),
      idempotencyKey: `seed_audit_${seededUser.id}`,
      metadata: { initialized: true },
    });
  }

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
