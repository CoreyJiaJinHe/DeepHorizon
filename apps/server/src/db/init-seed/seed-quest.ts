

import { ensureUser, syncColumnsOnConflict, getWorld, getWorldStage, getShipTemplateByCodeName, getEquipmentTemplate} from "./seed-index";
import {
    questCadenceWindows,
    questGradeRanks,
    questDefinitions,
    questObjectives,
    questRewards,
    questRewardTypeEnum
} from "../schema";
import { db } from "../client"
import { eq, and } from "drizzle-orm"

async function getQuestByCode() {
    const questByCode = new Map<string, number>();
    const questCodes = [
        "daily_sortie_clear_1",
        "weekly_boss_clear_3",
        "monthly_clear_a_plus",
        "yearly_stage_enter_11",
        "one_time_first_clear",
        "chain_starter_1",
        "chain_starter_2",
        "chain_starter_3",
    ] as const; for (const code of questCodes) {
        const quest = await db.query.questDefinitions.findFirst({ where: eq(questDefinitions.code, code) });
        if (!quest) {
            throw new Error(`Seed quest definition missing: ${code}`);
        }
        questByCode.set(code, quest.id);
    }
    return questByCode
}

export async function seedQuests() {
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
    await seedQuestObjectives()
}

async function seedQuestObjectives(){
    const questByCode = await getQuestByCode()

    const world = await getWorld("Canada St. Lawrence River")
    const stage11 = await getWorldStage(world.id, 1)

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
}


export async function seedQuestRewards() {
    
    const questByCode= await getQuestByCode()

    const fubukiTemplate = await getShipTemplateByCodeName("japan_fubuki_1927_base")

    const twinGun = await getEquipmentTemplate("wpn_dd_127mm/50_type3_twin")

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
            equipmentTemplateCode: twinGun.code,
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
            shipTemplateCode: fubukiTemplate.code,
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
            equipmentTemplateCode: twinGun.code,
            amount: 1,
        },
    ]).onConflictDoNothing();
}