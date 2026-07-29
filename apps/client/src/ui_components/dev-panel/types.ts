
export interface DeveloperFrameProps {
  apiUrl: string;
  onClose: () => void;
}

export interface SchemaConfig {
    shipTypes: string[];
    nationalities: string[];
    speeds: string[];
    ranges: string[];
    equipBehaviorKeyTypes: string[];
    equipmentTypes: string[];
    equipmentTemplates: { code: string; type: string; name?: string }[];
    resourceTypes: string[];
}
// export interface JsonSlotAssignment {
//   slotIndex: number;
//   equipmentCode: string;
// }

// export interface JsonEvolutionCost {
//   resourceType: string;
//   amount: number;
// }

// export interface EquipmentTemplate {
//   code: string;
//   type: string;
// }
// export interface CustomEvolution {
//     tierIndex: number;
//     toClassName?: string;
//     toVariantName?: string;
//     toSuffix?: string;
//     toLaunchYear?: number;
//     requiredShipLevel?: number;
//     comment?: string; // Mapped from your structural JSON blueprint
//     evolutionCosts?: JsonEvolutionCost[];
//     statOverrides: Record<string, number>;
//     defaultEquipmentSlots?: any[];
//     allowedEquipmentTypes?: string[];
// }

// export interface ClassTierDefinition {
//   tierIndex: number;
//   suffix: string;
//   statOverrides?: Record<string, number>;
//   evolutionCosts: JsonEvolutionCost[];
//   allowedEquipmentTypes?: string[];
//   requiredShipLevel: number;
//   defaultEquipmentSlots?: JsonSlotAssignment[];
// }
import {type VariantDefinition, type CustomEvolutionDefinition} from '@deephorizon/shared'

export interface VariantProps extends VariantDefinition {
  hasStats?: boolean;
  hasAllowedEquipmentTypes?: boolean;
  hasEquipment?: boolean;
  hasVariantEvolutions?: boolean;
  hasCustomEvolutions?: boolean;
  variantEvolutions?: CustomEvolutionDefinition[];
}