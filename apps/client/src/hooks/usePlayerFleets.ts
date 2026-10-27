import type { FleetConfig, PlayerRoster } from '@deephorizon/shared';
import { useQuery } from '@tanstack/react-query';

export interface UsePlayerFleetsOptions {
    apiUrl: string;
    enabled?: boolean;
}

export function usePlayerFleets({ apiUrl, enabled = true }: UsePlayerFleetsOptions) {
    return useQuery({
        queryKey: ['playerFleetsData', apiUrl],
        enabled: Boolean(apiUrl) && enabled,
        queryFn: async () => {
            const response = await fetch(`${apiUrl}/api/player/get-player-allowed-fleets`, {
                method: 'GET',
                credentials: 'include',
            });

            if (!response.ok) {
                throw new Error(`Failed to fetch ships: ${response.statusText}`);
            }

            const data = await response.json();
            if (data?.success) {
                const safeFleets: FleetConfig[] = Array.isArray(data.data?.fleets)
                    ? data.data.fleets
                    : Array.isArray(data.fleets)
                        ? data.fleets
                        : [];

                const safeRoster: PlayerRoster = Array.isArray(data.data?.roster)
                    ? data.data.roster
                    : Array.isArray(data.roster)
                        ? data.roster
                        : [];

                return { fleets: safeFleets, roster: safeRoster };
            } else {
                throw new Error(data?.message || 'Invalid API response format');
            }
        },
    });
}