import "dotenv/config";

import {sql, type Table, and, eq, getTableColumns} from "drizzle-orm";

import {
  baseUpgradeTemplateCosts,
  baseUpgradeTemplates,
  equipmentTemplateStats,
  // equipmentTemplateTags,
  equipmentTemplateUpgradeStats,
  equipmentTemplateUpgradeCosts,
  equipmentTemplates,
  expeditionEquipmentRequirements,
  expeditionRewardModifiers,
  expeditionRewards,
  expeditionShipTypeRequirements,
  expeditionStatRequirements,
  expeditionTemplates,
  fleets,
  fleetMembers,
  playerEquipment,
  playerExpeditionRunRewards,
  playerExpeditionRuns,
  playerAccountCaps,
  playerBase,
  playerPassiveRegen,
  playerResourceCaps,
  shipLevelExpThresholds,
  shipTemplateEquipmentSlots,
  playerWorldProgression,
  playerResources,
  rosterEquipmentAssignments,
  rosterEntries,
  shipLimitBreakEvents,
  shipLuckGrowthEvents,
  // shipTypeSlotRules,
  shipTemplates,
  userSessions,
  users,
  worldStageNodes,
  worldStageRouteConditions,
  worldStageRoutes,
  worldStages,
  worldTemplates,
} from "./schema";
import { db } from "./client";

// async function ensureUser(username: string, passwordHash: string) {
//   await db
//     .insert(users)
//     .values({ username, passwordHash })
//     .onConflictDoNothing({ target: users.username });

//   const row = await db.query.users.findFirst({
//     where: eq(users.username, username),
//   });

//   if (!row) {
//     throw new Error("Failed to create or fetch seeded user");
//   }

//   return row;
// }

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

  for (const columnName in columns) {
    // Automatically skip primary keys/uniques causing the conflict
    if (conflictKeys.includes(columnName as keyof T['_']['columns'])) {
      continue;
    }

    const dbColumnName = columns[columnName].name;
    // Map the JS property name to the raw SQL excluded counterpart
    updateSet[columnName] = sql.raw(`excluded.${dbColumnName}`);
  }

  return updateSet;
}

