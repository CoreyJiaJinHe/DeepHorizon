import { MAX_SHIP_LEVEL, MAX_PLAYER_LEVEL } from "@deephorizon/shared";

/**
 * Calculates EXP required to reach the next level from the current level.
 */
export function getRequiredExpForShipLevel(level: number): number {
    if (level >= MAX_SHIP_LEVEL) return 0;
    // Current formula: 100 + (level * 20)
    // Tweak this formula or swap to a lookup table whenever balance changes
    return 100 + level * 20;
}

export function getRequiredExpForAccountLevel(level: number): number{
    if (level >= MAX_PLAYER_LEVEL) return 0;

    return 1000 + level * 1000
}