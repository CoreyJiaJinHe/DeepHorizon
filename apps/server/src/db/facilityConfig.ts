
// ==========================================
// 1. TYPE DEFINITIONS
// ==========================================

export interface FacilityLevelBase {
    description: string;
}

export interface HQLevel extends FacilityLevelBase {
    activeFleetBaseCapacity: number;
    shipgirlCapAmount: number;
}

export interface ArmouryLevel extends FacilityLevelBase {
    equipmentCapAmount: number;
}

export interface DockyardLevel extends FacilityLevelBase {
    dockyardRepairBaseSlots: number;
}

export interface ShipyardLevel extends FacilityLevelBase {
    shipyardBuildBaseSlots: number;
}

export interface WarehouseLevel extends FacilityLevelBase {
    coreResourceCapAmount: number; // Applies strictly to the core capped resources
}

export interface RefineryLevel extends FacilityLevelBase {
    fuelRegenPerHour: number;
    ammoRegenPerHour: number;
    steelRegenPerHour: number;
    bauxiteRegenPerHour: number;
}
export interface RareEarthRefineryLevel extends FacilityLevelBase {
    rareEarthRegenPerHour: number;
}
export interface RecreationLevel extends FacilityLevelBase{
    moraleRegenPerTick: number;
    moraleCap: number;
}

export interface FacilityConfig<T> {
    name: string;
    description: string;
    levels: Record<number, T>;
}

export interface DispatchHubLevel extends FacilityLevelBase {
    maxExpeditionAutoRerunHours: number; // The exact cap mapped to this level (12, 24, 36, 48, 72)
}

export interface GameFacilitiesConfig {
    hq: FacilityConfig<HQLevel>;
    armoury: FacilityConfig<ArmouryLevel>;
    dockyard: FacilityConfig<DockyardLevel>;
    shipyard: FacilityConfig<ShipyardLevel>;
    warehouse: FacilityConfig<WarehouseLevel>;
    refinery: FacilityConfig<RefineryLevel>;
    rare_earth_refinery: FacilityConfig<RareEarthRefineryLevel>
    dispatch_hub: FacilityConfig<DispatchHubLevel>;
    recreation: FacilityConfig<RecreationLevel>;
}
// ==========================================
// 2. CONFIGURATION DATA
// ==========================================

