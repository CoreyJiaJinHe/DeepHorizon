import { BaseStatsMatrix } from '../BaseStatsMatrix';
import { getSanitizedStatMatrix } from './variantCardHelpers';
import type { VariantProps } from './types';
import styles from '../VariantCard.module.css';

interface VariantCardStatsViewportProps {
  variant: VariantProps;
  shipData: any;
  onUpdateVariant: (updatedFields: Partial<VariantProps>) => void;
}

export function VariantCardStatsViewport({
  variant,
  shipData,
  onUpdateVariant,
}: VariantCardStatsViewportProps) {
  const { sanitizedBaseline, currentOverrides } = getSanitizedStatMatrix(variant, shipData);

  const handleStatChange = (name: string, value: any) => {
    const updatedStats = {
      ...(variant.statOverrides || sanitizedBaseline),
      [name]: value !== undefined && !isNaN(Number(value)) ? Number(value) : 0,
    };
    onUpdateVariant({ statOverrides: updatedStats });
  };

  return (
    <div className={`${styles.variantCardMatrixContainer} ${styles.variantCardMatrixStats}`}>
      <BaseStatsMatrix
        stats={currentOverrides}
        baselineStats={sanitizedBaseline}
        title="⚡ Surgical Functional Stat Overrides (StatBlock Matrix Target)"
        onChange={handleStatChange}
      />
    </div>
  );
}