
import {
    worldTemplates,
    worldStages,
    playerWorldProgression,
    operationClearLogs
} from '../db/schema';
import { eq, max, and, asc, sql, inArray, notInArray, isNull } from 'drizzle-orm';
import { db } from '../db/client'; 
import {DisplayStatKey, PlayerProgressDto, sanitizeRecommendedFleetStats, StatsMap, WorldDto, WorldStageType} from '@deephorizon/shared'

// export interface PlayerProgressDto {
//     clearCount: number;
//     isCleared: boolean;
//     currentPhase: number;
//     phaseClearCount: number;
// }

// export interface WorldStageDto {
//     id: number;
//     stageType: WorldStageType;
//     name: string;
//     description: string | null;
//     clearsRequired: number;
//     hasBossHealthBar: boolean;
//     nodeCount: number;
//     playerProgress: PlayerProgressDto | null;
//     recommendedFleetStats?: StatsMap;
// }

// export interface WorldDto {
//     id: number;
//     name: string;
//     description: string | null;
//     stages: WorldStageDto[];
// }

// const sanitizeRecommendedFleetStats = (
//     raw: unknown
// ): StatsMap => {
//     const cleaned: StatsMap = {};
//     if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
//         return cleaned;
//     }

//     for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
//         if (typeof val === "number" && Number.isFinite(val) && val >= 0) {
//             cleaned[key as DisplayStatKey] = val;
//         }
//     }

//     return cleaned;
// };

export class WorldService {
    /**
     * Helper to get the current calendar period in YYYY-MM format.
     */
    private getCurrentYearMonth(): string {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        return `${year}-${month}`;
    }
    /**
     * Checks if special stages marked as cleared in progression have been reset for the current month.
     * If no entry exists in operation_clear_logs for the current month, resets the progression state.
     */
    public async checkAndResetMonthlySpecialStages(userId: number, tx: any = db): Promise<void> {
        const currentYearMonth = this.getCurrentYearMonth();

        // Find all player progression records for special stages that are marked as cleared
        const specialProgressions = await tx
            .select({
                worldTemplateId: playerWorldProgression.worldTemplateId,
                worldStageId: playerWorldProgression.worldStageId,
            })
            .from(playerWorldProgression)
            .innerJoin(
                worldStages,
                and(
                    eq(playerWorldProgression.worldTemplateId, worldStages.worldTemplateId),
                    eq(playerWorldProgression.worldStageId, worldStages.id)
                )
            )
            .where(
                and(
                    eq(playerWorldProgression.userId, userId),
                    eq(worldStages.stageType, 'monthly'),
                    eq(playerWorldProgression.isCleared, true)
                )
            );

        if (specialProgressions.length === 0) {
            return;
        }

        for (const prog of specialProgressions) {
            // Check if an operation clear log exists for the current calendar month
            const existingLog = await tx.query.operationClearLogs.findFirst({
                where: and(
                    eq(operationClearLogs.userId, userId),
                    eq(operationClearLogs.worldTemplateId, prog.worldTemplateId),
                    eq(operationClearLogs.worldStageId, prog.worldStageId),
                    eq(operationClearLogs.yearMonth, currentYearMonth)
                ),
            });

            // If no log exists for this month, reset the progression record for the new cycle
            if (!existingLog) {
                await tx
                    .update(playerWorldProgression)
                    .set({
                        clearCount: 0,
                        isCleared: false,
                        currentPhase: 1,
                        phaseClearCount: 0,
                        updatedAt: new Date(),
                    })
                    .where(
                        and(
                            eq(playerWorldProgression.userId, userId),
                            eq(playerWorldProgression.worldTemplateId, prog.worldTemplateId),
                            eq(playerWorldProgression.worldStageId, prog.worldStageId)
                        )
                    );
            }
        }
    }
    
