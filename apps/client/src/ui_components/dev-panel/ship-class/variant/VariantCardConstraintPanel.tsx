import styles from '../VariantCard.module.css';

interface VariantCardConstraintPanelProps {
  vIdx: number;
  shipData: any;
  disabledTiers?: number[];
  onToggleDisabledTier: (tierIndex: number) => void;
}

export function VariantCardConstraintPanel({
  vIdx,
  shipData,
  disabledTiers = [],
  onToggleDisabledTier,
}: VariantCardConstraintPanelProps) {
  const baseTiers = shipData.tiers || [];

  return (
    <div className={styles.variantCardConstraintPanel}>
      <span className={styles.variantCardConstraintLabel}>🚫 Gatekeeper Upgrades Constraint:</span>
      {baseTiers.map((t: any) => {
        const isDisabled = disabledTiers.includes(t.tierIndex);
        return (
          <label
            key={`disabled-gate-${vIdx}-${t.tierIndex}`}
            className={`${styles.variantCardGateLabel} ${
              isDisabled ? styles.variantCardGateLabelDisabled : styles.variantCardGateLabelEnabled
            }`}
          >
            <input
              type="checkbox"
              checked={isDisabled}
              onChange={() => onToggleDisabledTier(t.tierIndex)}
            />
            Disable Tier {t.tierIndex}
          </label>
        );
      })}
      {baseTiers.length === 0 && (
        <span className={styles.variantCardNoTiersNotice}>
          No progressive tiers configured to disable yet.
        </span>
      )}
    </div>
  );
}