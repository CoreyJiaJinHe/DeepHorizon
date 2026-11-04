import React from 'react';
import type { 
  CustomEvolutionDefinition, 
  JsonEvolutionCost, 
} from '@deephorizon/shared';
import { OperationalCapabilitiesForm } from '../OperationalCapabilitiesForm';
import { BaseStatsMatrix } from '../BaseStatsMatrix';
import { HardpointLayoutManager } from '../HardpointLayoutManager';
import { AllowedEquipmentManager } from '../AllowedEquipmentManager';
import styles from '../ProgressionTierCard.module.css';
import type {
  SchemaConfig } from './types'
interface VariantProgressionTierCardProps {
  customEvo: CustomEvolutionDefinition;
  tIdx: number;
  fallbackSlotCount: number;
  isBlockedByLaterTier: boolean;
  shipData: Record<string, any>;
  schema: SchemaConfig;
  onUpdateTier: (updatedTier: CustomEvolutionDefinition) => void;
  onRemoveTier: () => void;
}

export function VariantCardProgressionTierCard({
  customEvo,
  fallbackSlotCount,
  isBlockedByLaterTier,
  shipData,
  schema,
  onUpdateTier,
  onRemoveTier,
}: VariantProgressionTierCardProps) {
  // 1. UI Collapsible / Customization States
  const [isCustomizing, setIsCustomizing] = React.useState(false);
  const [isCollapsed, setIsCollapsed] = React.useState(false);
  const [isCardCollapsed, setIsCardCollapsed] = React.useState(false);

  // 2. High-speed scratchpad ref to prevent stale closures during rapid inputs
  const tierRef = React.useRef(customEvo);
  React.useEffect(() => {
    tierRef.current = customEvo;
  }, [customEvo]);

  // --- Toggle Equipment Category Overrides ---
  const toggleCustomization = () => {
    if (isCustomizing) {
      setIsCustomizing(false);
      setIsCollapsed(false);

      const { allowedEquipmentTypes, ...cleanedEvo } = customEvo;
      onUpdateTier(cleanedEvo);
    } else {
      setIsCustomizing(true);
      setIsCollapsed(false);

      const inheritedSelections = [...(shipData.allowedEquipmentTypes || [])];
      onUpdateTier({
        ...customEvo,
        allowedEquipmentTypes: inheritedSelections,
      });
    }
  };

  // --- Extract Cost Entries Safely from Record Object ---
  const evolutionCostEntries = Object.entries(customEvo.evolutionCosts || {}) as [
    keyof JsonEvolutionCost,
    number
  ][];

  const selectedResources = evolutionCostEntries.map(([res]) => res);
  const availableResources = schema.resourceTypes.filter(
    (res: string) => !selectedResources.includes(res as keyof JsonEvolutionCost)
  );
  const activeSlotCount = customEvo.statOverrides?.slotCount || fallbackSlotCount || 3;

  // --- Core Override Update Engine ---
  const updateOverrides = (key: string, value: any) => {
    const currentEvo = tierRef.current;

    // INTERCEPT: 'launchYear' updates 'toLaunchYear' directly on the variant tier root
    if (key === 'launchYear' || key === 'toLaunchYear') {
      const baselineYear = Number(shipData.launchYear);
      const numericYear = value !== '' && value !== undefined ? Number(value) : undefined;

      const updatedEvo: CustomEvolutionDefinition = {
        ...currentEvo,
        toLaunchYear:
          value === '' || value === undefined || numericYear === baselineYear
            ? undefined
            : numericYear,
      };

      tierRef.current = updatedEvo;
      onUpdateTier(updatedEvo);
      return;
    }

    // Standard Functional Stat Overrides
    const overrides = { ...(currentEvo.statOverrides || {}) };
    const baselineValue = shipData[key];
    const numericValue = value !== '' && value !== undefined ? Number(value) : undefined;

    // Remove if value matches baseline or is cleared
    if (
      value === '' ||
      value === undefined ||
      (numericValue !== undefined && numericValue === Number(baselineValue))
    ) {
      delete overrides[key];
    } else {
      overrides[key] = value;
    }

    const updatedEvo: CustomEvolutionDefinition = {
      ...currentEvo,
      statOverrides: Object.keys(overrides).length > 0 ? overrides : undefined,
    };

    tierRef.current = updatedEvo;
    onUpdateTier(updatedEvo);
  };

  // --- Computed Mirror for Matrix Views ---
  const computedStatsMatrixValues = React.useMemo(() => {
    const currentOverrides = customEvo.statOverrides || {};
    const mirror: Record<string, any> = {};

    Object.keys(shipData).forEach((key) => {
      if (key === 'progressionTiers' || key === 'variants') return;

      mirror[key] =
        typeof currentOverrides[key] === 'number'
          ? currentOverrides[key]
          : shipData[key] ?? 0;
    });

    // Directly bind toLaunchYear for matrix/capabilities form preview
    mirror.launchYear = customEvo.toLaunchYear ?? shipData.launchYear;

    return mirror;
  }, [customEvo.statOverrides, customEvo.toLaunchYear, shipData]);

  // ============================================================================
  // COMPACT CONTEXT VIEW
  // ============================================================================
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
            Tier {customEvo.tierIndex || 1} Configuration{' '}
            {customEvo.requiredShipLevel ? `— Level ${customEvo.requiredShipLevel}` : ''}{' '}
            {customEvo.toSuffix ? `— (${customEvo.toSuffix})` : ''}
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

  // ============================================================================
  // FULL CONFIGURATION VIEW
  // ============================================================================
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
          <span className={styles.progressionTierCardTitleFull}>
            Variant Tier {customEvo.tierIndex || 1} Evolution Target
          </span>
          <button
            type="button"
            disabled={isBlockedByLaterTier}
            onClick={onRemoveTier}
            className={`${styles.progressionTierCardRemoveButton} ${
              isBlockedByLaterTier
                ? styles.progressionTierCardRemoveButtonBlocked
                : styles.progressionTierCardRemoveButtonActive
            }`}
            title={
              isBlockedByLaterTier
                ? 'Must remove higher tiers first'
                : 'Delete this tier progression'
            }
          >
            ✕ Remove Tier
          </button>
        </div>

        <div className={styles.progressionTierCardHeaderRight}>
          <button
            type="button"
            disabled={availableResources.length === 0}
            onClick={() => {
              const nextResource = availableResources[0] as keyof JsonEvolutionCost;
              if (!nextResource) return;

              const updatedCosts: JsonEvolutionCost = {
                ...(customEvo.evolutionCosts || {}),
                [nextResource]: 0,
              };
              onUpdateTier({ ...customEvo, evolutionCosts: updatedCosts });
            }}
            className={`${styles.progressionTierCardAddCostButton} ${
              availableResources.length === 0
                ? styles.progressionTierCardAddCostButtonDisabled
                : styles.progressionTierCardAddCostButtonAvailable
            }`}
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

      {/* Constraints & Variant Identity Metadata Matrix */}
      <div className={styles.progressionTierCardConstraintsMatrix}>
        <span className={styles.progressionTierCardConstraintsLabel}>Required Level:</span>
        <input
          type="number"
          min="1"
          value={customEvo.requiredShipLevel ?? ''}
          onChange={(e) => {
            const level = e.target.value === '' ? undefined : Number(e.target.value);
            onUpdateTier({ ...customEvo, requiredShipLevel: level });
          }}
          placeholder="e.g. 30"
          className={styles.progressionTierCardLevelInput}
        />

        <div className={styles.progressionTierCardSuffixWrapper}>
          <span className={styles.progressionTierCardConstraintsLabel}>Hull Suffix:</span>
          <input
            type="text"
            value={customEvo.toSuffix ?? ''}
            onChange={(e) =>
              onUpdateTier({
                ...customEvo,
                toSuffix: e.target.value || undefined,
              })
            }
            placeholder="e.g. Kai, 改, MkII"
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
                const currentCosts: JsonEvolutionCost = { ...(customEvo.evolutionCosts || {}) };
                const val = currentCosts[resourceType];
                delete currentCosts[resourceType];
                currentCosts[newResourceType] = val;
                onUpdateTier({ ...customEvo, evolutionCosts: currentCosts });
              }}
              className={styles.progressionTierCardCostSelect}
            >
              {schema.resourceTypes
                .filter(
                  (r: any) =>
                    r === resourceType ||
                    !selectedResources.includes(r as keyof JsonEvolutionCost)
                )
                .map((res: any) => (
                  <option key={res} value={res}>
                    {res}
                  </option>
                ))}
            </select>

            <input
              type="number"
              value={amount}
              onChange={(e) => {
                const currentCosts: JsonEvolutionCost = { ...(customEvo.evolutionCosts || {}) };
                currentCosts[resourceType] = Number(e.target.value);
                onUpdateTier({ ...customEvo, evolutionCosts: currentCosts });
              }}
              className={styles.progressionTierCardCostInput}
            />

            <button
              type="button"
              onClick={() => {
                const currentCosts: JsonEvolutionCost = { ...(customEvo.evolutionCosts || {}) };
                delete currentCosts[resourceType];
                onUpdateTier({
                  ...customEvo,
                  evolutionCosts:
                    Object.keys(currentCosts).length > 0 ? currentCosts : undefined,
                });
              }}
              className={styles.progressionTierCardDeleteCostButton}
            >
              ✕
            </button>
          </div>
        ))}
        {evolutionCostEntries.length === 0 && (
          <span className={styles.progressionTierCardEmptyCostsMessage}>
            No resource requirements set for this variant evolution step.
          </span>
        )}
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
            aircraftCount: computedStatsMatrixValues.aircraftCount,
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
            title={`⚡ Variant Tier ${customEvo.tierIndex || 1} Base Stats Overrides`}
            onChange={(name: string, value: any) => updateOverrides(name, value)}
          />
        </div>

        <div className={styles.progressionTierCardHardpointContainer}>
          {customEvo.defaultEquipmentSlots ? (
            <HardpointLayoutManager
              slotCount={activeSlotCount}
              equipmentSlots={customEvo.defaultEquipmentSlots}
              equipmentTemplates={schema.equipmentTemplates}
              allowedEquipmentTypes={
                customEvo.allowedEquipmentTypes || shipData.allowedEquipmentTypes
              }
              title="🛠️ Variant Tier Loadout Configuration"
              onSlotChange={(slotIndex: number, equipmentCode: string) => {
                const currentSlots = customEvo.defaultEquipmentSlots || [];
                const filtered = currentSlots.filter((s: any) => s.slotIndex !== slotIndex);

                const defaultEquipmentSlots = equipmentCode
                  ? [...filtered, { slotIndex, equipmentCode }].sort(
                      (a, b) => a.slotIndex - b.slotIndex
                    )
                  : filtered;

                onUpdateTier({ ...customEvo, defaultEquipmentSlots });
              }}
            />
          ) : (
            <span className={styles.progressionTierCardInheritedText}>
              Currently inheriting standard loadout parameters from variant baseline.
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              onUpdateTier({
                ...customEvo,
                defaultEquipmentSlots: customEvo.defaultEquipmentSlots ? undefined : [],
              });
            }}
            className={styles.progressionTierCardCustomizeGearButton}
          >
            {customEvo.defaultEquipmentSlots
              ? 'Reset to Baseline Gear'
              : '⚙️ Customize Variant Loadout'}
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
              🧳 Variant Tier Permitted Equipment Type Expansion
              {isCustomizing && isCollapsed && (
                <span className={styles.progressionTierCardActiveOverrideLabel}>
                  {' '}
                  (Customized Overrides Active)
                </span>
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={toggleCustomization}
            className={styles.progressionTierCardToggleCustomButton}
          >
            {isCustomizing ? 'Reset to Baseline Selections' : '⚙️ Customize Slot Categories'}
          </button>
        </div>

        {isCustomizing ? (
          !isCollapsed && (
            <div className={styles.progressionTierCardAllowedManagerWrapper}>
              <AllowedEquipmentManager
                title=""
                equipmentTypes={schema.equipmentTypes}
                selectedTypes={customEvo.allowedEquipmentTypes || []}
                onChange={(updatedTypes: any) =>
                  onUpdateTier({ ...customEvo, allowedEquipmentTypes: updatedTypes })
                }
              />
            </div>
          )
        ) : (
          <span className={styles.progressionTierCardMetaText}>
            Inheriting variant baseline mounting categories.
          </span>
        )}
      </div>
    </div>
  );
}