
export interface DeveloperFrameProps {
  apiUrl: string;
  onClose: () => void;
}

import {type VariantDefinition, type CustomEvolutionDefinition} from '@deephorizon/shared'

export interface VariantProps extends VariantDefinition {
  hasStats?: boolean;
  hasAllowedEquipmentTypes?: boolean;
  hasEquipment?: boolean;
  hasVariantEvolutions?: boolean;
  hasCustomEvolutions?: boolean;
  variantEvolutions?: CustomEvolutionDefinition[];
}