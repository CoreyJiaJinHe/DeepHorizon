import type { PlayerRosterEntry } from "@deephorizon/shared";
import { useMemo } from "react";

export function useNormalizedFleetSlots(
    activeFleet: { slots?: any[] } | null | undefined,
    rosterMap: Map<number, PlayerRosterEntry>,
    slotCount: number = 6
): (PlayerRosterEntry | null)[] {
    return useMemo(() => {
        //Safely retrieve raw slot identifiers/entries from activeFleet
        const rawSlots = activeFleet?.slots || [];
        
        // Normalize slots to length, resolving each slot's ID against the authoritative playerRoster
        return Array.from(
            { length: slotCount },
            (_, i) => {
                const slotEntry = rawSlots[i];
                if (!slotEntry) return null;

                // Extract the ship ID whether the slot holds a full object or just an object reference containing an ID
                const shipId = typeof slotEntry === 'object' && slotEntry !== null && 'playerShipId' in slotEntry
                    ? (slotEntry as any).playerShipId
                    : (typeof slotEntry === 'number' ? slotEntry : null);

                if (shipId === null) return null;

                // Return the live ship from the roster map, falling back to the slotEntry itself if not found in roster
                return rosterMap.get(shipId) || (slotEntry as PlayerRosterEntry);
            }
        );
    }, [activeFleet, rosterMap, slotCount]);
}