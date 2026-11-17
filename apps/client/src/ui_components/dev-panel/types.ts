
export interface DeveloperFrameProps {
  apiUrl: string;
  onClose: () => void;
}

// export interface SchemaConfig {
//     shipTypes: string[];
//     nationalities: string[];
//     speeds: string[];
//     ranges: string[];
//     equipBehaviorKeyTypes: string[];
//     equipmentTypes: string[];
//     equipmentTemplates: { code: string; type: string; name?: string }[];
//     resourceTypes: string[];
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