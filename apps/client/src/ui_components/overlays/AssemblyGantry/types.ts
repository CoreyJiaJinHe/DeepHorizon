export interface BaseApiProps {
    apiUrl: string;
    isLoading: boolean;
    setIsLoading: React.Dispatch<React.SetStateAction<boolean>>;
    error: string | null;
    setError: React.Dispatch<React.SetStateAction<string | null>>;
}

export interface BaseApiPropsRareEarthsExtended extends BaseApiProps{
    showRareEarths:boolean
}

import {
    type EquipmentTag,
} from '@deephorizon/shared';

interface RecipeCosts {
    fuel: number;
    ammo: number;
    steel: number;
    bauxite: number;
    rareEarths?: number;
}
export interface EquipmentData {
    equipmentTemplateCode: string;
    name: string;
    description: string;
    rarity: number;
    type: EquipmentTag;
    imageUrl?: string; // Standard pattern: dynamic asset path from backend
}

export interface EquipmentRecipeData extends EquipmentData {
    isDiscovered: boolean;
    recipe: {
        costs?: RecipeCosts | null;
    } | null;
}


export interface CraftResultItem {
    outcome: 'SUCCESS' | 'FAILURE' | 'TOTAL_FAILURE' | string;
    equipmentTemplateCode: string;
    name: string | null;
    description: string | null;
    rarity: number | null;
    type: EquipmentTag | null;
    imageUrl?: string;
}

export interface EquipmentRecipeData extends EquipmentData {
    isDiscovered: boolean;
    recipe: {
        costs?: RecipeCosts | null;
    } | null;
}