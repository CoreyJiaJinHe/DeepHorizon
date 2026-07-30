import { useState } from 'react';
import { AllowedEquipmentManager } from './AllowedEquipmentManager';
import { HardpointLayoutManager } from './HardpointLayoutManager';
import { CustomEvolutionManager } from './CustomEvolutionManager';

import { VariantCardHeader } from './variant/VariantCardHeader';
import { VariantCardConstraintPanel } from './variant/VariantCardConstraintPanel';
import { VariantCardExtensionToggles } from './variant/VariantCardExtensionToggles';
import { VariantCardSubNavbar } from './variant/VariantCardSubNavbar';
import { VariantCardStatsViewport } from './variant/VariantCardStatsViewport';
import { VariantCardProgressionViewport } from './variant/VariantCardProgressionViewport';

import type { SchemaConfig, VariantProps } from '../types';
import styles from './VariantCard.module.css';

interface VariantCardProps {
  variant: VariantProps;
  vIdx: number;
  shipData: any;
  schema: SchemaConfig;
  onUpdateVariant: (updatedFields: Partial<VariantProps>) => void;
  onRemoveVariant: () => void;
  onToggleDisabledTier: (tierIndex: number) => void;
  onToggleOverrideType: (
    type: 'stats' | 'allowedEquipmentTypes' | 'equipment' | 'variantEvolutions' | 'customEvolutions'
  ) => void;
}

export function VariantCard({
  variant,
  vIdx,
  shipData,
  schema,
  onUpdateVariant,
  onRemoveVariant,
  onToggleDisabledTier,
  onToggleOverrideType,
}: VariantCardProps) {
  const [activeTab, setActiveTab] = useState<string>('');
  const [isEditing, setIsEditing] = useState<boolean>(false);

  // Compute active extensions for navigation
  const activeTabsList = [
    { id: 'stats', label: 'Stats Overrides', active: !!variant.hasStats },
    { id: 'tags', label: 'Allowed Equipment Tags', active: !!variant.hasAllowedEquipmentTypes },
    { id: 'equipment', label: 'Custom Default Loadout', active: !!variant.hasEquipment },
    { id: 'progression', label: 'Custom Progression Tiers', active: !!variant.hasVariantEvolutions },
    { id: 'customEvolutions', label: 'Custom Evolution', active: !!variant.hasCustomEvolutions },
  ].filter((tab) => tab.active);

  // Auto-focus dynamic fallback tab if current active selection gets removed
  if (activeTabsList.length > 0 && !activeTabsList.some((t) => t.id === activeTab)) {
    setActiveTab(activeTabsList[0].id);
  }

  const handleSlotChange = (slotIndex: number, equipmentCode: string) => {
    const currentSlots = variant.defaultEquipmentSlots || [];
    const filtered = currentSlots.filter((s) => s.slotIndex !== slotIndex);
    const updatedSlots = equipmentCode
      ? [...filtered, { slotIndex, equipmentCode }].sort((a, b) => a.slotIndex - b.slotIndex)
      : filtered;
    onUpdateVariant({ defaultEquipmentSlots: updatedSlots });
  };

  return (
    <div className={styles.variantCardRoot}>
      <VariantCardHeader
        variant={variant}
        isEditing={isEditing}
        onToggleEdit={() => setIsEditing(!isEditing)}
        onUpdateVariant={onUpdateVariant}
        onRemoveVariant={onRemoveVariant}
      />

      {isEditing && (
        <>
          <VariantCardConstraintPanel
            vIdx={vIdx}
            shipData={shipData}
            disabledTiers={variant.disabledTiers}
            onToggleDisabledTier={onToggleDisabledTier}
          />

          <VariantCardExtensionToggles
            variant={variant}
            onToggleOverrideType={onToggleOverrideType}
          />

          {activeTabsList.length > 0 && (
            <VariantCardSubNavbar
              tabs={activeTabsList}
              activeTab={activeTab}
              onSelectTab={setActiveTab}
            />
          )}

          {activeTabsList.length > 0 && (
            <div className={styles.variantCardViewportFrame}>
              {/* Stat Block Overrides */}
              {activeTab === 'stats' && variant.hasStats && (
                <VariantCardStatsViewport
                  variant={variant}
                  shipData={shipData}
                  onUpdateVariant={onUpdateVariant}
                />
              )}

              {/* Tag Overrides */}
              {activeTab === 'tags' && variant.hasAllowedEquipmentTypes && (
                <div className={`${styles.variantCardMatrixContainer} ${styles.variantCardMatrixTags}`}>
                  <AllowedEquipmentManager
                    title="🧳 Variant Allowed Equipment Categories (Tag Filter Matrix Override)"
                    equipmentTypes={schema.equipmentTypes}
                    selectedTypes={variant.allowedEquipmentTypes || shipData.allowedEquipmentTypes || []}
                    onChange={(updatedTags: any) => onUpdateVariant({ allowedEquipmentTypes: updatedTags })}
                  />
                </div>
              )}

              {/* Equipment Loadout Overrides */}
              {activeTab === 'equipment' && variant.hasEquipment && variant.defaultEquipmentSlots && (
                <div className={`${styles.variantCardMatrixContainer} ${styles.variantCardMatrixEquipment}`}>
                  <HardpointLayoutManager
                    title="🛠️ Variant Specific Equipment Override Target Slots"
                    slotCount={shipData.slotCount}
                    equipmentSlots={variant.defaultEquipmentSlots}
                    allowedEquipmentTypes={variant.allowedEquipmentTypes || shipData.allowedEquipmentTypes}
                    equipmentTemplates={schema.equipmentTemplates}
                    onSlotChange={handleSlotChange}
                  />
                </div>
              )}

              {/* Progression Tiers */}
              {activeTab === 'progression' && variant.hasVariantEvolutions && (
                <VariantCardProgressionViewport
                  variant={variant}
                  shipData={shipData}
                  schema={schema}
                  onUpdateVariant={onUpdateVariant}
                />
              )}

              {/* Custom Evolution Path Manager */}
              {activeTab === 'customEvolutions' && variant.hasCustomEvolutions && variant.customEvolutions && (
                <CustomEvolutionManager
                  title="Cross Class Mutation Paths (Variant Level Custom Evolution)"
                  buttonText="+ Append Variant Fork Edge"
                  customEvolutions={variant.customEvolutions!}
                  schema={schema}
                  onChange={(updatedEvos: any) => onUpdateVariant({ customEvolutions: updatedEvos })}
                />
              )}
            </div>
          )}

          {activeTabsList.length === 0 && (
            <div className={styles.variantCardEmptyExtensionsNotice}>
              No Blueprint extensions enabled yet. Activate modules above to build custom overrides.
            </div>
          )}
        </>
      )}
    </div>
  );
}