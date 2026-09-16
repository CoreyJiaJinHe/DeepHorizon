import { type MasterResourceTypes } from '@deephorizon/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { createContext, useContext, useState, useCallback } from 'react';
interface InventoryDataContextType {
    inventory: Record<string, number>;
    isInventoryLoading: boolean;
    fetchInventory: () => void;
    hasItem: (itemKey: string, minAmount?: number) => boolean;


    resources: Record<MasterResourceTypes, number>;
    isResourcesLoading: boolean;
    fetchResources: () => void;
    // Dedicated sync handler for fast background updates
    syncResources: () => void;

    isRareEarthsUnlocked: boolean;
    checkRareEarthsProgression: () => void;
    isRareEarthsLoading: boolean
}

// Helper to generate initial 0 state
const DEFAULT_RESOURCES: Record<MasterResourceTypes, number> = {
    fuel: 0,
    ammo: 0,
    steel: 0,
    bauxite: 0,
    rare_earths: 0,
    instant_repair: 0,
    instant_construction: 0,
    development_material: 0,
    improvement_material: 0,
};
const InventoryDataContext = createContext<InventoryDataContextType | undefined>(undefined);

export const InventoryDataProvider: React.FC<{ children: React.ReactNode; apiUrl: string }> = ({ children, apiUrl }) => {
    const queryClient = useQueryClient();

    // 1. Inventory Query
    const {
        data: inventory = {},
        isLoading: isInventoryLoading,
        refetch: fetchInventory
    } = useQuery({
        queryKey: ['inventory', apiUrl],
        queryFn: async () => {
            const res = await fetch(`${apiUrl}/api/player/get-inventory`, { method: 'POST', credentials: 'include' });
            const json = await res.json();
            if (!res.ok || !json.success) throw new Error("Inventory fetch failed");
            return json.data || {};
        },
        enabled: Boolean(apiUrl),
    });

    // 2. Resources Query
    const {
        data: resources = DEFAULT_RESOURCES,
        isLoading: isResourcesLoading,
        refetch: fetchResources
    } = useQuery({
        queryKey: ['resources', apiUrl],
        queryFn: async () => {
            const res = await fetch(`${apiUrl}/api/player/get-resources`, { method: 'POST', credentials: 'include' });
            const json = await res.json();
            if (!res.ok || !json.success) throw new Error("Resources fetch failed");
            return json.data || DEFAULT_RESOURCES;
        },
        enabled: Boolean(apiUrl),
    });

    // 3. Passive Sync Mutation
    const { mutate: syncResources } = useMutation({
        mutationFn: async () => {
            const res = await fetch(`${apiUrl}/api/player/sync-resources`, { method: 'POST', credentials: 'include' });
            const json = await res.json();
            if (!res.ok || !json.success) throw new Error("Sync failed");
            return json.data;
        },
        onSuccess: (newData) => {
            if (newData) {
                queryClient.setQueryData(['resources', apiUrl], (prev: Record<MasterResourceTypes, number> | undefined) => ({
                    ...(prev || DEFAULT_RESOURCES),
                    ...newData,
                }));
            }
        },
    });

    // 4. Rare Earths Query
    const {
        data: isRareEarthsUnlocked = false,
        isLoading: isRareEarthsLoading,
        refetch: checkRareEarthsProgression
    } = useQuery({
        queryKey: ['rareEarthsProgression', apiUrl],
        queryFn: async () => {
            const res = await fetch(`${apiUrl}/api/player/check-rare-earth-progression`, { method: 'POST', credentials: 'include' });
            const json = await res.json();
            if (!res.ok || !json.success) throw new Error("Rare earths check failed");
            return Boolean(json.rareEarthsFlag);
        },
        enabled: Boolean(apiUrl),
    });

    // Instant utility checker for other game systems/overlays
    const hasItem = useCallback((itemKey: string, minAmount: number = 1): boolean => {
        return (inventory[itemKey] ?? 0) >= minAmount;
    }, [inventory]);

    return (
        <InventoryDataContext.Provider value={{
            inventory, isInventoryLoading, fetchInventory, hasItem, resources, isResourcesLoading, fetchResources,
            syncResources, isRareEarthsUnlocked, checkRareEarthsProgression, isRareEarthsLoading
        }}>
            {children}
        </InventoryDataContext.Provider>
    );
};

//To update on use, simply do a fetch immediately after the operation.

// Global context hook consumer
export const useGameInventoryData = () => {
    const context = useContext(InventoryDataContext);
    if (!context) {
        throw new Error("useGameInventoryData must be safely executed within a InventoryDataProvider block.");
    }
    return context;
};