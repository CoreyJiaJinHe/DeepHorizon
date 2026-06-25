import React, { createContext, useContext, useState, useCallback } from 'react';

export const MASTER_INVENTORY_ITEMS = [
    "instant_repair",
    "instant_construction",

    "development_material",
    "improvement_material",

    "medals",

    "advanced_material",
    "premium_material",
    
    "blueprints",
    "action_report",
    "skilled_crew",
    "skilled_air_crew",
    "skilled_engineer",
    "catapult",
    "prototype_gun_equipment",
    "advanced_gun_material",
    "prototype_aviation_equipment",
    "advanced_aviation_material",
    "prototype_engine",
    "advanced_engine_material",
    "prototype_rocket",
    "advanced_rocket_material",
    "prototype_armaments",
    "advanced_armament_material",
]

interface InventoryDataContextType {
    inventory: Record<string, number>;
    isInventoryLoading: boolean;
    fetchInventory: (apiUrl: string) => Promise<void>;
    hasItem: (itemKey: string, minAmount?: number) => boolean;
}

const InventoryDataContext = createContext<InventoryDataContextType | undefined>(undefined);

export const InventoryDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [inventory, setInventory] = useState<Record<string, number>>({});
    const [isInventoryLoading, setIsInventoryLoading] = useState<boolean>(false);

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

    // Instant utility checker for other game systems/overlays
    const hasItem = useCallback((itemKey: string, minAmount: number = 1): boolean => {
        return (inventory[itemKey] ?? 0) >= minAmount;
    }, [inventory]);

    return (
        <InventoryDataContext.Provider value={{ inventory, isInventoryLoading, fetchInventory, hasItem }}>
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