import { useState } from 'react';
import { BaseStatsMatrix } from './BaseStatsMatrix';
import { EquipmentItemUpgradeLevelRow } from './EquipmentItemUpgradeLevelRow'

import {
    CORE_RESOURCES,
    type EquipmentData,
    type EquipmentFamilyData,
    type UpgradeTierRequirement,
    type StatMilestone,
    type ResourceTypeKey,
    type ResourceCostsMap,
    type EquipmentStatsMap,
    type EquipmentStatKey
 } from "@deephorizon/shared"
import styles from './EquipmentItemCard.module.css';

// Global Registry definitions for all permissible attributes
const CORE_RECIPE_RESOURCES = CORE_RESOURCES

import {
    type SchemaConfig,
} from '../types';


interface EquipmentItemCardProps {
    equipment: EquipmentData;
    equipmentFamily: EquipmentFamilyData; // Replaced 'any' with explicit Version 2 type
    schema: SchemaConfig;                  // Replaced 'any' with explicit Version 2 type
    vIdx: number;
    onUpdateEquipment: (fields: Partial<EquipmentData>) => void;
    onRemoveEquipment: () => void;
}

export function EquipmentItemCard({ equipment, vIdx, equipmentFamily, schema, onUpdateEquipment, onRemoveEquipment }: EquipmentItemCardProps) {
    const currentUpgradeTiers: UpgradeTierRequirement[] = equipment.upgradeTiers || [];
    const currentStatMilestones: StatMilestone[] = equipment.statMilestones || [];
    const currentFodderCosts: FodderCostRequirement[] = equipment.fodderCosts || [];

    const [minimizedCard, setMinimizedCard] = useState<boolean>(false);
    const [showOverrides, setShowOverrides] = useState<boolean>(false);
    // console.log(equipment)
    const handleLocalFieldChange = (
        e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
    ) => {
        const { name, value, type } = e.target;
        // Process the value: force lower-case if it's the "code" field
        let processedValue: string | number = type === 'number' ? Number(value) : value;
        if (name === 'code' && typeof processedValue === 'string') {
            processedValue = processedValue
                .replace(/\s+/g, '_') // Replaces one or more consecutive spaces with a single underscore
                .toLowerCase();
        }
        onUpdateEquipment({ [name]: processedValue });
    };

    // Helper to retrieve recipe cost amount for a given resource from recipeCosts array
    const getRecipeAmount = (resType: ResourceTypeKey): number => {
        return equipment.recipeCosts?.[resType] ?? 0;
    };

    // Aligned to DB-aligned recipeCosts: ResourceCostsMap schema
    const handleRecipeChange = (resourceKey: ResourceTypeKey, val: number) => {
        const updatedCosts: ResourceCostsMap = { ...equipment.recipeCosts };
        if (val > 0 && !isNaN(val)) {
            updatedCosts[resourceKey] = val;
        } else {
            delete updatedCosts[resourceKey];
        }

        onUpdateEquipment({ recipeCosts: updatedCosts });
    };
    // --- UPGRADE TIERS HANDLERS ---
    const handleAddUpgradeTier = () => {
        const lastTier = currentUpgradeTiers[currentUpgradeTiers.length - 1];
        const fromLevel = lastTier ? lastTier.toLevel : 0;
        const toLevel = fromLevel + 1;

        onUpdateEquipment({
            upgradeTiers: [
                ...currentUpgradeTiers,
                { fromLevel, toLevel, resourceCosts: {} }
            ]
        });
    };

    const handleUpdateUpgradeTier = (uIdx: number, updatedTier: UpgradeTierRequirement) => {
        const updated = currentUpgradeTiers.map((tier, i) => (i === uIdx ? updatedTier : tier));
        onUpdateEquipment({ upgradeTiers: updated });
    };

    const handleRemoveUpgradeTier = (uIdx: number) => {
        const updated = currentUpgradeTiers.filter((_, i) => i !== uIdx);
        onUpdateEquipment({ upgradeTiers: updated });
    };

    // --- STAT MILESTONE HANDLERS ---
    const handleAddStatMilestone = () => {
        const current = equipment.statMilestones || [];
        const lastLevel = current[current.length - 1]?.level ?? 0;
        onUpdateEquipment({
            statMilestones: [...current, { level: lastLevel + 5, stats: {} }]
        });
    };

    const handleUpdateStatMilestone = (mIdx: number, updatedMilestone: StatMilestone) => {
        const updated = (equipment.statMilestones || []).map((m, i) => (i === mIdx ? updatedMilestone : m));
        onUpdateEquipment({ statMilestones: updated });
    };

    const handleRemoveStatMilestone = (mIdx: number) => {
        const updated = (equipment.statMilestones || []).filter((_, i) => i !== mIdx);
        onUpdateEquipment({ statMilestones: updated });
    };

    // --- FODDER COSTS HANDLER ---
    const handleUpdateFodderCosts = (updatedFodderCosts: FodderCostRequirement[]) => {
        onUpdateEquipment({ fodderCosts: updatedFodderCosts });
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
                        stats={equipment.baseStats || {}}
                        onChange={(statKey, val) =>
                            onUpdateEquipment({
                                baseStats: { ...equipment.baseStats, [statKey]: val }
                            })
                        }
                        onBatchChange={(newBaseStats) =>
                            onUpdateEquipment({
                                baseStats: newBaseStats
                            })
                        }
                        baselineStats={equipment.baseStats || {}}
                    />

                    {/* Recipe Production Cost Framework Layout Matrix */}
                    {/* CONDITIONAL RECIPE BLOCK: Entirely hidden if item is not craftable */}
                    {/* CONDITIONAL PRODUCTION BLUEPRINT RECIPE - ONLY VISIBLE IF CRAFTABLE */}
                    {equipment.isCraftable && (
                        <div className={styles.equipmentItemCardRecipePanel}>
                            <h5 className={styles.equipmentItemCardRecipeTitle}>💰 Production Blueprint Cost Recipe</h5>
                            <div className={styles.equipmentItemCardRecipeGrid}>
                                {CORE_RECIPE_RESOURCES.map((res) => {
                                    // Narrow the resource key to the shared union type
                                    const resourceKey = res as ResourceTypeKey;

                                    return (
                                        <label key={resourceKey} className={styles.equipmentItemCardRecipeLabel}>
                                            <span className={styles.equipmentItemCardRecipeSpan}>
                                                {resourceKey.replace('_', ' ')}:
                                            </span>
                                            <input
                                                type="number"
                                                value={getRecipeAmount(resourceKey)}
                                                onChange={(e) => handleRecipeChange(resourceKey, Number(e.target.value))}
                                                className={`${styles.equipmentItemCardFieldBase} ${styles.equipmentItemCardInput} ${styles.equipmentItemCardRecipeInput}`}
                                            />
                                        </label>
                                    );
                                })}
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

                        {currentUpgradeTiers.map((upg, uIdx) => (
                            <EquipmentItemUpgradeLevelRow
                                upg={upg}
                                onUpdateTier={(updatedTier) => handleUpdateUpgradeTier(uIdx, updatedTier)}
                                onRemoveTier={() => handleRemoveUpgradeTier(uIdx)}
                            />
                        ))}
                    </div>
                    {/* FODDER COSTS SECTION */}
                    <FodderCostsManager
                        fodderCosts={currentFodderCosts}
                        schema={schema}
                        equipmentFamily={equipmentFamily}
                        onUpdateFodderCosts={handleUpdateFodderCosts}
                    />
                    <div className={styles.equipmentItemCardProgressionHeaderGroup}>
                        <div className={styles.equipmentItemCardProgressionHeaderRow}>
                            <h5 className={styles.equipmentItemCardProgressionTitle}>Stat Milestones</h5>
                            <button type="button" onClick={handleAddStatMilestone} className={styles.equipmentItemCardAddTierBtn}>
                                + Stat Milestone
                            </button>
                        </div>

                        {(currentStatMilestones || []).map((_milestone, mIdx) => (
                            <EquipmentItemStatMilestoneRow
                                key={mIdx}
                                mIdx={mIdx}
                                milestone={_milestone}
                                onUpdateMilestone={handleUpdateStatMilestone}
                                onRemoveMilestone={handleRemoveStatMilestone}
                            />
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}
import type { FodderCostRequirement } from '@deephorizon/shared';
import { FodderBlueprintTemplateBrowser } from './FodderBlueprintTemplateBrowser';

interface FodderCostsManagerProps {
    fodderCosts: FodderCostRequirement[];
    schema: SchemaConfig;
    equipmentFamily: EquipmentFamilyData;
    onUpdateFodderCosts: (updatedFodderCosts: FodderCostRequirement[]) => void;
}

export function FodderCostsManager({
    fodderCosts,
    schema,
    equipmentFamily,
    onUpdateFodderCosts,
}: FodderCostsManagerProps) {
    // Minimize state for the entire section
    const [minimized, setMinimized] = useState(false);

    // Localized state per row for manual text input mode
    const [manualModes, setManualModes] = useState<Record<number, boolean>>({});

    // Modal state for template browsing
    const [activeModalIndex, setActiveModalIndex] = useState<number | null>(null);

    // Helper to clamp values strictly between 1 and 10
    const clampLevel = (val: number): number => {
        if (isNaN(val)) return 1;
        return Math.min(10, Math.max(1, val));
    };

    const handleUpdateItem = (index: number, updatedItem: FodderCostRequirement) => {
        const nextList = [...fodderCosts];
        nextList[index] = updatedItem;
        onUpdateFodderCosts(nextList);
    };

    const handleRemoveItem = (index: number) => {
        // Clean up any manual mode flag tracked for this index
        setManualModes((prev) => {
            const next = { ...prev };
            delete next[index];
            return next;
        });
        onUpdateFodderCosts(fodderCosts.filter((_, i) => i !== index));
    };

    const handleAddItem = (initialCode = '') => {
        onUpdateFodderCosts([
            ...fodderCosts,
            {
                fromLevel: 1,
                toLevel: 1,
                fodderEquipmentTemplateCode: initialCode,
                quantity: 1,
            },
        ]);
    };

    const toggleManualMode = (index: number, enabled: boolean) => {
        setManualModes((prev) => ({ ...prev, [index]: enabled }));
    };

    // // Convert active fodder costs array to an object format compatible with FodderBlueprintTemplateBrowser
    // const currentFodderObject = fodderCosts.reduce<Record<string, number>>((acc, item) => {
    //     if (item.fodderEquipmentTemplateCode) {
    //         acc[item.fodderEquipmentTemplateCode] = item.quantity;
    //     }
    //     return acc;
    // }, {});

    return (
        <div style={{ background: '#16192b', padding: '12px', borderRadius: '4px', marginTop: '16px' }}>
            {/* Header section with toggle control */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: minimized ? '0px' : '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span 
                        onClick={() => setMinimized(!minimized)} 
                        style={{ cursor: 'pointer', userSelect: 'none', color: '#e2e8f0', fontSize: '11px' }}
                    >
                        {minimized ? '▶' : '▼'}
                    </span>
                    <h4 style={{ margin: 0, color: '#e2e8f0', fontSize: '13px' }}>Gear Fodder Requirements</h4>
                </div>

                <button
                    type="button"
                    onClick={() => handleAddItem('')}
                    style={{ background: '#2b6cb0', color: '#fff', border: 'none', padding: '4px 8px', fontSize: '11px', borderRadius: '3px', cursor: 'pointer' }}
                >
                    + Add Fodder Cost
                </button>
            </div>

            {/* Collapsible Content Area */}
            {!minimized && (
                <>
                    {fodderCosts.map((item, idx) => {
                        const isManual = !!manualModes[idx];

                        return (
                            <div key={idx} style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '8px', background: '#2d3748', padding: '6px', borderRadius: '3px' }}>
                                <span style={{ fontSize: '11px', color: '#a0aec0' }}>Levels:</span>
                                <input
                                    type="number"
                                    placeholder="From"
                                    value={item.fromLevel ?? ''}
                                    onChange={(e) => handleUpdateItem(idx, { ...item, fromLevel: clampLevel(Number(e.target.value)) })}
                                    style={{ width: '45px', background: '#1a202c', color: '#fff', border: '1px solid #4a5568', padding: '2px', fontSize: '11px' }}
                                />
                                <span style={{ fontSize: '11px', color: '#a0aec0' }}>-</span>
                                <input
                                    type="number"
                                    placeholder="To"
                                    value={item.toLevel ?? ''}
                                    onChange={(e) => handleUpdateItem(idx, { ...item, toLevel: clampLevel(Number(e.target.value)) })}
                                    style={{ width: '45px', background: '#1a202c', color: '#fff', border: '1px solid #4a5568', padding: '2px', fontSize: '11px' }}
                                />

                                <span style={{ fontSize: '11px', color: '#a0aec0', marginLeft: '6px' }}>Code:</span>

                                {isManual ? (
                                    <div style={{ display: 'flex', gap: '4px', flexGrow: 1, alignItems: 'center' }}>
                                        <input
                                            type="text"
                                            placeholder="Enter Custom Code String..."
                                            value={item.fodderEquipmentTemplateCode}
                                            onChange={(e) => handleUpdateItem(idx, { ...item, fodderEquipmentTemplateCode: e.target.value })}
                                            style={{ flexGrow: 1, background: '#1a202c', color: '#fff', border: '1px solid #4a5568', padding: '2px', fontSize: '11px', height: '22px' }}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => toggleManualMode(idx, false)}
                                            style={{ background: '#4a5568', border: 'none', padding: '2px 6px', fontSize: '10px', color: '#fff', borderRadius: '3px', cursor: 'pointer' }}
                                        >
                                            Select Options
                                        </button>
                                    </div>
                                ) : (
                                    <select
                                        value={item.fodderEquipmentTemplateCode}
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            if (val === '__MANUAL_CUSTOM_STRING__') {
                                                toggleManualMode(idx, true);
                                            } else if (val === '__GLOBAL_POPUP_EXPLORER__') {
                                                setActiveModalIndex(idx);
                                            } else {
                                                handleUpdateItem(idx, { ...item, fodderEquipmentTemplateCode: val });
                                            }
                                        }}
                                        style={{ flexGrow: 1, background: '#1a202c', color: '#fff', border: '1px solid #4a5568', padding: '2px', fontSize: '11px', height: '26px' }}
                                    >
                                        <option value="">-- Add Filtered Fodder Template --</option>
                                        <option value="__MANUAL_CUSTOM_STRING__" style={{ color: '#ecc94b', fontWeight: 'bold' }}>
                                            [Manual Input Custom String...]
                                        </option>
                                        <option value="__GLOBAL_POPUP_EXPLORER__" style={{ color: '#4fd1c5', fontWeight: 'bold' }}>
                                            [Global Template Browser Modal...]
                                        </option>

                                        {(equipmentFamily?.items || []).map((famItem: any, itemIdx: number) => (
                                            <option key={`fam-opt-${famItem.code}-${itemIdx}`} value={`${equipmentFamily.groupCode}_${famItem.code}`} style={{ color: '#fc8181' }}>
                                                {famItem.name} ({famItem.code})
                                            </option>
                                        ))}

                                        {(schema?.equipmentTemplates || [])
                                            .filter((tmpl: any) => !equipmentFamily?.type || tmpl?.type === equipmentFamily.type)
                                            .map((tmpl: any) => (
                                                <option key={tmpl.code} value={tmpl.code}>
                                                    {tmpl.name || tmpl.code} ({tmpl.code})
                                                </option>
                                            ))}
                                    </select>
                                )}

                                <span style={{ fontSize: '11px', color: '#a0aec0', marginLeft: '6px' }}>Qty:</span>
                                <input
                                    type="number"
                                    min={1}
                                    value={item.quantity}
                                    onChange={(e) => handleUpdateItem(idx, { ...item, quantity: Math.max(1, Number(e.target.value)) })}
                                    style={{ width: '45px', background: '#1a202c', color: '#fff', border: '1px solid #4a5568', padding: '2px', fontSize: '11px' }}
                                />

                                <button
                                    type="button"
                                    onClick={() => handleRemoveItem(idx)}
                                    style={{ background: 'none', border: 'none', color: '#e53e3e', cursor: 'pointer', fontSize: '12px', marginLeft: '4px' }}
                                >
                                    ✕
                                </button>
                            </div>
                        );
                    })}

                    <FodderBlueprintTemplateBrowser
                        isOpen={activeModalIndex !== null}
                        onClose={() => setActiveModalIndex(null)}
                        schema={schema}
                        currentFodderCosts={fodderCosts}
                        onSelect={(chosenCode) => {
                            if (activeModalIndex !== null && fodderCosts[activeModalIndex]) {
                                handleUpdateItem(activeModalIndex, {
                                    ...fodderCosts[activeModalIndex],
                                    fodderEquipmentTemplateCode: chosenCode,
                                });
                            }
                            setActiveModalIndex(null);
                        }}
                    />
                </>
            )}
        </div>
    );
}

interface EquipmentItemStatMilestoneRowProps {
    milestone: StatMilestone;
    mIdx: number;
    onUpdateMilestone: (mIdx: number, updated: StatMilestone) => void;
    onRemoveMilestone: (mIdx: number) => void;
}

export function EquipmentItemStatMilestoneRow({
    milestone,
    mIdx,
    onUpdateMilestone,
    onRemoveMilestone,
}: EquipmentItemStatMilestoneRowProps) {
    // Controls whether the milestone body/details are collapsed or visible
    const [minimized, setMinimized] = useState<boolean>(false);

    /**
     * Clamps the input level value strictly between 1 and 10.
     * Defaults to 1 if input is non-numeric or NaN.
     */
    const clampLevel = (val: number): number => {
        if (isNaN(val)) return 1;
        return Math.min(10, Math.max(1, val));
    };

    /**
     * Updates or deletes a key-value stat pair inside the milestone's stats map.
     * 
     * @param statKey - The equipment stat identifier being updated.
     * @param val - The numerical value for the stat; deletes key if NaN.
     */
    const handleStatChange = (statKey: string, val: number) => {
        const stats: EquipmentStatsMap = { ...milestone.stats };
        if (!isNaN(val)) {
            stats[statKey as EquipmentStatKey] = val;
        } else {
            delete stats[statKey as EquipmentStatKey];
        }
        onUpdateMilestone(mIdx, { ...milestone, stats });
    };
    /**
     * Handles atomic batch updates for all stats within the milestone.
     */
    const handleBatchStatChange = (newStats: Record<string, number>) => {
        onUpdateMilestone(mIdx, {
            ...milestone,
            stats: newStats as EquipmentStatsMap
        });
    };

    return (
        <div className={styles.equipmentItemCardOverridesPanel} style={{ marginBottom: '8px' }}>
            {/* Header section containing toggle arrow, milestone summary, and removal action */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {/* Expand/Collapse Toggle Control */}
                    <span
                        onClick={() => setMinimized(!minimized)}
                        className={styles.equipmentItemCardTitleToggle}
                        style={{ cursor: 'pointer', userSelect: 'none' }}
                    >
                        {minimized ? '▶' : '▼'} Milestone @ (Lvl {milestone.level})
                    </span>
                </div>

                <button
                    type="button"
                    onClick={() => onRemoveMilestone(mIdx)}
                    className={styles.equipmentItemCardRemoveBtn}
                >
                    Remove
                </button>
            </div>
            {/* Collapsible Area */}
            {!minimized && (
                <div style={{ marginTop: '8px' }}>
                    {/* Explicitly force flush-left layout */}
                    <div style={{ display: 'flex', justifyContent: 'flex-start', marginBottom: '8px' }}>
                        <label className={styles.equipmentItemCardFlexColLabel}>
                            <span className={styles.equipmentItemCardLabelSpan}>
                                Milestone Level:
                                <input
                                    type="number"
                                    value={milestone.level}
                                    onChange={(e) =>
                                        onUpdateMilestone(mIdx, {
                                            ...milestone,
                                            level: clampLevel(Number(e.target.value)),
                                        })
                                    }
                                    className={`${styles.equipmentItemCardFieldBase} ${styles.equipmentItemCardInputCompact}`}
                                />
                            </span>
                        </label>
                    </div>

                    {/* Stats Matrix Grid Editor */}
                    <BaseStatsMatrix
                        title={`Milestone Lvl ${milestone.level} Stats`}
                        stats={milestone.stats}
                        onChange={handleStatChange}
                        onBatchChange={handleBatchStatChange}
                        baselineStats={milestone.stats || {}}
                    />
                </div>
            )}
        </div>
    );
}