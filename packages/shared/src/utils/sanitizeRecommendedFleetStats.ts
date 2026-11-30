import { StatsMap, DisplayStatKey } from "../types/shared";

export const sanitizeRecommendedFleetStats = (
    raw: unknown
): StatsMap => {
    const cleaned: StatsMap = {};
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        return cleaned;
    }

    for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
        if (typeof val === "number" && Number.isFinite(val) && val >= 0) {
            cleaned[key as DisplayStatKey] = val;
        }
    }

    return cleaned;
};
