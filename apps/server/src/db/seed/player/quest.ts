import { ensureUser, syncColumnsOnConflict, getShipRoster, getShipTemplateByID, seedUsers } from "../utils";
import {
    questCadenceWindows,
    questDefinitions,
    playerQuests,
    questObjectives,
    playerQuestObjectiveProgress
} from "../../schema";
import { db } from "../../client"
import { eq, and } from "drizzle-orm"


export async function seedPlayerQuest() {
    const seededUser = await seedUsers()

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
}