    /**
     * Retrieves all worlds, groups their stages, runs monthly special stage resets,
     * and attaches the player's lazy-loaded progression state.
     */
    public async getWorlds(userId: number): Promise<WorldDto[]> {
        await db.transaction(async (tx) => {
            // 1. Run monthly special stage reset check
            await this.checkAndResetMonthlySpecialStages(userId, tx);

            // 2. Fetch existing player progression records
            const progressions = await tx.query.playerWorldProgression.findMany({
                where: eq(playerWorldProgression.userId, userId),
            });

            // 3. First-touch lazy initialization: If brand new, bootstrap World 1, Stage 1
            if (progressions.length === 0) {
                await tx
                    .insert(playerWorldProgression)
                    .values({
                        userId,
                        worldTemplateId: 1,
                        worldStageId: 1,
                        clearCount: 0,
                        isCleared: false,
                        currentPhase: 1,
                        phaseClearCount: 0,
                    })
                    .onConflictDoNothing();
            }
        });
        // Fetch all world templates and their ordered stages
        const worlds = await db.query.worldTemplates.findMany({
            with: {
                stages: {
                    orderBy: (stages, { asc }) => [asc(stages.id)],
                },
            },
            orderBy: (templates, { asc }) => [asc(templates.id)],
        });

        // Re-fetch updated progressions after potential bootstrap
        const progressions = await db.query.playerWorldProgression.findMany({
            where: eq(playerWorldProgression.userId, userId),
        });
        
        // Create a fast lookup map using composite keys: `${worldTemplateId}-${worldStageId}`
        const progressionMap = new Map();
        for (const prog of progressions) {
            progressionMap.set(`${prog.worldTemplateId}-${prog.worldStageId}`, prog);
        }

        // Map raw records into clean, minimal WorldDto structures
        const result: WorldDto[] = worlds.map((world) => ({
            id: Number(world.id), // Ensure explicit number conversion
            name: world.name,
            description: world.description,
            stages: world.stages.map((stage) => {
                // console.log("Stage", stage.worldTemplateId, stage.id)
                const key = `${stage.worldTemplateId}-${stage.id}`;
                const prog = progressionMap.get(key) || null;

                const playerProgress: PlayerProgressDto | null = prog ? {
                    clearCount: prog.clearCount,
                    isCleared: prog.isCleared,
                    currentPhase: prog.currentPhase,
                    phaseClearCount: prog.phaseClearCount,
                } : null;

                return {
                    id: Number(stage.id),
                    stageType: stage.stageType,
                    name: stage.name,
                    description: stage.description,
                    recommendedFleetStats: sanitizeRecommendedFleetStats(
                        stage.recommendedFleetStats
                    ),
                    clearsRequired: Number(stage.clearsRequired),
                    hasBossHealthBar: Boolean(stage.hasBossHealthBar),
                    nodeCount: Number(stage.nodeCount),
                    playerProgress: playerProgress ? {
                        clearCount: Number(prog.clearCount),
                        isCleared: Boolean(prog.isCleared),
                        currentPhase: Number(prog.currentPhase),
                        phaseClearCount: Number(prog.phaseClearCount),
                    } : null,
                };
            }),
        }));

        return result;
    }

    /**
     * Unlocks the next stage or transitions to the next world when a stage is cleared.
     * If stage 4 of World X is cleared, unlocks World X + 1, Stage 1.
     */
    public async handleStageUnlockOnClear(
        userId: number,
        worldTemplateId: number,
        worldStageId: number,
        tx: any = db
    ): Promise<void> {
        let nextWorldTemplateId = worldTemplateId;
        let nextWorldStageId = worldStageId + 1;

        // If stage 4 is cleared, transition to the next world's first stage
        if (worldStageId === 4) {
            nextWorldTemplateId = worldTemplateId + 1;
            nextWorldStageId = 1;
        }

        // Verify the target next stage actually exists in the database before inserting
        const targetStageExists = await tx.query.worldStages.findFirst({
            where: and(
                eq(worldStages.worldTemplateId, nextWorldTemplateId),
                eq(worldStages.id, nextWorldStageId)
            ),
        });

        if (targetStageExists) {
            await tx
                .insert(playerWorldProgression)
                .values({
                    userId,
                    worldTemplateId: nextWorldTemplateId,
                    worldStageId: nextWorldStageId,
                    clearCount: 0,
                    isCleared: false,
                    currentPhase: 1,
                    phaseClearCount: 0,
                })
                .onConflictDoNothing();
        }
    }
}
