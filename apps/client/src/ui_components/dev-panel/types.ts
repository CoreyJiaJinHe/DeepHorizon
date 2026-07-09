
export interface DeveloperFrameProps {
  apiUrl: string;
  onClose: () => void;
}

export interface JsonSlotAssignment {
  slotIndex: number;
  equipmentCode: string;
}

export interface JsonEvolutionCost {
  resourceType: string;
  amount: number;
}

export interface EquipmentTemplate {
  code: string;
  type: string;
}

export interface ClassTierDefinition {
  tierIndex: number;
  suffix: string;
  statOverrides?: Record<string, number>;
  allowedEquipmentTypes?: string[];
  requiredShipLevel: number;
  defaultEquipmentSlots?: JsonSlotAssignment[];
  evolutionCosts: JsonEvolutionCost[];
}

export interface Variant {
  name: string;
  launchYear: number;
  suffix?: string;
  hasStats?: boolean;
  hasAllowedEquipmentTypes?: boolean;
  hasEquipment?: boolean;
  hasVariantEvolutions?: boolean;
  hasCustomEvolutions?: boolean;
  statOverrides?: Record<string, number>;
  allowedEquipmentTypes?: string[];
  defaultEquipmentSlots?: JsonSlotAssignment[];
  variantEvolutions?: (CustomEvolution)[];
  customEvolutions?: CustomEvolution[];
  disabledTiers?: number[];
}

export interface CustomEvolution {
    tierIndex: number;
    toClassName?: string;
    toVariantName?: string;
    toSuffix?: string;
    toLaunchYear?: number;
    requiredShipLevel?: number;
    comment?: string; // Mapped from your structural JSON blueprint
    evolutionCosts?: JsonEvolutionCost[];
    statOverrides: Record<string, number>;
    defaultEquipmentSlots?: any[];
    allowedEquipmentTypes?: string[];
}