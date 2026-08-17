import styles from '../VariantCard.module.css';
import type { VariantProps } from './types';

interface VariantCardHeaderProps {
  variant: VariantProps;
  isEditing: boolean;
  onToggleEdit: () => void;
  onUpdateVariant: (updatedFields: Partial<VariantProps>) => void;
  onRemoveVariant: () => void;
}

export function VariantCardHeader({
  variant,
  isEditing,
  onToggleEdit,
  onUpdateVariant,
  onRemoveVariant,
}: VariantCardHeaderProps) {
  return (
    <div className={styles.variantCardHeader}>
      <input
        type="text"
        placeholder="Sister Ship Variant Name"
        value={variant.name}
        onChange={(e) => onUpdateVariant({ name: e.target.value })}
        required
        className={styles.variantCardInputName}
      />
      <input
        type="text"
        placeholder="Ship Original Template Code (Leave empty for default)"
        value={variant.originalShipCode}
        onChange={(e) => onUpdateVariant({ originalShipCode: e.target.value })}
        className={styles.variantCardInputName}
        style={{maxWidth:'300px'}}
      />
      <input
        type="number"
        placeholder="Launch Year Override"
        value={variant.launchYear}
        onChange={(e) => onUpdateVariant({ launchYear: Number(e.target.value) })}
        className={styles.variantCardInputYear}
      />
      <button
        type="button"
        onClick={onToggleEdit}
        className={`${styles.variantCardToggleButton} ${
          isEditing ? styles.variantCardToggleButtonActive : styles.variantCardToggleButtonInactive
        }`}
      >
        {isEditing ? 'Hide Configuration' : 'Modify Variant'}
      </button>
      <button
        type="button"
        onClick={onRemoveVariant}
        className={styles.variantCardRemoveButton}
      >
        Remove Sister
      </button>
    </div>
  );
}