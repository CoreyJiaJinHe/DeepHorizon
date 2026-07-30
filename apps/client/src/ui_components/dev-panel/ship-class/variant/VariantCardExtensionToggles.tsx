import styles from '../VariantCard.module.css';
import type { VariantProps } from './types';

interface VariantCardExtensionTogglesProps {
  variant: VariantProps;
  onToggleOverrideType: (
    type: 'stats' | 'allowedEquipmentTypes' | 'equipment' | 'variantEvolutions' | 'customEvolutions'
  ) => void;
}

export function VariantCardExtensionToggles({
  variant,
  onToggleOverrideType,
}: VariantCardExtensionTogglesProps) {
  return (
    <div className={styles.variantCardExtensionsHub}>
      <span className={styles.variantCardExtensionsLabel}>Configure Variant Blueprint Extensions:</span>
      
      <button
        type="button"
        onClick={() => onToggleOverrideType('stats')}
        className={`${styles.variantCardExtensionButton} ${
          variant.hasStats ? styles.variantCardExtensionButtonRemove : styles.variantCardExtensionButtonStats
        }`}
      >
        {variant.hasStats ? '✕ Remove Stat Block Overrides' : '+ Add Stat Block Overrides'}
      </button>

      <button
        type="button"
        onClick={() => onToggleOverrideType('allowedEquipmentTypes')}
        className={`${styles.variantCardExtensionButton} ${
          variant.hasAllowedEquipmentTypes
            ? styles.variantCardExtensionButtonRemove
            : styles.variantCardExtensionButtonTags
        }`}
      >
        {variant.hasAllowedEquipmentTypes
          ? '✕ Remove Allowed Equipment Tags Overrides'
          : '+ Add Allowed EquipmentTag Overrides'}
      </button>

      <button
        type="button"
        onClick={() => onToggleOverrideType('equipment')}
        className={`${styles.variantCardExtensionButton} ${
          variant.hasEquipment ? styles.variantCardExtensionButtonRemove : styles.variantCardExtensionButtonEquipment
        }`}
      >
        {variant.hasEquipment ? '✕ Remove Equipment Overrides' : '+ Add Unique Equipment Loadout'}
      </button>

      <button
        type="button"
        onClick={() => onToggleOverrideType('variantEvolutions')}
        className={`${styles.variantCardExtensionButton} ${
          variant.hasVariantEvolutions
            ? styles.variantCardExtensionButtonRemove
            : styles.variantCardExtensionButtonProgression
        }`}
      >
        {variant.hasVariantEvolutions ? '✕ Remove Variant Evolution' : '+ Insert Variant Evolution?'}
      </button>

      <button
        type="button"
        onClick={() => onToggleOverrideType('customEvolutions')}
        className={`${styles.variantCardExtensionButton} ${
          variant.hasCustomEvolutions
            ? styles.variantCardExtensionButtonRemove
            : styles.variantCardExtensionButtonCustomEvo
        }`}
      >
        {variant.hasCustomEvolutions ? '✕ Remove Custom Evolution Paths' : '+ Add Custom Evolution Path'}
      </button>
    </div>
  );
}