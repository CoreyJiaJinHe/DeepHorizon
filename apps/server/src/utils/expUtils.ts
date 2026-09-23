import { MAX_SHIP_LEVEL } from "@deephorizon/shared";

/**
 * Calculates EXP required to reach the next level from the current level.
 */
export function getRequiredExpForLevel(level: number): number {
    if (level >= MAX_SHIP_LEVEL) return 0;
    // Current formula: 100 + (level * 20)
    // Tweak this formula or swap to a lookup table whenever balance changes
    return 100 + level * 20;
}