async function main() {
  // 1) Seed class slot rules.
  // await db.insert(shipTypeSlotRules).values([
  //   { shipType: "coastal", minSlots: 1, maxSlots: 3 },
  //   { shipType: "destroyer", minSlots: 2, maxSlots: 4 },
  //   { shipType: "auxiliary", minSlots: 2, maxSlots: 4 },
  //   { shipType: "light_cruiser", minSlots: 3, maxSlots: 5 },
  //   { shipType: "heavy_cruiser", minSlots: 4, maxSlots: 6 },
  //   { shipType: "aircraft_carrier", minSlots: 4, maxSlots: 6 },
  //   { shipType: "battleship", minSlots: 4, maxSlots: 6 },
  // ]).onConflictDoUpdate({
  //   target: shipTypeSlotRules.shipType,
  //   set: syncColumnsOnConflict(shipTypeSlotRules, ['shipType']),
  // });

  // 2) Seed a small ship template set.
  // await db.insert(shipTemplates).values([
  //   {
  //     code: "fubuki_base",
  //     name: "Fubuki",
  //     description: "Starter destroyer template",
  //     rarity: 2,
  //     shipType: "destroyer",
  //     shipClass: "Fubuki",
  //     nationality: "Japan",
  //     firepower: 12,
  //     torpedo: 24,
  //     aa: 10,
  //     armor: 9,
  //     hp: 15,
  //     evasion: 18,
  //     airplaneCount: 0,
  //     asw: 20,
  //     speed: "fast",
  //     los: 7,
  //     range: "short",
  //     luck: 10,
  //     capFirepower: 69,
  //     capTorpedo: 89,
  //     capAA: 59,
  //     capArmor: 49,
  //     capEvasion: 89,
  //     capASW: 79,
  //     capLOS: 49,
  //     capLuck: 49,
  //     totalFuel: 15,
  //     totalAmmo: 15,
  //     weight: 8,
  //     slotCount: 3,
  //   },
  //   {
  //     code: "akagi_base",
  //     name: "Akagi",
  //     description: "Starter carrier template",
  //     rarity: 4,
  //     shipType: "aircraft_carrier",
  //     shipClass: "Akagi",
  //     nationality: "Japan",
  //     firepower: 0,
  //     torpedo: 0,
  //     aa: 28,
  //     armor: 32,
  //     hp: 44,
  //     evasion: 20,
  //     airplaneCount: 72,
  //     asw: 0,
  //     speed: "fast",
  //     los: 42,
  //     range: "long",
  //     luck: 12,
  //     capFirepower: 59,
  //     capTorpedo: 0,
  //     capAA: 119,
  //     capArmor: 89,
  //     capEvasion: 79,
  //     capASW: 0,
  //     capLOS: 99,
  //     capLuck: 69,
  //     totalFuel: 60,
  //     totalAmmo: 60,
  //     weight: 36,
  //     slotCount: 4,
  //   },
  // ]).onConflictDoUpdate({
  //   target: shipTemplates.code,
  //   set: syncColumnsOnConflict(shipTemplates, ['code', 'id']),
  // });


  // // 3) Seed a small equipment template set.
  // await db.insert(equipmentTemplates).values([
  //   {
  //     code: "drum_canister",
  //     name: "Drum Canister",
  //     description: "Auxiliary logistics equipment",
  //     type: "special",
  //     rarity: 2,
  //     behaviorKey: "none",
  //     maxUpgradeLevel: 0,
  //   },
  //   {
  //     code: "basic_repair_team",
  //     name: "Basic Repair Team",
  //     description: "Emergency repair consumable",
  //     type: "special",
  //     rarity: 3,
  //     behaviorKey: "none",
  //     maxUpgradeLevel: 0,
  //   },
  //   {
  //     code: "127mm_twin_gun",
  //     name: "12.7cm Twin Gun Mount",
  //     description: "Upgradeable starter main gun",
  //     type: "main_gun",
  //     rarity: 2,
  //     behaviorKey: "none",
  //     maxUpgradeLevel: 10,
  //   },
  // ]).onConflictDoNothing({ target: equipmentTemplates.code });

  // // 3.1) Seed equipment upgrade costs with multi-resource combinations per level.
  // const twinGun = await db.query.equipmentTemplates.findFirst({
  //   where: eq(equipmentTemplates.code, "127mm_twin_gun"),
  // });

  // if (!twinGun) {
  //   throw new Error("Seed equipment template missing: 127mm_twin_gun");
  // }

  // await db.insert(equipmentTemplateUpgradeCosts).values([
  //   // Level 1 consumes multiple resources at once.
  //   { equipmentTemplateId: twinGun.id, upgradeLevel: 1, resourceType: "fuel", amount: 30 },
  //   { equipmentTemplateId: twinGun.id, upgradeLevel: 1, resourceType: "steel", amount: 40 },
  //   { equipmentTemplateId: twinGun.id, upgradeLevel: 1, resourceType: "improvement_material", amount: 1 },
  //   // Level 2 also uses a mixed resource bundle.
  //   { equipmentTemplateId: twinGun.id, upgradeLevel: 2, resourceType: "ammo", amount: 25 },
  //   { equipmentTemplateId: twinGun.id, upgradeLevel: 2, resourceType: "steel", amount: 55 },
  //   { equipmentTemplateId: twinGun.id, upgradeLevel: 2, resourceType: "improvement_material", amount: 2 },
  // ]).onConflictDoNothing();

  // const fubukiTemplateForSlots = await db.query.shipTemplates.findFirst({ where: eq(shipTemplates.code, "fubuki_base") });
  // const akagiTemplateForSlots = await db.query.shipTemplates.findFirst({ where: eq(shipTemplates.code, "akagi_base") });

  // if (!fubukiTemplateForSlots || !akagiTemplateForSlots) {
  //   throw new Error("Seed ship templates missing for slot seed baseline");
  // }

  // await db.insert(shipTemplateEquipmentSlots).values([
  //   { shipTemplateId: fubukiTemplateForSlots.id, slotIndex: 0 },
  //   { shipTemplateId: fubukiTemplateForSlots.id, slotIndex: 1},
  //   { shipTemplateId: fubukiTemplateForSlots.id, slotIndex: 2},
  //   { shipTemplateId: akagiTemplateForSlots.id, slotIndex: 0},
  //   { shipTemplateId: akagiTemplateForSlots.id, slotIndex: 1},
  //   { shipTemplateId: akagiTemplateForSlots.id, slotIndex: 2},
  //   { shipTemplateId: akagiTemplateForSlots.id, slotIndex: 3},
  // ]).onConflictDoNothing();

  // await db.insert(equipmentTemplateStats).values([
  //   { equipmentTemplateId: twinGun.id, statKey: "firepower", statValue: 2 },
  //   { equipmentTemplateId: twinGun.id, statKey: "aa", statValue: 1 },
  // ]).onConflictDoNothing();

  // await db.insert(equipmentTemplateTags).values([
  //   { equipmentTemplateId: twinGun.id, tag: "main_gun" },
  //   { equipmentTemplateId: twinGun.id, tag: "other" },
  // ]).onConflictDoNothing();

  // await db.insert(equipmentTemplateUpgradeStats).values([
  //   { equipmentTemplateId: twinGun.id, upgradeLevel: 1, statKey: "firepower", statDelta: 1 },
  //   { equipmentTemplateId: twinGun.id, upgradeLevel: 2, statKey: "firepower", statDelta: 1 },
  // ]).onConflictDoNothing();

  // 4) Seed one player and baseline account state.
  // const seededUser = await ensureUser("test_admiral", "dev_only_hash_change_me");

  // const existingSession = await db.query.userSessions.findFirst({
  //   where: eq(userSessions.userId, seededUser.id),
  // });

  // if (!existingSession) {
  //   const nowTs = new Date();
  //   const expiresAt = new Date(nowTs);
  //   expiresAt.setUTCDate(expiresAt.getUTCDate() + 7);

  //   await db.insert(userSessions).values({
  //     userId: seededUser.id,
  //     sessionTokenHash: `seed_session_${seededUser.id}`,
  //     expiresAt,
  //   });
  // }

  // await db.insert(playerBase).values({
  //   userId: seededUser.id,
  //   level: 1,
  //   experience: 0,
  // }).onConflictDoNothing();

  // await db.insert(playerAccountCaps).values({
  //   userId: seededUser.id,
  //   shipgirlCapAmount: 100,
  //   equipmentCapAmount: 400,
  //   fleetPresetCapacity: 1,
  //   shipEquipmentPresetCapacity: 2,
  // }).onConflictDoNothing();

  // // 5) Seed baseline resources.
  // await db.insert(playerResources).values([
  //   { userId: seededUser.id, resourceType: "fuel", amount: 1500 },
  //   { userId: seededUser.id, resourceType: "ammo", amount: 1500 },
  //   { userId: seededUser.id, resourceType: "steel", amount: 1200 },
  //   { userId: seededUser.id, resourceType: "bauxite", amount: 900 },
  //   { userId: seededUser.id, resourceType: "instant_repair", amount: 5 },
  //   { userId: seededUser.id, resourceType: "instant_construction", amount: 2 },
  //   { userId: seededUser.id, resourceType: "premium_material", amount: 20 },
  // ]).onConflictDoNothing();

  // await db.insert(playerResourceCaps).values([
  //   { userId: seededUser.id, resourceType: "fuel", level: 1, capAmount: 3000 },
  //   { userId: seededUser.id, resourceType: "ammo", level: 1, capAmount: 3000 },
  //   { userId: seededUser.id, resourceType: "steel", level: 1, capAmount: 3000 },
  //   { userId: seededUser.id, resourceType: "bauxite", level: 1, capAmount: 3000 },
  // ]).onConflictDoNothing();

  // await db.insert(playerPassiveRegen).values([
  //   { userId: seededUser.id, resourceType: "fuel", level: 1, regenPerHour: 10 },
  //   { userId: seededUser.id, resourceType: "ammo", level: 1, regenPerHour: 10 },
  //   { userId: seededUser.id, resourceType: "steel", level: 1, regenPerHour: 8 },
  //   { userId: seededUser.id, resourceType: "bauxite", level: 1, regenPerHour: 6 },
  // ]).onConflictDoNothing();

  // 6) Seed one roster row if player has none.
  // const existingRoster = await db.query.rosterEntries.findFirst({
  //   where: eq(rosterEntries.userId, seededUser.id),
  // });

  // if (!existingRoster) {
  //   const fubuki = await db.query.shipTemplates.findFirst({ where: eq(shipTemplates.code, "fubuki_base") });
  //   if (!fubuki) throw new Error("Seed ship template missing: fubuki_base");

  //   await db.insert(rosterEntries).values({
  //     userId: seededUser.id,
  //     shipTemplateId: fubuki.id,
  //     level: 1,
  //     currentFirepower: fubuki.firepower,
  //     currentTorpedo: fubuki.torpedo,
  //     currentAa: fubuki.aa,
  //     currentArmor: fubuki.armor,
  //     currentEvasion: fubuki.evasion,
  //     currentAsw: fubuki.asw,
  //     currentLos: fubuki.los,
  //     currentLuck: fubuki.luck,
  //     maxHp: fubuki.hp,
  //     currentHp: fubuki.hp,
  //     currentFuel: fubuki.totalFuel,
  //     currentAmmo: fubuki.totalAmmo,
  //     currentAirplaneCount: fubuki.airplaneCount,
  //     isLocked: false,
  //   });
  // }

  // const seededRoster = await db.query.rosterEntries.findFirst({
  //   where: eq(rosterEntries.userId, seededUser.id),
  // });

  // if (!seededRoster) {
  //   throw new Error("Seed roster entry missing after roster baseline insert");
  // }

  // const existingLimitBreakEvent = await db.query.shipLimitBreakEvents.findFirst({
  //   where: eq(shipLimitBreakEvents.rosterEntryId, seededRoster.id),
  // });

  // if (!existingLimitBreakEvent) {
  //   await db.insert(shipLimitBreakEvents).values({
  //     userId: seededUser.id,
  //     rosterEntryId: seededRoster.id,
  //     consumedShipTemplateId: fubukiTemplateForSlots.id,
  //     consumedRosterEntryId: null,
  //     previousLimitBreakCount: 0,
  //     newLimitBreakCount: 1,
  //     previousMaxLevel: 100,
  //     newMaxLevel: 110,
  //     idempotencyKey: `seed_limit_break_${seededUser.id}`,
  //   });
  // }

  // const existingLuckGrowthEvent = await db.query.shipLuckGrowthEvents.findFirst({
  //   where: eq(shipLuckGrowthEvents.rosterEntryId, seededRoster.id),
  // });

  // if (!existingLuckGrowthEvent) {
  //   await db.insert(shipLuckGrowthEvents).values({
  //     userId: seededUser.id,
  //     rosterEntryId: seededRoster.id,
  //     consumedShipTemplateId: fubukiTemplateForSlots.id,
  //     consumedRosterEntryId: null,
  //     previousLuckBonus: 0,
  //     newLuckBonus: 1,
  //     idempotencyKey: `seed_luck_growth_${seededUser.id}`,
  //   });
  // }

  // const existingPlayerEquipment = await db.query.playerEquipment.findFirst({
  //   where: eq(playerEquipment.userId, seededUser.id),
  // });

  // if (!existingPlayerEquipment) {
  //   await db.insert(playerEquipment).values({
  //     userId: seededUser.id,
  //     equipmentTemplateId: twinGun.id,
  //     upgradeLevel: 1,
  //     isLocked: false,
  //   });
  // }

  // const seededPlayerEquipment = await db.query.playerEquipment.findFirst({
  //   where: eq(playerEquipment.userId, seededUser.id),
  // });

  // if (!seededPlayerEquipment) {
  //   throw new Error("Seed player equipment missing after insert");
  // }

  // await db.insert(rosterEquipmentAssignments).values({
  //   rosterEntryId: seededRoster.id,
  //   slotIndex: 0,
  //   playerEquipmentId: seededPlayerEquipment.id,
  // }).onConflictDoNothing();

  // 7) Seed one fleet if player has none.
  // const existingFleet = await db.query.fleets.findFirst({
  //   where: eq(fleets.userId, seededUser.id),
  // });

  // if (!existingFleet) {
  //   await db.insert(fleets).values({
  //     userId: seededUser.id,
  //     name: "First Fleet",
  //     isLocked: false,
  //   });
  // }

  // const seededFleet = await db.query.fleets.findFirst({
  //   where: eq(fleets.userId, seededUser.id),
  // });

  // if (!seededFleet) {
  //   throw new Error("Seed fleet missing after fleet baseline insert");
  // }

  // await db.insert(fleetMembers).values({
  //   fleetId: seededFleet.id,
  //   rosterEntryId: seededRoster.id,
  //   slotIndex: 0,
  // }).onConflictDoNothing();

  // 8) Seed one expedition template and rewards.
  // await db.insert(expeditionTemplates).values({
  //   code: "expedition_001",
  //   name: "Coastal Patrol",
  //   description: "Short logistics patrol with basic returns",
  //   durationMinutes: 30,
  //   minFleetSize: 2,
  //   maxFleetSize: 6,
  //   fuelCost: 20,
  //   ammoCost: 20,
  //   isSpecial: false,
  // }).onConflictDoNothing({ target: expeditionTemplates.code });

  // const expedition = await db.query.expeditionTemplates.findFirst({
  //   where: eq(expeditionTemplates.code, "expedition_001"),
  // });

  // if (!expedition) {
  //   throw new Error("Seed expedition template missing: expedition_001");
  // }

  // await db.insert(expeditionRewards).values([
  //   { expeditionTemplateId: expedition.id, resourceType: "fuel", baseAmount: 60 },
  //   { expeditionTemplateId: expedition.id, resourceType: "ammo", baseAmount: 40 },
  //   { expeditionTemplateId: expedition.id, resourceType: "steel", baseAmount: 30 },
  //   { expeditionTemplateId: expedition.id, resourceType: "instant_repair", baseAmount: 1 },
  // ]).onConflictDoNothing();

  // await db.insert(expeditionShipTypeRequirements).values([
  //   { expeditionTemplateId: expedition.id, shipType: "destroyer", minimumCount: 1 },
  // ]).onConflictDoNothing();

  // await db.insert(expeditionStatRequirements).values([
  //   { expeditionTemplateId: expedition.id, statKey: "los", minimumValue: 5 },
  // ]).onConflictDoNothing();

  // await db.insert(expeditionEquipmentRequirements).values([
  //   { expeditionTemplateId: expedition.id, equipmentTag: "drum", minimumCount: 1 },
  // ]).onConflictDoNothing();

  // await db.insert(expeditionRewardModifiers).values([
  //   {
  //     expeditionTemplateId: expedition.id,
  //     triggerEquipmentTag: "drum",
  //     minimumTagCount: 1,
  //     resourceType: "fuel",
  //     bonusPercentBps: 500,
  //     maxBonusPercentBps: 1500,
  //   },
  // ]).onConflictDoNothing();

  // const existingExpeditionRun = await db.query.playerExpeditionRuns.findFirst({
  //   where: eq(playerExpeditionRuns.userId, seededUser.id),
  // });

  // if (!existingExpeditionRun) {
  //   const nowTs = new Date();
  //   const startedAt = new Date(nowTs.getTime() - 45 * 60 * 1000);
  //   const endsAt = new Date(startedAt.getTime() + expedition.durationMinutes * 60 * 1000);
  //   const completedAt = new Date(endsAt.getTime() + 60 * 1000);
  //   const claimedAt = new Date(completedAt.getTime() + 60 * 1000);

  //   await db.insert(playerExpeditionRuns).values({
  //     userId: seededUser.id,
  //     fleetId: seededFleet.id,
  //     expeditionTemplateId: expedition.id,
  //     status: "claimed",
  //     fuelCostSnapshot: expedition.fuelCost,
  //     ammoCostSnapshot: expedition.ammoCost,
  //     rewardBonusSnapshotBps: 500,
  //     startedAt,
  //     endsAt,
  //     completedAt,
  //     claimedAt,
  //     claimIdempotencyKey: `seed_expedition_claim_${seededUser.id}`,
  //   });
  // }

  // const seededExpeditionRun = await db.query.playerExpeditionRuns.findFirst({
  //   where: eq(playerExpeditionRuns.userId, seededUser.id),
  // });

  // if (!seededExpeditionRun) {
  //   throw new Error("Seed expedition run missing after runtime seed insert");
  // }

  // await db.insert(playerExpeditionRunRewards).values([
  //   {
  //     playerExpeditionRunId: seededExpeditionRun.id,
  //     resourceType: "fuel",
  //     baseAmount: 60,
  //     bonusAmount: 3,
  //     totalAmount: 63,
  //   },
  //   {
  //     playerExpeditionRunId: seededExpeditionRun.id,
  //     resourceType: "ammo",
  //     baseAmount: 40,
  //     bonusAmount: 2,
  //     totalAmount: 42,
  //   },
  // ]).onConflictDoNothing();

  // 8.5) Seed world/stage graph content used by routing and progression.
  // await db.insert(worldTemplates).values({
  //   name: "Nansei Patrol Area",
  // }).onConflictDoNothing({ target: worldTemplates.name });

  // const world = await db.query.worldTemplates.findFirst({
  //   where: eq(worldTemplates.name, "Nansei Patrol Area"),
  // });

  // if (!world) {
  //   throw new Error("Seed world template missing: Nansei Patrol Area");
  // }

  // await db.insert(worldStages).values({
  //   worldTemplateId: world.id,
  //   stageNumber: 1,
  //   stageType: "normal",
  //   name: "Area 1-1: Coastal Sweep",
  //   clearsRequired: 1,
  //   hasBossHealthBar: false,
  //   nodeCount: 3,
  // }).onConflictDoNothing();

  // const stage11 = await db.query.worldStages.findFirst({
  //   where: and(
  //     eq(worldStages.worldTemplateId, world.id),
  //     eq(worldStages.stageNumber, 1)
  //   ),
  // });

  // if (!stage11) {
  //   throw new Error("Seed world stage missing: Nansei Patrol Area 1-1");
  // }

  // await db.insert(worldStageNodes).values([
  //   { worldStageId: stage11.id, nodeCode: "A", nodeType: "start", nodeIndex: 1 },
  //   { worldStageId: stage11.id, nodeCode: "B", nodeType: "dead_end", nodeIndex: 2 },
  //   { worldStageId: stage11.id, nodeCode: "C", nodeType: "boss", nodeIndex: 3 },
  // ]).onConflictDoNothing();

  // const nodeA = await db.query.worldStageNodes.findFirst({
  //   where: and(eq(worldStageNodes.worldStageId, stage11.id), eq(worldStageNodes.nodeCode, "A")),
  // });
  // const nodeB = await db.query.worldStageNodes.findFirst({
  //   where: and(eq(worldStageNodes.worldStageId, stage11.id), eq(worldStageNodes.nodeCode, "B")),
  // });
  // const nodeC = await db.query.worldStageNodes.findFirst({
  //   where: and(eq(worldStageNodes.worldStageId, stage11.id), eq(worldStageNodes.nodeCode, "C")),
  // });

  // if (!nodeA || !nodeB || !nodeC) {
  //   throw new Error("Seed world stage nodes missing for Nansei Patrol Area 1-1");
  // }

  // await db.insert(worldStageRoutes).values({
  //   worldStageId: stage11.id,
  //   fromNodeId: nodeA.id,
  //   routeMode: "manual",
  //   successNodeId: nodeC.id,
  //   failureNodeId: nodeB.id,
  // }).onConflictDoNothing();

  // const routeFromA = await db.query.worldStageRoutes.findFirst({
  //   where: and(
  //     eq(worldStageRoutes.worldStageId, stage11.id),
  //     eq(worldStageRoutes.fromNodeId, nodeA.id)
  //   ),
  // });

  // if (!routeFromA) {
  //   throw new Error("Seed world route missing for Nansei Patrol Area 1-1 from node A");
  // }

  // await db.insert(worldStageRouteConditions).values([
  //   {
  //     routeId: routeFromA.id,
  //     conditionType: "composition",
  //     ruleExpression: "fleet.destroyer_count >= 2",
  //   },
  //   {
  //     routeId: routeFromA.id,
  //     conditionType: "line_of_sight",
  //     ruleExpression: "fleet.total_los >= 15",
  //   },
  // ]).onConflictDoNothing();

  // // Ensure the seeded account has baseline world progression.
  // await db.insert(playerWorldProgression).values({
  //   userId: seededUser.id,
  //   worldStageId: stage11.id,
  //   clearCount: 0,
  //   isCleared: false,
  // }).onConflictDoNothing();

  // 9) Seed base-upgrade templates and costs.
  // await db.insert(baseUpgradeTemplates).values([
  //   {
  //     code: "resource_cap_fuel_lv1",
  //     category: "resource_cap",
  //     level: 1,
  //     resourceType: "fuel",
  //     increaseAmount: 500,
  //   },
  //   {
  //     code: "passive_regen_fuel_lv1",
  //     category: "passive_regen",
  //     level: 1,
  //     resourceType: "fuel",
  //     increaseAmount: 10,
  //   },
  //   {
  //     code: "account_cap_shipgirl_lv1",
  //     category: "account_cap",
  //     level: 1,
  //     accountCapType: "shipgirl",
  //     increaseAmount: 10,
  //   },
  // ]).onConflictDoNothing();

  // const resourceCapFuelLv1 = await db.query.baseUpgradeTemplates.findFirst({
  //   where: eq(baseUpgradeTemplates.code, "resource_cap_fuel_lv1"),
  // });
  // const passiveRegenFuelLv1 = await db.query.baseUpgradeTemplates.findFirst({
  //   where: eq(baseUpgradeTemplates.code, "passive_regen_fuel_lv1"),
  // });
  // const accountCapShipgirlLv1 = await db.query.baseUpgradeTemplates.findFirst({
  //   where: eq(baseUpgradeTemplates.code, "account_cap_shipgirl_lv1"),
  // });

  // if (!resourceCapFuelLv1 || !passiveRegenFuelLv1 || !accountCapShipgirlLv1) {
  //   throw new Error("Seed base upgrade templates not found after insert");
  // }

  // await db.insert(baseUpgradeTemplateCosts).values([
  //   { baseUpgradeTemplateId: resourceCapFuelLv1.id, resourceType: "fuel", amount: 200 },
  //   { baseUpgradeTemplateId: resourceCapFuelLv1.id, resourceType: "steel", amount: 120 },
  //   { baseUpgradeTemplateId: resourceCapFuelLv1.id, resourceType: "bauxite", amount: 80 },
  //   { baseUpgradeTemplateId: passiveRegenFuelLv1.id, resourceType: "fuel", amount: 300 },
  //   { baseUpgradeTemplateId: passiveRegenFuelLv1.id, resourceType: "ammo", amount: 150 },
  //   { baseUpgradeTemplateId: accountCapShipgirlLv1.id, resourceType: "premium_material", amount: 2 },
  // ]).onConflictDoNothing();

  // 10) Seed growth-cap domain tables.
  // const expRows: Array<{ level: number; requiredExpToNext: bigint; totalExpToReach: bigint }> = [];
  // let cumulativeExp = 0n;
  // for (let level = 1; level <= 150; level += 1) {
  //   const required = level === 150 ? 0n : BigInt(100 + (level * 20));
  //   expRows.push({ level, requiredExpToNext: required, totalExpToReach: cumulativeExp });
  //   cumulativeExp += required;
  // }

  // await db.insert(shipLevelExpThresholds).values(expRows).onConflictDoNothing();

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