export const FACILITY_CONFIG: GameFacilitiesConfig = {
    hq: {
        name: "Headquarters",
        description: "Controls active fleet capacity, command limits, and maximum shipgirl roster capacity.",
        levels: {
            1: { activeFleetBaseCapacity: 1, shipgirlCapAmount: 100, description: "Base operations established." },
            2: { activeFleetBaseCapacity: 2, shipgirlCapAmount: 120, description: "Expands tactical command bounds." },
            3: { activeFleetBaseCapacity: 3, shipgirlCapAmount: 150, description: "Advanced comms array unlocked." },
            4: { activeFleetBaseCapacity: 4, shipgirlCapAmount: 180, description: "Unlocks secondary operational theater." },
            5: { activeFleetBaseCapacity: 5, shipgirlCapAmount: 220, description: "Max baseline fleet deployment unlocked." }
        }
    },
    armoury: {
        name: "Armoury",
        description: "Provides secure, specialized storage space for ship weaponry and equipment gear.",
        levels: {
            1: { equipmentCapAmount: 400, description: "Standard storage lockers operational." },
            2: { equipmentCapAmount: 450, description: "Optimized vertical sorting racks installed." },
            3: { equipmentCapAmount: 520, description: "Climate-controlled casing modules added." },
            4: { equipmentCapAmount: 600, description: "High-density automated gear retrieval." },
            5: { equipmentCapAmount: 700, description: "Deep-reserve military hardware vaults." }
        }
    },
    dockyard: {
        name: "Dockyard Repair Hub",
        description: "Manages emergency healing facilities, structural maintenance, and active repair slots.",
        levels: {
            1: { dockyardRepairBaseSlots: 1, description: "Single-berth emergency crane operational." },
            2: { dockyardRepairBaseSlots: 2, description: "Secondary scaffolding and drydock added." },
            3: { dockyardRepairBaseSlots: 3, description: "Automated hull-patching welding arms." },
            4: { dockyardRepairBaseSlots: 4, description: "Parallel heavy cruiser restoration bays." },
            5: { dockyardRepairBaseSlots: 5, description: "Fleet-scale repair matrix finalized." }
        }
    },
    shipyard: {
        name: "Shipyard Build Hub",
        description: "Manages the construction of new ship units.",
        levels: {
            1: { shipyardBuildBaseSlots: 1, description: "Standard Crane." },
            2: { shipyardBuildBaseSlots: 2, description: "Secondary scaffolding and drydock added." },
            3: { shipyardBuildBaseSlots: 3, description: "Automated hull assembly arms." },
            4: { shipyardBuildBaseSlots: 4, description: "Parallel construction bays." },
            5: { shipyardBuildBaseSlots: 5, description: "Fleet-scale construction matrix finalized." }
        }
    }
    ,
    warehouse: {
        name: "Central Resource Warehouse",
        description: "Sets the maximum capacity limit for primary core resource reserves.",
        levels: {
            1: { coreResourceCapAmount: 5000, description: "Basic silos deployed." },
            2: { coreResourceCapAmount: 10000, description: "Reinforced structural vault expansion." },
            3: { coreResourceCapAmount: 18000, description: "Underground pressurized container grids." },
            4: { coreResourceCapAmount: 30000, description: "Bulk automated sorting and liquefaction." },
            5: { coreResourceCapAmount: 50000, description: "Strategic regional resource repository." }
        }
    },
    refinery: {
        name: "Refinery Complex",
        description: "Governs the baseline hourly passive regeneration throughput for essential combat resources.",
        levels: {
            1: { fuelRegenPerHour: 60, ammoRegenPerHour: 60, steelRegenPerHour: 40, bauxiteRegenPerHour: 15, description: "Refineries built." },
            2: { fuelRegenPerHour: 120, ammoRegenPerHour: 120, steelRegenPerHour: 80, bauxiteRegenPerHour: 30, description: "Refineries upgraded." },
            3: { fuelRegenPerHour: 200, ammoRegenPerHour: 200, steelRegenPerHour: 140, bauxiteRegenPerHour: 55, description: "Refineries upgraded again." },
            4: { fuelRegenPerHour: 320, ammoRegenPerHour: 320, steelRegenPerHour: 220, bauxiteRegenPerHour: 90, description: "Refineries reaching industry-levels." },
            5: { fuelRegenPerHour: 500, ammoRegenPerHour: 500, steelRegenPerHour: 350, bauxiteRegenPerHour: 140, description: "Refines at their maximum capacity." }
        }
    },
    rare_earth_refinery: {
        name: "Rare Earth Refinery Complex",
        description: "Governs the baseline hourly passive regeneration throughput for modern combat resources.",
        levels: {
            1: { rareEarthRegenPerHour: 10, description: "" },
            2: { rareEarthRegenPerHour: 15, description: "" },
            3: { rareEarthRegenPerHour: 20, description: "" },
            4: { rareEarthRegenPerHour: 25, description: "" },
            5: { rareEarthRegenPerHour: 30, description: "" }
        }
    },
    dispatch_hub: {
        name: "Logistics Dispatch Hub",
        description: "Manages automated, long-term fleet route routing. Higher levels increase maximum continuous autonomous deployment durations.",
        levels: {
            1: { maxExpeditionAutoRerunHours: 12, description: "Enables 12-hour continuous redeployment loops." },
            2: { maxExpeditionAutoRerunHours: 24, description: "Allows loops up to 24 hours." },
            3: { maxExpeditionAutoRerunHours: 36, description: "Extends operations to 36 hours." },
            4: { maxExpeditionAutoRerunHours: 48, description: "Limit raised to 48 hours." },
            5: { maxExpeditionAutoRerunHours: 72, description: "Max loop ceiling unlocked at 72 hours." }
        }
    },
    recreation:
    {
        name: "On Site Recreation",
        description: "Manages personnel morale levels to ensure combat effectiveness. Higher levels raise the passive morale cap. Higher morale means better performance during deployment.",
        levels:{
            1: {moraleRegenPerTick: 3, moraleCap: 49, description: "Basic recreation facilities present on base."},
            2: {moraleRegenPerTick: 3, moraleCap: 51, description: "New recreation facilities are now present. Morale cap has been raised to 51."},
            3: {moraleRegenPerTick: 6, moraleCap: 51, description: "Dessert items expanded in the mess hall. Morale regen has been raised to 6."},
            4: {moraleRegenPerTick: 6, moraleCap: 54, description: "More recreation has been installed. Morale cap has been raised to 54."},
            5: {moraleRegenPerTick: 9, moraleCap: 54, description: "Morale regen has been raised to 9."},
        }
    }
};