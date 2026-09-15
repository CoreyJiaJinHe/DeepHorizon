import { type MasterResourceTypes } from '@deephorizon/shared';
import React, { createContext, useContext, useState, useCallback } from 'react';
interface InventoryDataContextType {
    inventory: Record<string, number>;
    isInventoryLoading: boolean;
    fetchInventory: (apiUrl: string) => Promise<void>;
    hasItem: (itemKey: string, minAmount?: number) => boolean;

    
    resources: Record<MasterResourceTypes, number>;
    isResourcesLoading: boolean;
    fetchResources: (apiUrl: string) => Promise<void>;
    // Dedicated sync handler for fast background updates
    syncResources: (apiUrl: string) => Promise<void>;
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

export const InventoryDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [inventory, setInventory] = useState<Record<string, number>>({});
    const [isInventoryLoading, setIsInventoryLoading] = useState<boolean>(false);
    const [resources, setResources] = useState<Record<MasterResourceTypes, number>>(DEFAULT_RESOURCES);
    const [isResourcesLoading, setIsResourcesLoading] = useState<boolean>(false);
    //const [secondaryResources,setSecondaryResources] = useState<Partial<Record<SecondaryCoreResources, number>>>();

    // Centralized async register hook
    const fetchInventory = useCallback(async (apiUrl: string) => {
        setIsInventoryLoading(true);
        try {
            const response = await fetch(`${apiUrl}/api/player/get-inventory`, {
                method: 'POST',
                credentials: 'include',
            });
            const json = await response.json();
            if (response.ok && json.success) {
                setInventory(json.data || {});
            }
        } catch (error) {
            console.error("[InventoryData Engine] Inventory synchronization failed:", error);
        } finally {
            setIsInventoryLoading(false);
        }
    }, []);

    const fetchResources = useCallback(async (apiUrl:string)=>{
        setIsResourcesLoading(true)
        try{
            const response = await fetch (`${apiUrl}/api/player/get-resources`, {
                method:'POST',
                credentials: 'include'
            })
            const json = await response.json();
            if (response.ok && json.success){
                setResources(json.data|| {})
            }
        }
        catch (error){
            console.error("[InventoryData Engine] Resource synchronization failed:", error);
        }
        finally {
            setIsResourcesLoading(false)
        }
    }, [])

    // Light weight calculations + state merge handler
    const syncResources = useCallback(async (apiUrl: string) => {
        try {
            const response = await fetch(`${apiUrl}/api/player/sync-resources`, {
                method: 'POST',
                credentials: 'include',
            });
            const json = await response.json();
            if (response.ok && json.success && json.data) {
                setResources((prev) => {
                    if (!prev) return json.data;
                    return {
                        ...prev,
                        ...json.data,
                    };
                });
            }
        } catch (error) {
            console.error("[InventoryData Engine] Passive resource sync failed:", error);
        }
    }, []);

    // Instant utility checker for other game systems/overlays
    const hasItem = useCallback((itemKey: string, minAmount: number = 1): boolean => {
        return (inventory[itemKey] ?? 0) >= minAmount;
    }, [inventory]);

    return (
        <InventoryDataContext.Provider value={{ inventory, isInventoryLoading, fetchInventory, hasItem, resources, isResourcesLoading, fetchResources, 
                syncResources}}>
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