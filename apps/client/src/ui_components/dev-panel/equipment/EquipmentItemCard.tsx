import { useState } from 'react';
import { BaseStatsMatrix } from './BaseStatsMatrix';
import { EquipmentItemUpgradeLevelRow } from './EquipmentItemUpgradeLevelRow'

import { CORE_RESOURCES } from "@deephorizon/shared"
import styles from './EquipmentItemCard.module.css';
// Global Registry definitions for all permissible attributes
const CORE_RECIPE_RESOURCES = CORE_RESOURCES

import { type EquipmentData, type EquipmentUpgradeTier, type EquipmentFamilyData, type SchemaConfig } from './types'


interface EquipmentItemCardProps {
    equipment: EquipmentData;
    equipmentFamily: EquipmentFamilyData; // Replaced 'any' with explicit Version 2 type
    schema: SchemaConfig;                  // Replaced 'any' with explicit Version 2 type
    vIdx: number;
    onUpdateEquipment: (fields: Partial<EquipmentData>) => void;
    onRemoveEquipment: () => void;
}

export function EquipmentItemCard({ equipment, vIdx, equipmentFamily, schema, onUpdateEquipment, onRemoveEquipment }: EquipmentItemCardProps) {
    const currentUpgradesList: EquipmentUpgradeTier[] = equipment.upgrades || [];
    const [minimizedCard, setMinimizedCard] = useState<boolean>(false);
    const [showOverrides, setShowOverrides] = useState<boolean>(false);

    const handleLocalFieldChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value, type } = e.target;
        // Process the value: force lower-case if it's the "code" field
        let processedValue: string | number = type === 'number' ? Number(value) : value;
        if (name === 'code' && typeof processedValue === 'string') {
            processedValue = processedValue
                .replace(/\s+/g, '_') // Replaces one or more consecutive spaces with a single underscore
                .toLowerCase();
        }
        onUpdateEquipment({ [name]: type === 'number' ? Number(value) : value });
    };

    const handleRecipeChange = (resourceKey: string, val: number) => {
        // Aligned to Version 2 generic Record dictionary baseline initialization
        const baseRecipe = equipment.recipe || {};
        onUpdateEquipment({
            recipe: { ...baseRecipe, [resourceKey]: val }
        });
    };

    const handleAddUpgradeTier = () => {
        onUpdateEquipment({
            upgrades: [...currentUpgradesList, { levels: '1-10', costs: {}, stats: {}, fodderCosts: {} }]
        });
    };

    const handleUpdateTierValue = (
        uIdx: number,
        mapKey: 'costs' | 'stats' | 'fodderCosts',
        nestedKey: string,
        value: number
    ) => {
        const updatedUpgrades = currentUpgradesList.map((upg: any, i: number) => {
            if (i === uIdx) {
                const nestedMap = { ...(upg[mapKey] || {}) };
                if (value === 0 || isNaN(value)) {
                    delete nestedMap[nestedKey];
                } else {
                    nestedMap[nestedKey] = value;
                }
                return { ...upg, [mapKey]: nestedMap };
            }
            return upg;
        });
        onUpdateEquipment({ upgrades: updatedUpgrades });
    };

    const handleRemoveCustomFieldFromTier = (
        uIdx: number,
        type: 'costs' | 'stats' | 'fodderCosts',
        targetKey: string
    ) => {
        const updatedUpgrades = currentUpgradesList.map((upg: any, i) => {
            if (i === uIdx) {
                const nestedMap = { ...(upg[type] || {}) };
                delete nestedMap[targetKey];
                return { ...upg, [type]: nestedMap };
            }
            return upg;
        });
        onUpdateEquipment({ upgrades: updatedUpgrades });
    };

    return (
        <div className={styles.equipmentItemCardRoot}>
            <div className={styles.equipmentItemCardHeader}>
                <span
                    onClick={() => setMinimizedCard(!minimizedCard)}
                    className={styles.equipmentItemCardTitleToggle}
                >
                    {minimizedCard ? '▶' : '▼'} 📦 Item #{vIdx + 1} {equipment.name ? `— ${equipment.name}` : ''}
                </span>

                <button
                    type="button"
                    onClick={onRemoveEquipment}
                    className={styles.equipmentItemCardRemoveBtn}
                >
                    Remove Item
                </button>
            </div>

            {!minimizedCard && (
                <>
                    <div className={styles.equipmentItemCardGridTwoCol}>
                        <label>
                            <span className={styles.equipmentItemCardLabelSpan}>Sub-Code String:</span>
                            <input
                                type="text"
                                name="code"
                                value={(equipment.code || '').replace(/\s+/g, '_').toLowerCase()}
                                onChange={handleLocalFieldChange}
                                placeholder="twin"
                                className={`${styles.equipmentItemCardFieldBase} ${styles.equipmentItemCardInput}`}
                                style={{ textTransform: 'lowercase' }}
                            />
                        </label>
                        <label>
                            <span className={styles.equipmentItemCardLabelSpan}>Display Title:</span>
                            <input
                                type="text"
                                name="name"
                                value={equipment.name || ''}
                                onChange={handleLocalFieldChange}
                                placeholder="The text that appears in-game"
                                className={`${styles.equipmentItemCardFieldBase} ${styles.equipmentItemCardInput}`}
                            />
                        </label>
                    </div>

                    <label>
                        <span className={styles.equipmentItemCardLabelSpan}>Description:</span>
                        <textarea
                            name="description"
                            value={equipment.description || ''}
                            onChange={handleLocalFieldChange}
                            className={`${styles.equipmentItemCardFieldBase} ${styles.equipmentItemCardTextarea}`}
                        />
                    </label>

                    {/* Compact Core Metadata Grid with Permanent Service Year */}
                    <div className={styles.equipmentItemCardMetaRow}>
                        <label className={styles.equipmentItemCardFlexColLabel}>
                            <span className={styles.equipmentItemCardLabelSpan}>Rarity:</span>
                            <select
                                name="rarity"
                                value={equipment.rarity || 1}
                                onChange={handleLocalFieldChange}
                                className={`${styles.equipmentItemCardFieldBase} ${styles.equipmentItemCardSelect} ${styles.equipmentItemCardWidth90}`}
                            >
                                {[1, 2, 3, 4, 5, 6].map(num => (
                                    <option key={num} value={num}>{num}★</option>
                                ))}
                            </select>
                        </label>

                        <label className={styles.equipmentItemCardFlexColLabel}>
                            <span className={styles.equipmentItemCardLabelSpan}>Variant Year Override:</span>
                            <input
                                type="number"
                                name="serviceYear"
                                value={equipment.serviceYear ?? ''}
                                onChange={handleLocalFieldChange}
                                placeholder={equipmentFamily.serviceYear ? `${equipmentFamily.serviceYear}` : "1900"}
                                className={`${styles.equipmentItemCardFieldBase} ${styles.equipmentItemCardInput} ${styles.equipmentItemCardWidth130}`}
                            />
                        </label>

                        <label className={styles.equipmentItemCardFlexAlignLabel}>
                            <input
                                type="checkbox"
                                name="isCraftable"
                                checked={equipment.isCraftable ?? true}
                                onChange={(e) => onUpdateEquipment({ isCraftable: e.target.checked })}
                            />
                            <span className={styles.equipmentItemCardLabelSpan}>Craftable</span>
                        </label>

                        <label className={styles.equipmentItemCardFlexAlignLabel}>
                            <input
                                type="checkbox"
                                name="isAbyssalGear"
                                checked={equipment.isAbyssalGear ?? false}
                                onChange={(e) => onUpdateEquipment({ isAbyssalGear: e.target.checked })}
                            />
                            <span className={`${styles.equipmentItemCardLabelSpan} ${styles.equipmentItemCardAbyssalText}`}>Abyssal Variant</span>
                        </label>

                        <button
                            type="button"
                            onClick={() => setShowOverrides(!showOverrides)}
                            className={styles.equipmentItemCardToggleOverridesBtn}
                        >
                            {showOverrides ? 'Hide Advanced Overrides ▲' : 'Show Advanced Overrides ▼'}
                        </button>
                    </div>

                    {/* Collapsible Advanced V2 Overrides Panel */}
                    {showOverrides && (
                        <div className={styles.equipmentItemCardOverridesPanel}>
                            <h6 className={styles.equipmentItemCardOverridesTitle}>Item-Level Structural Overrides</h6>

                            <div className={styles.equipmentItemCardFlexWrapGroup}>
                                <label className={styles.equipmentItemCardFlexColLabel}>
                                    <span className={styles.equipmentItemCardPanelLabelSpan}>Type:</span>
                                    <select
                                        name="type"
                                        value={equipment.type || ''}
                                        onChange={handleLocalFieldChange}
                                        className={`${styles.equipmentItemCardFieldBase} ${styles.equipmentItemCardSelectCompact}`}
                                    >
                                        <option value="">Family default ({equipmentFamily.type || 'None'})</option>
                                        {schema.equipmentTypes.map(t => (
                                            <option key={t} value={t}>{t}</option>
                                        ))}
                                    </select>
                                </label>

                                <label className={styles.equipmentItemCardFlexColLabel}>
                                    <span className={styles.equipmentItemCardPanelLabelSpan}>Behavior Key:</span>
                                    <select
                                        name="behaviorKey"
                                        value={equipment.behaviorKey || ''}
                                        onChange={handleLocalFieldChange}
                                        className={`${styles.equipmentItemCardFieldBase} ${styles.equipmentItemCardSelectCompact}`}
                                    >
                                        <option value="">Family default ({equipmentFamily.behaviorKey || 'none'})</option>
                                        {schema.equipBehaviorKeyTypes.map(bk => (
                                            <option key={bk} value={bk}>{bk}</option>
                                        ))}
                                    </select>
                                </label>

                                <label className={styles.equipmentItemCardFlexColLabel}>
                                    <span className={styles.equipmentItemCardPanelLabelSpan}>Nationality:</span>
                                    <select
                                        name="nationality"
                                        value={equipment.nationality || ''}
                                        onChange={handleLocalFieldChange}
                                        className={`${styles.equipmentItemCardFieldBase} ${styles.equipmentItemCardSelectCompact}`}
                                    >
                                        <option value="">Family default ({equipmentFamily.nationality || 'Unknown'})</option>
                                        {schema.nationalities.map(nat => (
                                            <option key={nat} value={nat}>{nat}</option>
                                        ))}
                                    </select>
                                </label>

                                <label className={styles.equipmentItemCardFlexColLabel}>
                                    <span className={styles.equipmentItemCardPanelLabelSpan}>Max Upgrade Lvl:</span>
                                    <input
                                        type="number"
                                        name="maxUpgradeLevel"
                                        value={equipment.maxUpgradeLevel ?? ''}
                                        onChange={handleLocalFieldChange}
                                        placeholder="Default"
                                        className={`${styles.equipmentItemCardFieldBase} ${styles.equipmentItemCardInputCompact}`}
                                    />
                                </label>

                                <label className={styles.equipmentItemCardFlexColLabel}>
                                    <span className={styles.equipmentItemCardPanelLabelSpan}>Stat Multiplier:</span>
                                    <input
                                        type="number"
                                        step="0.01"
                                        name="statMultiplierPerLevel"
                                        value={equipment.statMultiplierPerLevel ?? ''}
                                        onChange={handleLocalFieldChange}
                                        placeholder="1.00"
                                        className={`${styles.equipmentItemCardFieldBase} ${styles.equipmentItemCardInputCompact}`}
                                    />
                                </label>
                            </div>
                        </div>
                    )}

                    {/* BaseStatsMatrix Link with record conversion cast mapping string indexing capability */}
                    <BaseStatsMatrix
                        title="Base Stats Matrix Configuration"
                        stats={equipment.stats}
                        onChange={(statKey, val) => onUpdateEquipment({ stats: { ...equipment.stats, [statKey]: val } })}
                    />

                    {/* Recipe Production Cost Framework Layout Matrix */}
                    {/* CONDITIONAL RECIPE BLOCK: Entirely hidden if item is not craftable */}
                    {/* CONDITIONAL PRODUCTION BLUEPRINT RECIPE - ONLY VISIBLE IF CRAFTABLE */}
                    {equipment.isCraftable && (
                        <div className={styles.equipmentItemCardRecipePanel}>
                            <h5 className={styles.equipmentItemCardRecipeTitle}>💰 Production Blueprint Cost Recipe</h5>
                            <div className={styles.equipmentItemCardRecipeGrid}>
                                {CORE_RECIPE_RESOURCES.map((res: string) => (
                                    <label key={res} className={styles.equipmentItemCardRecipeLabel}>
                                        <span className={styles.equipmentItemCardRecipeSpan}>{res.replace('_', ' ')}:</span>
                                        <input
                                            type="number"
                                            value={equipment.recipe ? (equipment.recipe[res] ?? 0) : 0}
                                            onChange={(e) => handleRecipeChange(res, Number(e.target.value))}
                                            className={`${styles.equipmentItemCardFieldBase} ${styles.equipmentItemCardInput} ${styles.equipmentItemCardRecipeInput}`}
                                        />
                                    </label>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* COMPLETELY EXPOSED ALL STATS & ALL RESOURCES UPGRADE TIERS SCALING CONFIGURATION */}
                    {/* UPGRADE TIERS - ALL STATS AND RESOURCES */}
                    <div className={styles.equipmentItemCardProgressionHeaderGroup}>
                        <div className={styles.equipmentItemCardProgressionHeaderRow}>
                            <h5 className={styles.equipmentItemCardProgressionTitle}>Upgrades Linear Progression Levels</h5>
                            <button
                                type="button"
                                onClick={handleAddUpgradeTier}
                                className={styles.equipmentItemCardAddTierBtn}
                            >
                                + Upgrade Tier
                            </button>
                        </div>

                        {currentUpgradesList.map((upg: any, uIdx: number) => (
                            <EquipmentItemUpgradeLevelRow
                                key={uIdx}
                                uIdx={uIdx}
                                upg={upg}
                                currentUpgradesList={currentUpgradesList}
                                equipmentFamily={equipmentFamily} // Safely forwards the optional/override properties down
                                schema={schema}
                                onUpdateEquipment={onUpdateEquipment}
                                handleUpdateTierValue={handleUpdateTierValue}
                                handleRemoveCustomFieldFromTier={handleRemoveCustomFieldFromTier}
                            />
                        ))}
                    </div>
                </>
            )}
        </div>
    );
};