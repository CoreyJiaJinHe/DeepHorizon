import React from 'react';
import styles from './ProgressionTierCard.module.css';

// Reusing components we built previously
import { OperationalCapabilitiesForm } from './OperationalCapabilitiesForm';
import { BaseStatsMatrix } from './BaseStatsMatrix';
import { HardpointLayoutManager } from './HardpointLayoutManager';
import { AllowedEquipmentManager } from './AllowedEquipmentManager';

import { type SchemaConfig } from "../types"
import { type ClassTierDefinition, type JsonEvolutionCost } from '@deephorizon/shared'

interface ProgressionTierCardProps {
    tier: ClassTierDefinition;
    tIdx: number;
    fallbackSlotCount: number;
    isBlockedByLaterTier: boolean;
    shipData: Record<string, any>;
    schema: SchemaConfig;
    onUpdateTier: (updatedTier: ClassTierDefinition) => void;
    onRemoveTier: () => void;
}

export function ProgressionTierCard({
    tier,
    fallbackSlotCount,
    isBlockedByLaterTier,
    shipData,
    schema,
    onUpdateTier,
    onRemoveTier
}: ProgressionTierCardProps) {
    // Local UI state forces the manager to ALWAYS start closed (inheritance = true) on mount,
    // regardless of what data structure currently exists in the tier prop.
    const [isCustomizing, setIsCustomizing] = React.useState(false);

    // 2. Session UI state: Allows collapsing the manager to save space while preserving overrides
    const [isCollapsed, setIsCollapsed] = React.useState(false);

    // 3. Local Card UI state: Collapses the ENTIRE tier module interface when the user is done modifying it
    const [isCardCollapsed, setIsCardCollapsed] = React.useState(false);

    // 2. Handle the visibility toggle and data cleaning in one explicit block
    const toggleCustomization = () => {
        if (isCustomizing) {
            // ACTION: User hit "Reset to Baseline Selections"
            setIsCustomizing(false);
            setIsCollapsed(false);

            // Strip the property away entirely in a clean new object reference
            const { allowedEquipmentTypes, ...cleanedTier } = tier;
            onUpdateTier(cleanedTier as ClassTierDefinition);
        } else {
            // ACTION: User hit "Customize Slot Categories"
            setIsCustomizing(true);
            setIsCollapsed(false);

            // Pre-populate the custom array with whatever the ship currently inherits
            const inheritedSelections = [...(shipData.allowedEquipmentTypes || [])];
            onUpdateTier({
                ...tier,
                allowedEquipmentTypes: inheritedSelections
            });
        }
    };

    // --- Transform JsonEvolutionCost record into an array format for UI rendering ---
    const evolutionCostEntries = Object.entries(tier.evolutionCosts || {}) as [string, number][];

    const selectedResources = evolutionCostEntries.map(([res]) => res);
    const availableResources = schema.resourceTypes.filter((res: string) => !selectedResources.includes(res));
    const activeSlotCount = tier.statOverrides?.slotCount || fallbackSlotCount || 3;

    // 1. Create a ref to act as your high-speed scratchpad
    const tierRef = React.useRef(tier);

    // 2. Keep the ref perfectly synced whenever the parent data genuinely changes
        React.useEffect(() => {
        tierRef.current = tier;
    }, [tier]);

    const updateOverrides = (key: string, value: any) => {
        // Read from the ref to ensure we get the absolute latest mutation in this frame
        const currentTier = tierRef.current;
        // If your parent component updates via a master state hook,
        // we bridge rapid calls by mutating the local scope execution context.
        const overrides = { ...(currentTier.statOverrides || {}) };

        console.log(overrides)

        const baselineValue = shipData[key];
        const numericValue = value !== '' && value !== undefined ? Number(value) : undefined;

        // 💡 IF empty, undefined, OR matches the baseline ship value -> REMOVE IT!
        if (
            value === '' || 
            value === undefined || 
            (numericValue !== undefined && numericValue === Number(baselineValue))
        ) {
            delete overrides[key];
        } else {
            // Only set if it actually differs from baseline!
            overrides[key] = value;
        }
        console.log(overrides)
        const updatedTier = { 
                ...currentTier, 
                // If overrides has no keys left, set statOverrides to undefined
                statOverrides: Object.keys(overrides).length > 0 ? overrides : undefined 
            };
        tierRef.current = updatedTier;
        // Dispatch to the parent component's master state
        onUpdateTier(updatedTier);
    };

    const computedStatsMatrixValues = React.useMemo(() => {
        const currentOverrides = tier.statOverrides || {};
        const mirror: Record<string, any> = {};

        // Scan all keys from the root shipData to act as our baseline placeholders
        Object.keys(shipData).forEach((key) => {
            // Skip the nested tiers array or metadata to avoid loops
            if (key === 'progressionTiers' || key === 'variants') return;

            mirror[key] = typeof currentOverrides[key] === 'number'
                ? currentOverrides[key]
                : shipData[key] ?? 0;
        });
        return mirror;
    }, [tier.statOverrides, shipData]);

    // COMPACT CONTEXT VIEW (Rendered when the user collapses the module after completion)
    if (isCardCollapsed) {
        return (
            <div className={styles.progressionTierCardCollapsedRoot}>
                <div className={styles.progressionTierCardCollapsedLeft}>
                    <button
                        type="button"
                        onClick={() => setIsCardCollapsed(false)}
                        className={styles.progressionTierCardArrowButton}
                    >
                        ▶
                    </button>
                    <span className={styles.progressionTierCardTitleCollapsed}>
                        Tier {tier.tierIndex} Configuration {tier.requiredShipLevel ? `— Level ${tier.requiredShipLevel}` : ''} {tier.suffix ? `— (${tier.suffix})` : ''}
                    </span>
                    <span className={styles.progressionTierCardMetaText}>
                        (Modifications hidden to save workspace space)
                    </span>
                </div>
                <button
                    type="button"
                    onClick={() => setIsCardCollapsed(false)}
                    className={styles.progressionTierCardExpandButton}
                >
                    ⚙️ Expand/Modify
                </button>
            </div>
        );
    }

    // FULL CONFIGURATION VIEW
    return (
        <div className={styles.progressionTierCardRoot}>

            {/* Header Pipeline controls */}
            <div className={styles.progressionTierCardHeaderPipeline}>
                <div className={styles.progressionTierCardHeaderLeft}>
                    <button
                        type="button"
                        onClick={() => setIsCardCollapsed(true)}
                        className={styles.progressionTierCardCollapseArrowButton}
                        title="Collapse this entire layout element"
                    >
                        ▼
                    </button>
                    <span className={styles.progressionTierCardTitleFull}>Tier {tier.tierIndex} Upgrade Target Configuration</span>
                    <button
                        type="button"
                        disabled={isBlockedByLaterTier}
                        onClick={onRemoveTier}
                        className={`${styles.progressionTierCardRemoveButton} ${isBlockedByLaterTier ? styles.progressionTierCardRemoveButtonBlocked : styles.progressionTierCardRemoveButtonActive}`}
                        title={isBlockedByLaterTier ? "Must remove higher tiers first" : "Delete this tier progression"}
                    >
                        ✕ Remove Tier
                    </button>
                </div>
                <div className={styles.progressionTierCardHeaderRight}>
                    <button
                        type="button"
                        disabled={availableResources.length === 0}
                        onClick={() => {
                            const nextResource = availableResources[0];
                            if (!nextResource) return;
                            const updatedCosts: JsonEvolutionCost = {
                                ...(tier.evolutionCosts || {}),
                                [nextResource]: 0
                            };
                            onUpdateTier({ ...tier, evolutionCosts: updatedCosts });
                        }}
                        className={`${styles.progressionTierCardAddCostButton} ${availableResources.length === 0 ? styles.progressionTierCardAddCostButtonDisabled : styles.progressionTierCardAddCostButtonAvailable}`}
                    >
                        + Add Cost Requirement
                    </button>
                    <button
                        type="button"
                        onClick={() => setIsCardCollapsed(true)}
                        className={styles.progressionTierCardDoneButton}
                    >
                        ✓ Done Editing
                    </button>
                </div>
            </div>

            {/* Constraints Matrix */}
            <div className={styles.progressionTierCardConstraintsMatrix}>
                <span className={styles.progressionTierCardConstraintsLabel}>Required Hull/Ship Level for Progression:</span>
                <input
                    type="number"
                    min="1"
                    value={tier.requiredShipLevel ?? ''}
                    onChange={(e) => {
                        const nextTier = { ...tier };
                        if (e.target.value === '') nextTier.requiredShipLevel = 1;
                        else nextTier.requiredShipLevel = Number(e.target.value);
                        onUpdateTier(nextTier);
                    }}
                    placeholder="e.g. 30"
                    className={styles.progressionTierCardLevelInput}
                />
                <div className={styles.progressionTierCardSuffixWrapper}>
                    <span className={styles.progressionTierCardConstraintsLabel}>Hull Name Suffix:</span>
                    <input
                        type="text"
                        value={tier.suffix ?? ''}
                        onChange={(e) => onUpdateTier({ ...tier, suffix: e.target.value })}
                        placeholder="e.g. Kai, 改, MkII (Optional)"
                        className={styles.progressionTierCardSuffixInput}
                    />
                </div>
            </div>

            {/* Resource Requirement Dictionary Map Loop */}
            <div className={styles.progressionTierCardResourcePool}>
                {evolutionCostEntries.map(([resourceType, amount]) => (
                    <div key={resourceType} className={styles.progressionTierCardCostRow}>
                        <select
                            value={resourceType}
                            onChange={(e) => {
                                const newResourceType = e.target.value as keyof JsonEvolutionCost;
                                const currentCosts = { ...(tier.evolutionCosts || {}) };
                                const val = currentCosts[resourceType as keyof JsonEvolutionCost];
                                delete currentCosts[resourceType as keyof JsonEvolutionCost];
                                currentCosts[newResourceType] = val;
                                onUpdateTier({ ...tier, evolutionCosts: currentCosts });
                            }}
                            className={styles.progressionTierCardCostSelect}
                        >
                            {schema.resourceTypes.filter((r: any) => r === resourceType || !selectedResources.includes(r)).map((res: any) => (
                                <option key={res} value={res}>{res}</option>
                            ))}
                        </select>
                        <input
                            type="number"
                            value={amount}
                            onChange={(e) => {
                                const currentCosts = { ...(tier.evolutionCosts || {}) };
                                currentCosts[resourceType as keyof JsonEvolutionCost] = Number(e.target.value);
                                onUpdateTier({ ...tier, evolutionCosts: currentCosts });
                            }}
                            className={styles.progressionTierCardCostInput}
                        />
                        <button
                            type="button"
                            onClick={() => {
                                const currentCosts = { ...(tier.evolutionCosts || {}) };
                                delete currentCosts[resourceType as keyof JsonEvolutionCost];
                                onUpdateTier({ ...tier, evolutionCosts: currentCosts });
                            }}
                            className={styles.progressionTierCardDeleteCostButton}
                        >
                            ✕
                        </button>
                    </div>
                ))}
                {evolutionCostEntries.length === 0 && <span className={styles.progressionTierCardEmptyCostsMessage}>No resource requirements set for this blueprint phase.</span>}
            </div>

            {/* Operational Capabilities Form Container */}
            <div className={styles.progressionTierCardCapabilitiesFormContainer}>
                <OperationalCapabilitiesForm
                    values={{
                        launchYear: computedStatsMatrixValues.launchYear,
                        weight: computedStatsMatrixValues.weight,
                        rarity: computedStatsMatrixValues.rarity,
                        totalFuel: computedStatsMatrixValues.totalFuel,
                        totalAmmo: computedStatsMatrixValues.totalAmmo,
                        airplaneCount: computedStatsMatrixValues.airplaneCount,
                        slotCount: computedStatsMatrixValues.slotCount,
                        speed: computedStatsMatrixValues.speed,
                        range: computedStatsMatrixValues.fireRange || computedStatsMatrixValues.range,
                    }}
                    schema={{
                        speeds: schema.speeds,
                        ranges: schema.ranges,
                    }}
                    onChange={(name: string, value: any) => {
                        const modelKey = name === 'range' ? 'fireRange' : name;
                        updateOverrides(modelKey, value);
                    }}
                />
            </div>

            {/* Matrices Row */}
            <div className={styles.progressionTierCardMatricesRow}>
                <div className={styles.progressionTierCardBaseStatsMatrixContainer}>
                    <BaseStatsMatrix
                        stats={computedStatsMatrixValues || {}}
                        baselineStats={shipData}
                        title={`⚡ Tier ${tier.tierIndex} Base Stats Overrides`}
                        onChange={(name: string, value: any) => updateOverrides(name, value)}
                    />
                </div>

                <div className={styles.progressionTierCardHardpointContainer}>
                    {tier.defaultEquipmentSlots ? (
                        <HardpointLayoutManager
                            slotCount={activeSlotCount}
                            equipmentSlots={tier.defaultEquipmentSlots}
                            equipmentTemplates={schema.equipmentTemplates}
                            allowedEquipmentTypes={tier.allowedEquipmentTypes || shipData.allowedEquipmentTypes}
                            title="🛠️ Tier Loadout Configuration"
                            onSlotChange={(slotIndex: number, equipmentCode: string) => {
                                const currentSlots = tier.defaultEquipmentSlots || [];
                                const filtered = currentSlots.filter((s: any) => s.slotIndex !== slotIndex);

                                const defaultEquipmentSlots = equipmentCode
                                    ? [...filtered, { slotIndex, equipmentCode }].sort((a, b) => a.slotIndex - b.slotIndex)
                                    : filtered;

                                onUpdateTier({ ...tier, defaultEquipmentSlots });
                            }}
                        />
                    ) : (
                        <span className={styles.progressionTierCardInheritedText}>
                            Currently inheriting standard inventory loadout parameters configured on the baseline shell.
                        </span>
                    )}
                    <button
                        type="button"
                        onClick={() => {
                            onUpdateTier({
                                ...tier,
                                defaultEquipmentSlots: tier.defaultEquipmentSlots ? undefined : []
                            });
                        }}
                        className={styles.progressionTierCardCustomizeGearButton}
                    >
                        {tier.defaultEquipmentSlots ? "Reset to Baseline Gear" : "⚙️ Customize Tier Loadout"}
                    </button>
                </div>
            </div>

            {/* Allowed Equipment Framework */}
            <div className={styles.progressionTierCardEquipmentExpansionContainer}>
                <div className={styles.progressionTierCardEquipmentExpansionHeader}>
                    <div className={styles.progressionTierCardEquipmentToggleWrapper}>
                        {isCustomizing && (
                            <button
                                type="button"
                                onClick={() => setIsCollapsed(!isCollapsed)}
                                className={styles.progressionTierCardToggleExpansionButton}
                            >
                                {isCollapsed ? '▶' : '▼'}
                            </button>
                        )}

                        <span className={styles.progressionTierCardExpansionTitle}>
                            🧳 Tier {tier.tierIndex} Permitted Equipment Type Expansion
                            {isCustomizing && isCollapsed && <span className={styles.progressionTierCardActiveOverrideLabel}> (Customized Overrides Active)</span>}
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={toggleCustomization}
                        className={styles.progressionTierCardToggleCustomButton}
                    >
                        {isCustomizing ? "Reset to Baseline Selections" : "⚙️ Customize Slot Categories"}
                    </button>
                </div>

                {isCustomizing ? (
                    !isCollapsed && (
                        <div className={styles.progressionTierCardAllowedManagerWrapper}>
                            <AllowedEquipmentManager
                                title=""
                                equipmentTypes={schema.equipmentTypes}
                                selectedTypes={tier.allowedEquipmentTypes || []}
                                onChange={(updatedTypes: any) => onUpdateTier({ ...tier, allowedEquipmentTypes: updatedTypes })}
                            />
                        </div>
                    )
                ) : (
                    <span className={styles.progressionTierCardMetaText}>
                        Inheriting base hull mounting categories setup.
                    </span>
                )}
            </div>
        </div>
    );
}