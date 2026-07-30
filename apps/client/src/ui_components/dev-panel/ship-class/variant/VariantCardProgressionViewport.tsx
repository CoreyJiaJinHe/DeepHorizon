import { useState } from 'react';
import { ProgressionTierCard } from '../ProgressionTierCard';
import {
    // mapToUIAdapter,
    // createSterileEvo,
    calculateNewTierStatOverrides,
    formatEvolutionCosts,
} from './variantCardHelpers';
import type { VariantProps, SchemaConfig } from './types';
import type { CustomEvolutionDefinition } from '@deephorizon/shared';
import styles from '../VariantCard.module.css';
import { VariantCardProgressionTierCard } from './VariantCardProgressionTierCard';

interface VariantCardProgressionViewportProps {
    variant: VariantProps;
    shipData: any;
    schema: SchemaConfig;
    onUpdateVariant: (updatedFields: Partial<VariantProps>) => void;
}

export function VariantCardProgressionViewport({
    variant,
    shipData,
    schema,
    onUpdateVariant,
}: VariantCardProgressionViewportProps) {
    const [collapsedTiers, setCollapsedTiers] = useState<Record<number, boolean>>({});

    const toggleTierCollapse = (tIdx: number) => {
        setCollapsedTiers((prev) => ({ ...prev, [tIdx]: !prev[tIdx] }));
    };

    const handleAddTier = () => {
        const currentEvos = variant.variantEvolutions || [];
        const nextTierIndex = currentEvos.length + 2;
        const matchingBaseTier = (shipData.tiers || []).find((t: any) => t.tierIndex === nextTierIndex);

        // Computes ONLY lean/necessary overrides
        // const defaultStatOverrides = calculateNewTierStatOverrides(variant, shipData, nextTierIndex);

        const newLinearEvo: CustomEvolutionDefinition = {
            tierIndex: nextTierIndex,
            requiredShipLevel: matchingBaseTier?.requiredShipLevel || nextTierIndex * 10,
            toSuffix: matchingBaseTier?.suffix || 'Refit',
            toLaunchYear: variant.launchYear || shipData.launchYear,
            comment: '',
            evolutionCosts: matchingBaseTier?.evolutionCosts || [
                { resourceType: 'fuel', amount: 100 },
                { resourceType: 'ammo', amount: 100 },
            ],
            // If no stats deviate, pass undefined instead of an empty object to keep payload pristine
            statOverrides: calculateNewTierStatOverrides(variant, shipData, nextTierIndex),
            defaultEquipmentSlots:
                variant.hasEquipment && variant.defaultEquipmentSlots
                    ? variant.defaultEquipmentSlots
                    : shipData.defaultEquipmentSlots || undefined,
            allowedEquipmentTypes:
                variant.hasAllowedEquipmentTypes && variant.allowedEquipmentTypes
                    ? variant.allowedEquipmentTypes
                    : shipData.allowedEquipmentTypes || undefined,
        };

        onUpdateVariant({ variantEvolutions: [...currentEvos, newLinearEvo] });
    };

    const handleUpdateTier = (tIdx: number, updatedEvo: CustomEvolutionDefinition) => {
        const updatedEvos = [...(variant.variantEvolutions || [])];
        updatedEvos[tIdx] = updatedEvo;
        onUpdateVariant({ variantEvolutions: updatedEvos });
    };

    const handleUpdateComment = (tIdx: number, customEvo: CustomEvolutionDefinition, value: string) => {
        const updatedEvos = [...(variant.variantEvolutions || [])];
        updatedEvos[tIdx] = { ...customEvo, comment: value };
        onUpdateVariant({ variantEvolutions: updatedEvos });
    };

    const handleUpdateTierIndex = (tIdx: number, customEvo: CustomEvolutionDefinition, value: number) => {
        const updatedEvos = [...(variant.variantEvolutions || [])];
        updatedEvos[tIdx] = { ...customEvo, tierIndex: value };
        onUpdateVariant({ variantEvolutions: updatedEvos });
    };

    const handleRemoveTier = (tIdx: number) => {
        const updatedEvos = variant.variantEvolutions!.filter((_, idx) => idx !== tIdx);
        onUpdateVariant({ variantEvolutions: updatedEvos });
    };

    const evolutions = variant.variantEvolutions || [];

    return (
        <div className={`${styles.variantCardMatrixContainer} ${styles.variantCardMatrixProgression}`}>
            <div className={styles.variantCardProgressionHeader}>
                <span className={styles.variantCardProgressionTitle}>Variant Linear Progression Sequence</span>
                <button type="button" onClick={handleAddTier} className={styles.variantCardAddTierButton}>
                    + Add Custom Variant Progression Tier
                </button>
            </div>

            {evolutions.length === 0 ? (
                <div className={styles.variantCardEmptyProgressionNotice}>
                    No progressive evolution steps configured yet for this sister variant.
                </div>
            ) : (
                evolutions.map((customEvo: any, tIdx: number) => {
                    const dynamicBaseline = {
                        ...shipData,
                        launchYear: variant.launchYear !== undefined ? variant.launchYear : shipData.launchYear,
                        ...(variant.hasStats && variant.statOverrides ? variant.statOverrides : {}),
                        allowedEquipmentTypes:
                            variant.hasAllowedEquipmentTypes && variant.allowedEquipmentTypes
                                ? variant.allowedEquipmentTypes
                                : shipData.allowedEquipmentTypes || [],
                        defaultEquipmentSlots:
                            variant.hasEquipment && variant.defaultEquipmentSlots
                                ? variant.defaultEquipmentSlots
                                : shipData.defaultEquipmentSlots || [],
                    };

                    const isCollapsed = !!collapsedTiers[tIdx];

                    return (
                        <div key={`variant-tier-wrapper-${tIdx}`} className={styles.variantCardTierWrapper}>
                            <div
                                className={`${styles.variantCardTierToolbar} ${isCollapsed ? styles.variantCardTierToolbarCollapsed : styles.variantCardTierToolbarExpanded
                                    }`}
                            >
                                <div className={styles.variantCardTierLayoutGroup}>
                                    {!isCollapsed ? (
                                        <div className={styles.variantCardTierEditMode}>
                                            <span className={styles.variantCardTierEditLabel}>🎯 Assign Custom Target Tier Index:</span>
                                            <input
                                                type="number"
                                                min="1"
                                                value={customEvo.tierIndex || ''}
                                                onChange={(e) => handleUpdateTierIndex(tIdx, customEvo, Number(e.target.value))}
                                                className={styles.variantCardTierEditInput}
                                            />
                                            <span className={styles.variantCardTierEditFeedback}>
                                                (Allows standalone custom configurations like an isolated Tier 3 or Tier 5 upgrade step)
                                            </span>
                                        </div>
                                    ) : (
                                        <div className={styles.variantCardTierDashboardMode}>
                                            <span className={styles.variantCardTierBadge}>
                                                Tier {customEvo.tierIndex || tIdx + 1}
                                            </span>
                                            <div className={styles.variantCardTierDashboardMetrics}>
                                                <span className={styles.variantCardMetricSuffix}>
                                                    <strong>Suffix:</strong> "{customEvo.toSuffix || 'None'}"
                                                </span>
                                                <span className={styles.variantCardMetricLevel}>
                                                    <strong>Req Level:</strong> {customEvo.requiredShipLevel ?? ((tIdx + 1) * 10)}
                                                </span>
                                                <span className={styles.variantCardMetricYear}>
                                                    <strong>Launch Year:</strong> {customEvo.toLaunchYear || dynamicBaseline.launchYear || 'Base'}
                                                </span>
                                                <span className={styles.variantCardMetricCost}>
                                                    <strong>Evolution Cost:</strong> {formatEvolutionCosts(customEvo.evolutionCosts)}
                                                </span>
                                                {customEvo.comment && (
                                                    <span className={styles.variantCardMetricComment} title={customEvo.comment}>
                                                        📝 {customEvo.comment}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <button
                                    type="button"
                                    onClick={() => toggleTierCollapse(tIdx)}
                                    className={styles.variantCardTierCollapseButton}
                                >
                                    {isCollapsed ? '▲ Expand Card' : '▼ Minimize Card'}
                                </button>
                            </div>

                            {!isCollapsed && (
                                <>
                                    <div className={styles.variantCardTierCommentBox}>
                                        <label className={styles.variantCardTierCommentLabel}>Evolution Comment / Note:</label>
                                        <input
                                            type="text"
                                            placeholder="Describe this linear upgrade step..."
                                            value={customEvo.comment || ''}
                                            onChange={(e) => handleUpdateComment(tIdx, customEvo, e.target.value)}
                                            className={styles.variantCardTierCommentInput}
                                        />
                                    </div>
                                    <VariantCardProgressionTierCard
                                        customEvo={customEvo}
                                        tIdx={tIdx}
                                        fallbackSlotCount={shipData.slotCount}
                                        isBlockedByLaterTier={false}
                                        shipData={dynamicBaseline}
                                        schema={schema}
                                        onUpdateTier={(updatedEvo) => handleUpdateTier(tIdx, updatedEvo)}
                                        onRemoveTier={() => handleRemoveTier(tIdx)}
                                    />
                                </>
                            )}
                        </div>
                    );
                })
            )}
        </div>
    );
}