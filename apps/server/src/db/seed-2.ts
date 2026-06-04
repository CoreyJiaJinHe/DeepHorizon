import "dotenv/config";

import { and, eq } from "drizzle-orm";

import {
    auditEvents,
    equipmentTemplates,
    fleets,
    fleetPresetMembers,
    fleetPresets,
    questCadenceWindows,
    questDefinitions,
    questGradeRanks,
    questObjectives,
    questRewards,
    playerQuestObjectiveProgress,
    playerQuests,
    playerQuestStatusEnum,
    playerRepairRuns,
    playerResourceCaps,
    shipLevelExpThresholds,
    shipEquipmentPresetItems,
    shipEquipmentPresets,
    shipTemplateEquipmentSlots,
    playerWorldProgression,
    playerResources,
    repairRunStatusEnum,
    resourceTypes,
    rosterEquipmentAssignments,
    rosterEntries,
    shipLimitBreakEvents,
    shipLuckGrowthEvents,
    // shipTypeSlotRules,
    shipTypeEnum,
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

    // const seededUser = await ensureUser("test_admiral", "dev_only_hash_change_me");
    // const fubukiTemplate = await db.query.shipTemplates.findFirst({ where: eq(shipTemplates.code, "fubuki_base") });
    // const akagiTemplate = await db.query.shipTemplates.findFirst({ where: eq(shipTemplates.code, "akagi_base") });

    // if (!fubukiTemplate || !akagiTemplate) {
    //     throw new Error("Seed ship templates missing for growth-cap baseline");
    // }

    // const twinGun = await db.query.equipmentTemplates.findFirst({
    //     where: eq(equipmentTemplates.code, "127mm_twin_gun"),
    // });

    // if (!twinGun) {
    //     throw new Error("Seed equipment template missing: 127mm_twin_gun");
    // }

    // const world = await db.query.worldTemplates.findFirst({
    //     where: eq(worldTemplates.name, "Nansei Patrol Area"),
    // });

    // if (!world) {
    //     throw new Error("Seed world template missing: Nansei Patrol Area");
    // }
    // const stage11 = await db.query.worldStages.findFirst({
    //     where: and(
    //         eq(worldStages.worldTemplateId, world.id),
    //         eq(worldStages.id, 1)
    //     ),
    // });

    // if (!stage11) {
    //     throw new Error("Seed world stage missing: Nansei Patrol Area 1-1");
    // }

    // const seededRoster = await db.query.rosterEntries.findFirst({
    //     where: eq(rosterEntries.userId, seededUser.id),
    // });

    // if (!seededRoster) {
    //     throw new Error("Seed roster entry missing after roster baseline insert");
    // }


    // const seededFleet = await db.query.fleets.findFirst({
    //     where: eq(fleets.userId, seededUser.id),
    // });

    // if (!seededFleet) {
    //     throw new Error("Seed fleet missing after fleet baseline insert");
    // }


    // const nodeA = await db.query.worldStageNodes.findFirst({
    //     where: and(eq(worldStageNodes.worldStageId, stage11.id), eq(worldStageNodes.nodeCode, "A")),
    // });
    // const nodeB = await db.query.worldStageNodes.findFirst({
    //     where: and(eq(worldStageNodes.worldStageId, stage11.id), eq(worldStageNodes.nodeCode, "B")),
    // });
    // const nodeC = await db.query.worldStageNodes.findFirst({
    //     where: and(eq(worldStageNodes.worldStageId, stage11.id), eq(worldStageNodes.nodeCode, "C")),
    // });

    // if (!nodeA || !nodeB || !nodeC) {
    //     throw new Error("Seed world stage nodes missing for Nansei Patrol Area 1-1");
    // }


    // const routeFromA = await db.query.worldStageRoutes.findFirst({
    //     where: and(
    //         eq(worldStageRoutes.worldStageId, stage11.id),
    //         eq(worldStageRoutes.fromNodeId, nodeA.id)
    //     ),
    // });

    // if (!routeFromA) {
    //     throw new Error("Seed world route missing for Nansei Patrol Area 1-1 from node A");
    // }


    // 11) Seed quest cadence windows and baseline quest set.
    // const resetHourUtc = Number.parseInt(process.env.DAILY_RESET_HOUR_UTC ?? "0", 10);
    // const normalizedResetHourUtc = Number.isFinite(resetHourUtc) ? Math.min(23, Math.max(0, resetHourUtc)) : 0;
    // const now = new Date();
    // const currentUtcYear = now.getUTCFullYear();
    // const currentUtcMonth = now.getUTCMonth();
    // const currentUtcDate = now.getUTCDate();

    // const dailyStart = new Date(Date.UTC(currentUtcYear, currentUtcMonth, currentUtcDate, normalizedResetHourUtc, 0, 0, 0));
    // if (now < dailyStart) {
    //     dailyStart.setUTCDate(dailyStart.getUTCDate() - 1);
    // }
    // const dailyEnd = new Date(dailyStart);
    // dailyEnd.setUTCDate(dailyEnd.getUTCDate() + 1);

    // const weeklyStart = new Date(dailyStart);
    // const dayOfWeek = weeklyStart.getUTCDay();
    // const mondayOffset = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    // weeklyStart.setUTCDate(weeklyStart.getUTCDate() - mondayOffset);
    // const weeklyEnd = new Date(weeklyStart);
    // weeklyEnd.setUTCDate(weeklyEnd.getUTCDate() + 7);

    // const monthlyStart = new Date(Date.UTC(dailyStart.getUTCFullYear(), dailyStart.getUTCMonth(), 1, normalizedResetHourUtc, 0, 0, 0));
    // const monthlyEnd = new Date(Date.UTC(dailyStart.getUTCFullYear(), dailyStart.getUTCMonth() + 1, 1, normalizedResetHourUtc, 0, 0, 0));

    // const yearlyStart = new Date(Date.UTC(dailyStart.getUTCFullYear(), 0, 1, normalizedResetHourUtc, 0, 0, 0));
    // const yearlyEnd = new Date(Date.UTC(dailyStart.getUTCFullYear() + 1, 0, 1, normalizedResetHourUtc, 0, 0, 0));

    // const weekOneAnchor = new Date(Date.UTC(weeklyStart.getUTCFullYear(), 0, 4));
    // const weekOneDay = weekOneAnchor.getUTCDay() || 7;
    // weekOneAnchor.setUTCDate(weekOneAnchor.getUTCDate() - (weekOneDay - 1));
    // const isoWeek = Math.floor((weeklyStart.getTime() - weekOneAnchor.getTime()) / (7 * 24 * 60 * 60 * 1000)) + 1;

    // await db.insert(questCadenceWindows).values([
    //     {
    //         cadenceType: "daily",
    //         periodKey: dailyStart.toISOString().slice(0, 10),
    //         windowStartAt: dailyStart,
    //         windowEndAt: dailyEnd,
    //     },
    //     {
    //         cadenceType: "weekly",
    //         periodKey: `${weeklyStart.getUTCFullYear()}-W${String(isoWeek).padStart(2, "0")}`,
    //         windowStartAt: weeklyStart,
    //         windowEndAt: weeklyEnd,
    //     },
    //     {
    //         cadenceType: "monthly",
    //         periodKey: `${monthlyStart.getUTCFullYear()}-${String(monthlyStart.getUTCMonth() + 1).padStart(2, "0")}`,
    //         windowStartAt: monthlyStart,
    //         windowEndAt: monthlyEnd,
    //     },
    //     {
    //         cadenceType: "yearly",
    //         periodKey: `${yearlyStart.getUTCFullYear()}`,
    //         windowStartAt: yearlyStart,
    //         windowEndAt: yearlyEnd,
    //     },
    // ]).onConflictDoNothing();

    // await db.insert(questGradeRanks).values([
    //     { grade: "SS", rankValue: 7 },
    //     { grade: "S", rankValue: 6 },
    //     { grade: "A", rankValue: 5 },
    //     { grade: "B", rankValue: 4 },
    //     { grade: "C", rankValue: 3 },
    //     { grade: "D", rankValue: 2 },
    //     { grade: "F", rankValue: 1 },
    // ]).onConflictDoNothing();

    // await db.insert(questDefinitions).values([
    //     {
    //         code: "daily_sortie_clear_1",
    //         name: "Daily Sortie Drill",
    //         description: "Clear one stage today",
    //         cadenceType: "daily",
    //         isActive: true,
    //     },
    //     {
    //         code: "weekly_boss_clear_3",
    //         name: "Weekly Boss Pressure",
    //         description: "Clear three boss encounters this week",
    //         cadenceType: "weekly",
    //         isActive: true,
    //     },
    //     {
    //         code: "monthly_clear_a_plus",
    //         name: "Monthly Elite Sweep",
    //         description: "Clear a stage with A rank or better",
    //         cadenceType: "monthly",
    //         isActive: true,
    //     },
    //     {
    //         code: "yearly_stage_enter_11",
    //         name: "Yearly Patrol Entry",
    //         description: "Enter stage 1-1",
    //         cadenceType: "yearly",
    //         isActive: true,
    //     },
    //     {
    //         code: "one_time_first_clear",
    //         name: "First Victory",
    //         description: "Clear your first stage",
    //         cadenceType: "one_time",
    //         isActive: true,
    //     },
    //     {
    //         code: "chain_starter_1",
    //         name: "Starter Chain I",
    //         description: "Defeat 2 enemies",
    //         cadenceType: "one_time",
    //         isActive: true,
    //         chainId: "starter_chain",
    //         chainStep: 1,
    //         requiresClaimToUnlockNext: true,
    //     },
    //     {
    //         code: "chain_starter_2",
    //         name: "Starter Chain II",
    //         description: "Enter stage 1-1",
    //         cadenceType: "one_time",
    //         isActive: true,
    //         chainId: "starter_chain",
    //         chainStep: 2,
    //         requiresClaimToUnlockNext: true,
    //     },
    //     {
    //         code: "chain_starter_3",
    //         name: "Starter Chain III",
    //         description: "Clear stage 1-1",
    //         cadenceType: "one_time",
    //         isActive: true,
    //         chainId: "starter_chain",
    //         chainStep: 3,
    //         requiresClaimToUnlockNext: true,
    //     },
    // ]).onConflictDoNothing({ target: questDefinitions.code });

    // const questCodes = [
    //     "daily_sortie_clear_1",
    //     "weekly_boss_clear_3",
    //     "monthly_clear_a_plus",
    //     "yearly_stage_enter_11",
    //     "one_time_first_clear",
    //     "chain_starter_1",
    //     "chain_starter_2",
    //     "chain_starter_3",
    // ] as const;

    // const questByCode = new Map<string, number>();
    // for (const code of questCodes) {
    //     const quest = await db.query.questDefinitions.findFirst({ where: eq(questDefinitions.code, code) });
    //     if (!quest) {
    //         throw new Error(`Seed quest definition missing: ${code}`);
    //     }
    //     questByCode.set(code, quest.id);
    // }


    // if (!stage11) {
    //     throw new Error("Seed world stage missing: Nansei Patrol Area 1-1");
    // }
    // await db.insert(questObjectives).values([
    //     {
    //         questDefinitionId: questByCode.get("daily_sortie_clear_1")!,
    //         objectiveOrder: 1,
    //         objectiveType: "stage_clear",
    //         targetCount: 1,
    //         targetMapId: world.id,
    //         targetStageId: stage11.id,
    //     },
    //     {
    //         questDefinitionId: questByCode.get("weekly_boss_clear_3")!,
    //         objectiveOrder: 1,
    //         objectiveType: "kill_count",
    //         targetCount: 3,
    //         targetEnemyKey: "boss",
    //     },
    //     {
    //         questDefinitionId: questByCode.get("monthly_clear_a_plus")!,
    //         objectiveOrder: 1,
    //         objectiveType: "stage_clear_min_grade",
    //         targetCount: 1,
    //         targetMapId: world.id,
    //         targetStageId: stage11.id,
    //         targetMinClearGrade: "A",
    //     },
    //     {
    //         questDefinitionId: questByCode.get("yearly_stage_enter_11")!,
    //         objectiveOrder: 1,
    //         objectiveType: "stage_enter",
    //         targetCount: 1,
    //         targetMapId: world.id,
    //         targetStageId: stage11.id,
    //     },
    //     {
    //         questDefinitionId: questByCode.get("one_time_first_clear")!,
    //         objectiveOrder: 1,
    //         objectiveType: "stage_clear",
    //         targetCount: 1,
    //         targetMapId: world.id,
    //         targetStageId: stage11.id,
    //     },
    //     {
    //         questDefinitionId: questByCode.get("chain_starter_1")!,
    //         objectiveOrder: 1,
    //         objectiveType: "kill_count",
    //         targetCount: 2,
    //         targetEnemyKey: "normal",
    //     },
    //     {
    //         questDefinitionId: questByCode.get("chain_starter_2")!,
    //         objectiveOrder: 1,
    //         objectiveType: "stage_enter",
    //         targetCount: 1,
    //         targetMapId: world.id,
    //         targetStageId: stage11.id,
    //     },
    //     {
    //         questDefinitionId: questByCode.get("chain_starter_3")!,
    //         objectiveOrder: 1,
    //         objectiveType: "stage_clear",
    //         targetCount: 1,
    //         targetMapId: world.id,
    //         targetStageId: stage11.id,
    //     },
    // ]).onConflictDoNothing();

    // await db.insert(questRewards).values([
    //     {
    //         questDefinitionId: questByCode.get("daily_sortie_clear_1")!,
    //         rewardType: "resource",
    //         resourceType: "fuel",
    //         amount: 100,
    //     },
    //     {
    //         questDefinitionId: questByCode.get("weekly_boss_clear_3")!,
    //         rewardType: "resource",
    //         resourceType: "ammo",
    //         amount: 150,
    //     },
    //     {
    //         questDefinitionId: questByCode.get("monthly_clear_a_plus")!,
    //         rewardType: "equipment",
    //         equipmentTemplateId: twinGun.id,
    //         amount: 1,
    //     },
    //     {
    //         questDefinitionId: questByCode.get("yearly_stage_enter_11")!,
    //         rewardType: "resource",
    //         resourceType: "premium_material",
    //         amount: 5,
    //     },
    //     {
    //         questDefinitionId: questByCode.get("one_time_first_clear")!,
    //         rewardType: "ship",
    //         shipTemplateId: fubukiTemplate.id,
    //         amount: 1,
    //     },
    //     {
    //         questDefinitionId: questByCode.get("chain_starter_1")!,
    //         rewardType: "resource",
    //         resourceType: "steel",
    //         amount: 80,
    //     },
    //     {
    //         questDefinitionId: questByCode.get("chain_starter_2")!,
    //         rewardType: "resource",
    //         resourceType: "bauxite",
    //         amount: 80,
    //     },
    //     {
    //         questDefinitionId: questByCode.get("chain_starter_3")!,
    //         rewardType: "equipment",
    //         equipmentTemplateId: twinGun.id,
    //         amount: 1,
    //     },
    // ]).onConflictDoNothing();

    // 12) Seed preset tables.
    // await db.insert(fleetPresets).values({
    //     userId: seededUser.id,
    //     name: "Starter Preset",
    //     sortOrder: 0,
    // }).onConflictDoNothing();

    // const seededFleetPreset = await db.query.fleetPresets.findFirst({
    //     where: eq(fleetPresets.userId, seededUser.id),
    // });

    // if (!seededFleetPreset) {
    //     throw new Error("Seed fleet preset missing after insert");
    // }

    // await db.insert(fleetPresetMembers).values([
    //     { fleetPresetId: seededFleetPreset.id, slotIndex: 0, shipTemplateId: fubukiTemplate.id },
    //     { fleetPresetId: seededFleetPreset.id, slotIndex: 1, shipTemplateId: akagiTemplate.id },
    // ]).onConflictDoNothing();

    // await db.insert(shipEquipmentPresets).values({
    //     userId: seededUser.id,
    //     name: "Starter DD Gun Preset",
    //     shipTemplateId: fubukiTemplate.id,
    //     sortOrder: 0,
    // }).onConflictDoNothing();

    // const seededShipEquipPreset = await db.query.shipEquipmentPresets.findFirst({
    //     where: eq(shipEquipmentPresets.userId, seededUser.id),
    // });

    // if (!seededShipEquipPreset) {
    //     throw new Error("Seed ship equipment preset missing after insert");
    // }

    // await db.insert(shipEquipmentPresetItems).values([
    //     { shipEquipmentPresetId: seededShipEquipPreset.id, slotIndex: 0, equipmentTemplateId: twinGun.id },
    // ]).onConflictDoNothing();

    // 13) Seed repair runtime table.
    // const existingRepairRun = await db.query.playerRepairRuns.findFirst({
    //     where: eq(playerRepairRuns.userId, seededUser.id),
    // });

    // if (!existingRepairRun) {
    //     const nowTs = new Date();
    //     const startedAt = new Date(nowTs.getTime() - 120 * 60 * 1000);
    //     const endsAt = new Date(startedAt.getTime() + 30 * 60 * 1000);
    //     const completedAt = new Date(endsAt.getTime() + 60 * 1000);
    //     const claimedAt = new Date(completedAt.getTime() + 60 * 1000);

    //     await db.insert(playerRepairRuns).values({
    //         userId: seededUser.id,
    //         rosterEntryId: seededRoster.id,
    //         status: "claimed",
    //         hpLostSnapshot: 5,
    //         shipWeightSnapshot: fubukiTemplate.weight,
    //         shipLevelSnapshot: seededRoster.level,
    //         durationMinutesSnapshot: 30,
    //         startedAt,
    //         endsAt,
    //         completedAt,
    //         claimedAt,
    //         claimIdempotencyKey: `seed_repair_claim_${seededUser.id}`,
    //     });
    // }

    // 14) Seed player quest runtime tables.
    // const dailyWindow = await db.query.questCadenceWindows.findFirst({
    //     where: eq(questCadenceWindows.cadenceType, "daily"),
    // });
    // const dailyQuestDef = await db.query.questDefinitions.findFirst({
    //     where: eq(questDefinitions.code, "daily_sortie_clear_1"),
    // });

    // if (!dailyWindow || !dailyQuestDef) {
    //     throw new Error("Seed daily quest runtime prerequisites missing");
    // }

    // await db.insert(playerQuests).values({
    //     userId: seededUser.id,
    //     questDefinitionId: dailyQuestDef.id,
    //     cadenceWindowId: dailyWindow.id,
    //     status: "available",
    // }).onConflictDoNothing();

    // const seededPlayerQuest = await db.query.playerQuests.findFirst({
    //     where: and(
    //         eq(playerQuests.userId, seededUser.id),
    //         eq(playerQuests.questDefinitionId, dailyQuestDef.id),
    //         eq(playerQuests.cadenceWindowId, dailyWindow.id)
    //     ),
    // });

    // const dailyQuestObjective = await db.query.questObjectives.findFirst({
    //     where: eq(questObjectives.questDefinitionId, dailyQuestDef.id),
    // });

    // if (!seededPlayerQuest || !dailyQuestObjective) {
    //     throw new Error("Seed player quest runtime rows missing after insert");
    // }

    // await db.insert(playerQuestObjectiveProgress).values({
    //     playerQuestId: seededPlayerQuest.id,
    //     questObjectiveId: dailyQuestObjective.id,
    //     progressCount: 0,
    //     isComplete: false,
    // }).onConflictDoNothing();

    // 15) Seed sortie runtime tables with one finalized sample.
    // const sortiePhaseToken = `seed_sortie_${seededUser.id}`;
    // let seededSortie = await db.query.playerSorties.findFirst({
    //     where: eq(playerSorties.phaseToken, sortiePhaseToken),
    // });

    // if (!seededSortie) {
    //     const startedAt = new Date(Date.now() - 30 * 60 * 1000);
    //     const endedAt = new Date(startedAt.getTime() + 20 * 60 * 1000);
    //     const finalizedAt = new Date(endedAt.getTime() + 60 * 1000);

    //     await db.insert(playerSorties).values({
    //         userId: seededUser.id,
    //         fleetId: seededFleet.id,
    //         worldStageId: stage11.id,
    //         currentNodeId: nodeC.id,
    //         state: "finalized",
    //         phaseToken: sortiePhaseToken,
    //         phaseIndex: 1,
    //         pendingManualChoice: false,
    //         disconnectFinalizationPending: false,
    //         startedAt,
    //         lastTransitionAt: endedAt,
    //         endedAt,
    //         finalizedAt,
    //         finalizationReason: "explicit",
    //     });

    //     seededSortie = await db.query.playerSorties.findFirst({
    //         where: eq(playerSorties.phaseToken, sortiePhaseToken),
    //     });
    // }

    // if (!seededSortie) {
    //     throw new Error("Seed sortie missing after insert");
    // }

    // await db.insert(playerSortieNodeVisits).values({
    //     playerSortieId: seededSortie.id,
    //     nodeId: nodeA.id,
    //     visitOrder: 1,
    //     routeMode: "manual",
    //     selectedRouteId: routeFromA.id,
    //     outcomeType: "navigation",
    //     outcomePayload: { selectedRouteId: routeFromA.id },
    // }).onConflictDoNothing();

    // const seededNodeVisit = await db.query.playerSortieNodeVisits.findFirst({
    //     where: and(
    //         eq(playerSortieNodeVisits.playerSortieId, seededSortie.id),
    //         eq(playerSortieNodeVisits.visitOrder, 1)
    //     ),
    // });

    // if (!seededNodeVisit) {
    //     throw new Error("Seed sortie node visit missing after insert");
    // }

    // await db.insert(playerSortieManualChoices).values({
    //     playerSortieId: seededSortie.id,
    //     nodeVisitId: seededNodeVisit.id,
    //     nodeId: nodeA.id,
    //     choiceToken: `seed_choice_${seededSortie.id}`,
    //     allowedEdgeIds: [routeFromA.id],
    //     selectedRouteId: routeFromA.id,
    //     status: "resolved",
    //     resolvedAt: new Date(),
    // }).onConflictDoNothing();

    // const existingBattleSnapshot = await db.query.playerSortieBattleSnapshots.findFirst({
    //     where: eq(playerSortieBattleSnapshots.playerSortieId, seededSortie.id),
    // });

    // if (!existingBattleSnapshot) {
    //     await db.insert(playerSortieBattleSnapshots).values({
    //         playerSortieId: seededSortie.id,
    //         nodeVisitId: seededNodeVisit.id,
    //         nodeId: nodeC.id,
    //         formation: "line_ahead",
    //         battleResult: "victory",
    //         expDelta: 20,
    //         resourceDelta: { fuel: -3, ammo: -2 },
    //         rewardPayload: { steel: 10 },
    //     });
    // }

    // await db.insert(playerSortiePhaseTransitions).values({
    //     playerSortieId: seededSortie.id,
    //     phaseIndex: 1,
    //     fromState: "started",
    //     toState: "finalized",
    //     phaseToken: `seed_phase_transition_${seededSortie.id}`,
    //     requiredAction: "ack_result",
    //     payload: { reason: "seed_finalization" },
    // }).onConflictDoNothing();

    // 16) Seed audit table.
    // const existingAuditEvent = await db.query.auditEvents.findFirst({
    //     where: and(
    //         eq(auditEvents.userId, seededUser.id),
    //         eq(auditEvents.action, "seed_setup")
    //     ),
    // });

    // if (!existingAuditEvent) {
    //     await db.insert(auditEvents).values({
    //         userId: seededUser.id,
    //         action: "seed_setup",
    //         source: "seed",
    //         entityType: "user",
    //         entityId: String(seededUser.id),
    //         idempotencyKey: `seed_audit_${seededUser.id}`,
    //         metadata: { initialized: true },
    //     });
    // }
}