export const EXERCISE_SETTING_KEYS = [
    "human_challenging",    //Within 10-20 levels of player account
    "human_random",         //Any available player-fleet
    "balanced",             //Balanced 10-20 levels within player account, with 2-3 human-ai fleets
    "AI_only_balanced",     //Randomly generated AI fleets only within 10-20 levels.
    "AI_only_random"        //Randomly generated AI fleets with levels random.
] as const

export type ExerciseSettingTypes = typeof EXERCISE_SETTING_KEYS[number];

export const EXERCISE_SETTING_LABELS: Record<ExerciseSettingTypes, string> = {
    human_challenging: "Human Challenging",
    human_random: "Human Random",
    balanced: "Balanced",
    AI_only_balanced: "AI Only Balanced",
    AI_only_random: "AI Only Random",
};



export interface ExerciseUnit {
    unitName: string;
    unitTemplateCode: string;
    unitLevel: number;

    unitStatLevel?: number; // out of 5. Displays should be in stars.
    unitLimitBreakCount?: number;
    equipmentCodes?: string[];
}

export interface ExerciseBoardDisplaySlot {
    slotIndex: number;
    isDefeated: boolean;
    opponentName: string;
    opponentLevel: number;
    resultRank: string | null;
    isNpc: boolean;
    units: ExerciseUnit[];
}
export interface ExerciseBoardResponse {
    nextResetAt: string; // ISO 8601 UTC timestamp
    slots: ExerciseBoardDisplaySlot[];
}