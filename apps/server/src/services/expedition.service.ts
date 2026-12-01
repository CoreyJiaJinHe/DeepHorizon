
import { GLOBAL_BASE_CAP, PLAYER_LEVEL_MULTIPLIER } from "../db/gameConfig";
import { FACILITY_CONFIG } from "../db/facilityConfig";
import {
    expeditionRewardModifiers,
    playerExpeditionProgression,
    playerExpeditionRuns,
} from "../db/schema"
import { PlayerProgressionService } from "../utils/player-progression.utils";
import { eq, and } from "drizzle-orm";
import { db } from "../db/client";
import { PlayerRosterService } from "./player-roster.service";


function calculateEquipmentBonus(
    totalItemsInFleet: number, 
    modifier: typeof expeditionRewardModifiers.$inferSelect
): number {
    // 1. Check if the fleet even hits the baseline threshold
    if (totalItemsInFleet < modifier.minimumTagCount) {
        return 0;
    }

    // 2. Base math: Scale linearly with the number of items
    // (e.g., 2 drums * 500 bps = 1000 bps)
    let calculatedBonus = totalItemsInFleet * modifier.bonusPercentBps;

    // 3. Apply the max clamp if your schema has one defined for this row
    if (modifier.maxBonusPercentBps !== null) {
        calculatedBonus = Math.min(calculatedBonus, modifier.maxBonusPercentBps);
    }

    return calculatedBonus;
}

export type ExpeditionStatus =
    | 'locked'
    | 'unlockable'
    | 'available'
    | 'in_progress'
    | 'completed_this_month';

export interface PlayerExpeditionSummary {
    id: number;
    worldId: number | null;
    code: string;
    name: string;
    description: string;
    durationMinutes: number;
    minFleetSize: number;
    maxFleetSize: number;
    isSpecial: boolean;
    baseShipExp: number;
    cost: {
        fuel: number;
        ammo: number;
    };
    status: ExpeditionStatus;
    activeRun: {
        id: number;
        fleetId: number;
        startedAt: Date;
        endsAt: Date;
    } | null;
    rewards: Array<{
        resourceType: string;
        baseAmount: number;
    }>;
    requirements: {
        shipTypes: Array<{
            shipType: string;
            minimumCount: number;
        }>;
        stats: Array<{
            statKey: string;
            minimumValue: number;
        }>;
        equipment: Array<{
            equipmentTag: string;
            minimumCount: number;
        }>;
        prerequisites: Array<{
            requiredExpeditionTemplateId: number | null;
            requiredExpeditionCode: string | null;
            requiredExpeditionName: string | null;
            requiredWorldTemplateId: number | null;
            requiredClears: number;
        }>;
    };
}

export class ExpeditionService {
    constructor(
        private readonly progressionService: PlayerProgressionService, // Inject progression service
        private readonly fleetService: PlayerRosterService
    ) { }

    public async getExpeditionsForPlayer(userId: number): Promise<PlayerExpeditionSummary[]> {
        const templates = await db.query.expeditionTemplates.findMany({
            columns: {
                id: true,
                worldId: true,
                code: true,
                name: true,
                description: true,
                durationMinutes: true,
                minFleetSize: true,
                maxFleetSize: true,
                fuelCost: true,
                ammoCost: true,
                isSpecial: true,
                baseShipExp: true,
            },
            with: {
                rewards: {
                    columns: {
                        resourceType: true,
                        baseAmount: true,
                    },
                },
                shipTypeRequirements: {
                    columns: {
                        shipType: true,
                        minimumCount: true,
                    },
                },
                statRequirements: {
                    columns: {
                        statKey: true,
                        minimumValue: true,
                    },
                },
                equipmentRequirements: {
                    columns: {
                        equipmentTag: true,
                        minimumCount: true,
                    },
                },
                rewardModifiers: {
                    columns: {
                        triggerEquipmentTag: true,
                        minimumTagCount: true,
                        resourceType: true,
                        bonusPercentBps: true,
                        maxBonusPercentBps: true,
                    },
                },
                prerequisites: {
                    columns: {
                        requiredExpeditionTemplateId: true,
                        requiredWorldTemplateId: true,
                        requiredClears: true,
                    },
                    with: {
                        requiredExpedition: {
                            columns: {
                                code: true,
                                name: true,
                            },
                        },
                    },
                },
            },
            orderBy: (t, { asc }) => [asc(t.worldId), asc(t.id)],
        });

        const progressions = await db.query.playerExpeditionProgression.findMany({
            where: eq(playerExpeditionProgression.userId, userId),
            columns: {
                expeditionTemplateId: true,
                clearCount: true,
                isUnlocked: true,
                lastClearedMonth: true,
            },
        });

        const progressionByTemplateId = new Map(
            progressions.map((p) => [p.expeditionTemplateId, p])
        );

        const activeRuns = await db.query.playerExpeditionRuns.findMany({
            where: and(
                eq(playerExpeditionRuns.userId, userId),
                eq(playerExpeditionRuns.status, 'running')
            ),
            columns: {
                id: true,
                expeditionTemplateId: true,
                fleetId: true,
                startedAt: true,
                endsAt: true,
            },
        });

        const activeRunByTemplateId = new Map(
            activeRuns.map((run) => [run.expeditionTemplateId, run])
        );
        const currentMonth = new Date().toISOString().slice(0, 7); // "YYYY-MM"
        
        return templates.map((template) => {
            const prog = progressionByTemplateId.get(template.id);
            const activeRun = activeRunByTemplateId.get(template.id) ?? null;
            const isUnlocked = prog?.isUnlocked ?? false;

            let status: ExpeditionStatus;
            if (activeRun) {
                status = 'in_progress';
            } else if (template.isSpecial && prog?.lastClearedMonth === currentMonth) {
                status = 'completed_this_month';
            } else if (isUnlocked) {
                status = 'available';
            } else {
                status = 'locked';
            }

            return {
                id: template.id,
                worldId: template.worldId,
                code: template.code,
                name: template.name,
                description: template.description,
                durationMinutes: template.durationMinutes,
                minFleetSize: template.minFleetSize,
                maxFleetSize: template.maxFleetSize,
                isSpecial: template.isSpecial,
                baseShipExp: template.baseShipExp,
                cost: {
                    fuel: template.fuelCost,
                    ammo: template.ammoCost,
                },
                status,
                activeRun: activeRun
                    ? {
                          id: activeRun.id,
                          fleetId: activeRun.fleetId,
                          startedAt: activeRun.startedAt,
                          endsAt: activeRun.endsAt,
                      }
                    : null,
                rewards: template.rewards,
                requirements: {
                    shipTypes: template.shipTypeRequirements,
                    stats: template.statRequirements,
                    equipment: template.equipmentRequirements,
                    prerequisites: template.prerequisites.map((prereq) => ({
                        requiredExpeditionTemplateId: prereq.requiredExpeditionTemplateId,
                        requiredExpeditionCode: prereq.requiredExpedition?.code ?? null,
                        requiredExpeditionName: prereq.requiredExpedition?.name ?? null,
                        requiredWorldTemplateId: prereq.requiredWorldTemplateId,
                        requiredClears: prereq.requiredClears,
                    })),
                },
            };
        });
    }
}