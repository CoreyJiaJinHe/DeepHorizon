export const EXERCISE_SETTING_KEYS = [
    "human_challenging",    //Within 10-20 levels of player account
    "human_random",         //Any available player-fleet
    "balanced",             //Balanced 10-20 levels within player account, with 2-3 human-ai fleets
    "AI_only_balanced",     //Randomly generated AI fleets only within 10-20 levels.
    "AI_only_random"        //Randomly generated AI fleets with levels random.
] as const
