import { JsonSlotAssignment, ShipRange, ShipSpeed, ShipType } from "./ships";
import {Nationality} from './shared'
export interface JsonEnemyVariant {
    code: string; // unique identifier, e.g., "E_DD_I_CLASS_01"
    name: string;
    description: string;
    baseExpWorth?: number;
    hp?: number; firepower?: number; torpedo?: number; aa?: number; 
    armor?: number; evasion?: number; asw?: number; los?: number; luck?: number;
    rarity?: number;
    slotCount?: number;
    speed?: ShipSpeed;
    range?: ShipRange;
    aircraftCount?: number;

    isPlayable?: boolean; // Set to false to explicitly opt out if class defines group.playableStats
    totalFuel?: number;
    totalAmmo?: number;
    weight?: number;
    playableStats?: {
        slotCount: number;
        hp: number; firepower: number; torpedo: number; aa: number;
        armor: number; evasion: number; asw: number; los: number; luck: number;
        maxBonusCapHP?: number;
        capFirepower?: number; capTorpedo?: number; capAA?: number; 
        capArmor?: number; capEvasion?: number; capASW?: number; capLOS?: number; capLuck?: number;
    };

    defaultEquipmentSlots?: JsonSlotAssignment[];
}

export interface UnifiedJsonEnemyClass {
    shipClass: string;
    shipType: ShipType;
    nationality: Nationality;
    rarity: number;
    slotCount: number;
    speed: ShipSpeed;
    range: ShipRange;
    aircraftCount: number;
    baseExpWorth: number;

    // Base properties block
    hp: number; firepower: number; torpedo: number; aa: number;
    armor: number; evasion: number; asw: number; los: number; luck: number;
    // Playable economic indicators
    totalFuel?: number;
    totalAmmo?: number;
    weight?: number;

    // Captured Player Version Balanced Stats
    // Optional Class-Wide Defaults for Playable Units
    playableStats?: {
        slotCount: number;
        hp: number; firepower: number; torpedo: number; aa: number;
        armor: number; evasion: number; asw: number; los: number; luck: number;
        maxBonusCapHP?: number;
        capFirepower?: number; capTorpedo?: number; capAA?: number;
        capArmor?: number; capEvasion?: number; capASW?: number; capLOS?: number; capLuck?: number;
    };
    defaultEquipmentSlots: JsonSlotAssignment[];
    variants: JsonEnemyVariant[];
}
