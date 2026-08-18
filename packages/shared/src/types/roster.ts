import { StatMilestone, EquipmentStatsMap, EquipmentRange, EquipmentSpeed } from './equipment'

export interface EquipmentTemplateData {
    name: string;
    baseStats: EquipmentStatsMap;
    statMilestones: StatMilestone[];
    statMultiplierPerLevel: number;
    speed: EquipmentSpeed | null;
    range: EquipmentRange | null;
}

export interface FlattenedEquipmentSlot {
    slotIndex: number;
    planesAllocated: number;
    id: number | null;
    code: string | null;
    upgradeLevel: number | null;
    isLocked: boolean;
    template: EquipmentTemplateData | null;
}

import { Nationality } from './shared'
import { ShipType } from './ships'

export interface ShipTemplateData {
    name: string;
    nationality: Nationality;
    shipType: ShipType;
    launchYear: number;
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
    currentAirplaneCount: number;
    maxAirplaneCount: number;
    extraSlotsAdded: number;
    currentMorale: number;
    isLocked: boolean;

    createdAt: string;
    updatedAt: string;

    equipment: FlattenedEquipmentSlot[];

    imageUrl?: string;
    assignedFleetNumber?: number;
}

export type PlayerRoster = PlayerRosterEntry[];