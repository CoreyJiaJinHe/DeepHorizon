import { StatMilestone, EquipmentStatsMap, EquipmentRange, EquipmentSpeed, EquipmentBehaviorKey, EquipmentTag } from './equipment'

export interface EquipmentTemplateData {
    code: string;
    name: string;
    serviceYear?: number;
    type: EquipmentTag;

    baseStats: EquipmentStatsMap;
    statMilestones: StatMilestone[];
    statMultiplierPerLevel: number;
    
    behaviorKey: EquipmentBehaviorKey;
    nationality: Nationality;

    speed?: EquipmentSpeed | null;
    range?: EquipmentRange | null;
}

export interface FlattenedEquipmentSlot {
    slotIndex: number;
    planesAllocated: number;
    equipmentId: number | null;
    code: string | null;
    upgradeLevel: number | null;
    isLocked: boolean;
    template: EquipmentTemplateData | null;
}

export interface EquippedBy{
    playerShipId: number;
    name: string;
    level: number;
    fleetNumber: number;
}

export interface RosterEquipment extends EquipmentTemplateData{
    id: number;
    description: string;
    rarity: number;

    userId: number;
    upgradeLevel: number;
    isLocked: boolean;
    isEquipped: boolean;
    upgradeStatsDelta: EquipmentStatsMap; // Typed consistently with baseStats
    equippedBy?: EquippedBy;
    // template: EquipmentTemplateData | null
}

import { Nationality } from './shared'
import { ShipType } from './ships'

export interface ShipTemplateData {
    name: string;
    nationality: Nationality;
    shipType: ShipType;
    launchYear: number;
    tier?: number;
    speed: string;
    range: string;
    totalFuel: number;
    totalAmmo: number;
    rarity: number;
    slotCount: number;
    maxBonusCapHP: number;
    capFirepower: number;
    capTorpedo: number;
    capAA: number;
    capArmor: number;
    capEvasion: number;
    capASW: number;
    capLOS: number;
    capLuck: number;
    allowedEquipmentTypes?: string[];
}


export interface PlayerRosterEntry extends ShipTemplateData {
    // Direct columns from rosterEntries
    id: number;
    userId: number;
    playerShipId: number;
    shipTemplateCode: string;
    level: number;
    maxLevel: number;
    limitBreakCount: number;
    originalShipCode?: string
    currentExp: string;
    requiredExp: string;
    totalExp: string;
    luckBonusFromDuplicates: number;
    currentFirepower: number;
    currentTorpedo: number;
    currentAa: number;
    currentArmor: number;
    currentEvasion: number;
    currentAsw: number;
    currentLos: number;
    currentLuck: number;
    bonusCapHP: number;
    maxHp: number;
    currentHp: number;
    currentFuel: number;
    currentAmmo: number;
    currentAircraftCount: number;
    maxAircraftCount: number;
    extraSlotsAdded: number;
    currentMorale: number;
    isLocked: boolean;

    createdAt: string;
    updatedAt: string;

    equipment: FlattenedEquipmentSlot[];

    imageUrl?: string;
    assignedFleetNumber?: number;

    
    // Repair status metadata
    isRepairing: boolean;
    repairDockIndex: number | null;
    repairEndsAt: string | null;
}

export type PlayerRoster = PlayerRosterEntry[];



// Updated interface to include slots structure
export interface FleetConfig {
    id?: number;
    name?: string;
    slots?: PlayerRosterEntry[];
    status?: string;
}
