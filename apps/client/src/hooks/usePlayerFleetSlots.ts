import { useQuery } from '@tanstack/react-query';

export interface UsePlayerFleetSlotsOptions {
    apiUrl: string;
    enabled?: boolean;
}

export function usePlayerFleetSlots({ apiUrl, enabled = true }: UsePlayerFleetSlotsOptions) {
    return useQuery({
        queryKey: ['playerFleetSlots', apiUrl],
        enabled: Boolean(apiUrl) && enabled,
        queryFn: async () => {
            const response = await fetch(`${apiUrl}/api/player/get-player-fleet-slots`, {
                method: 'GET',
                credentials: 'include',
            });

            if (!response.ok) {
                throw new Error(`Failed to fetch fleet slot data: ${response.statusText}`);
            }

            const data = await response.json();
            if (data?.success) {
                return data.data as number;
            } else {
                throw new Error(data?.message || 'Invalid API response format');
            }
        },
    });
}