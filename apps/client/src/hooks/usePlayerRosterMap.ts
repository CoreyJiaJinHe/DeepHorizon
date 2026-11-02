import type { PlayerRosterEntry } from '@deephorizon/shared';
import { useMemo } from 'react';

// 1. Standalone roster map hook for general O(1) lookups across the component
export function usePlayerRosterMap(playerRoster: PlayerRosterEntry[]) {
    return useMemo(() => {
        const map = new Map<number, PlayerRosterEntry>();
        playerRoster.forEach((ship) => {
            if (ship?.playerShipId) {
                map.set(ship.playerShipId, ship);
            }
        });
        return map;
    }, [playerRoster]);
}