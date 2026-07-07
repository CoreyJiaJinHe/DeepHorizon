import { useState } from 'react';
import { BaseStatsMatrix } from './BaseStatsMatrix';


import { CORE_RESOURCES, SECONDARY_CORE_RESOURCES, OTHER_RESOURCES } from "@deephorizon/shared"

// Global Registry definitions for all permissible attributes
const CORE_RECIPE_RESOURCES = ['ammo', 'fuel', 'bauxite', 'steel', 'rare_earths', 'development_materials'];
const CORE_UPGRADE_RESOURCES = [...CORE_RECIPE_RESOURCES, 'improvement_materials'];

const ALL_POSSIBLE_RESOURCES = [
    ...CORE_RESOURCES, ...SECONDARY_CORE_RESOURCES, ...OTHER_RESOURCES
];

import { type EquipmentData, type EquipmentUpgradeTier, type ResourceCost } from './types'

const ALL_POSSIBLE_STATS = [
    { key: 'hp', label: 'HP' },
    { key: 'firepower', label: 'Firepower' },
    { key: 'torpedo', label: 'Torpedo' },
    { key: 'aa', label: 'Anti-Air' },
    { key: 'armor', label: 'Armor' },
    { key: 'evasion', label: 'Evasion' },
    { key: 'asw', label: 'ASW' },
    { key: 'los', label: 'LOS' },
    { key: 'luck', label: 'Luck' }
];

interface EquipmentItemCardProps {
    equipment: EquipmentData;
    vIdx: number;
    onUpdateEquipment: (fields: Partial<EquipmentData>) => void;
    onRemoveEquipment: () => void;
}

export function EquipmentItemCard({ equipment, vIdx, onUpdateEquipment, onRemoveEquipment }: EquipmentItemCardProps) {
    const currentUpgradesList: EquipmentUpgradeTier[] = equipment.upgrades || [];
    // Local trackers for drop-down append selections per tier index
    const [selectedResourceAttr, setSelectedResourceAttr] = useState<Record<number, string>>({});
    const [selectedStatAttr, setSelectedStatAttr] = useState<Record<number, string>>({});

    // Tracks which upgrade tier indices are collapsed/minimized locally
    const [minimizedTiers, setMinimizedTiers] = useState<Record<number, boolean>>({});

    const toggleMinimizeTier = (uIdx: number) => {
        setMinimizedTiers(prev => ({ ...prev, [uIdx]: !prev[uIdx] }));
    };


    const handleLocalFieldChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value, type } = e.target;
        onUpdateEquipment({ [name]: type === 'number' ? Number(value) : value });
    };

    const handleRecipeChange = (resourceKey: string, val: number) => {
        const baseRecipe = equipment.recipe || { fuel: 0, ammo: 0, steel: 0, bauxite: 0 };
        const updatedRecipe: ResourceCost = { ...baseRecipe, [resourceKey]: val };
        onUpdateEquipment({ recipe: updatedRecipe });
    };

    const handleAddUpgradeTier = () => {
        onUpdateEquipment({ upgrades: [...currentUpgradesList, { levels: '1-10', costs: {}, stats: {} }] });
    };

    // Cleans out 0 values and empty boxes from the actual JSON state array
    const handleUpdateTierValue = (uIdx: number, mapKey: 'costs' | 'stats', nestedKey: string, value: number) => {
        const updatedUpgrades = (equipment.upgrades || []).map((upg: any, i: number) => {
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
    const handleAppendCustomFieldToTier = (uIdx: number, type: 'costs' | 'stats') => {
        const keyToAppend = type === 'costs' ? selectedResourceAttr[uIdx] : selectedStatAttr[uIdx];
        if (!keyToAppend) return;

        handleUpdateTierValue(uIdx, type, keyToAppend, 0);

        // Reset dropdown pointer state
        if (type === 'costs') {
            setSelectedResourceAttr(prev => ({ ...prev, [uIdx]: '' }));
        } else {
            setSelectedStatAttr(prev => ({ ...prev, [uIdx]: '' }));
        }
    };
    const handleRemoveCustomFieldFromTier = (uIdx: number, type: 'costs' | 'stats', targetKey: string) => {
        const updatedUpgrades = currentUpgradesList.map((upg, i) => {
            if (i === uIdx) {
                const nestedMap = { ...(upg[type] || {}) };
                delete nestedMap[targetKey]; // Cleanly rip key out of dynamic object scope
                return { ...upg, [type]: nestedMap };
            }
            return upg;
        });
        onUpdateEquipment({ upgrades: updatedUpgrades });
    };
    const inputStyle = { width: '100%', padding: '6px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568', boxSizing: 'border-box', marginBottom: '8px' } as const;
    const selectStyle = { ...inputStyle, height: '31px' } as const;
    return (
        <div style={{ padding: '20px', background: '#1e1e2d', borderRadius: '6px', marginBottom: '20px', border: '1px solid #4a5568' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
                <span style={{ color: '#ecc94b', fontWeight: 'bold' }}>📦 Item #{vIdx + 1}</span>
                <button type="button" onClick={onRemoveEquipment} style={{ background: '#e53e3e', color: '#fff', border: 'none', padding: '4px 10px', borderRadius: '4px', cursor: 'pointer' }}>
                    Remove Item
                </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px' }}>
                <label>
                    <span style={{ fontSize: '12px', color: '#a0aec0' }}>Sub-Code String:</span>
                    <input type="text" name="code" value={equipment.code || ''} onChange={handleLocalFieldChange} placeholder="twin" style={inputStyle} />
                </label>
                <label>
                    <span style={{ fontSize: '12px', color: '#a0aec0' }}>Display Title:</span>
                    <input type="text" name="name" value={equipment.name || ''} onChange={handleLocalFieldChange} placeholder="The text that appears in-game" style={inputStyle} />
                </label>
            </div>

            <label>
                <span style={{ fontSize: '12px', color: '#a0aec0' }}>Description:</span>
                <textarea name="description" value={equipment.description || ''} onChange={handleLocalFieldChange} style={{ ...inputStyle, height: '45px' }} />
            </label>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px', margin: '5px 0' }}>
                <label>
                    <span style={{ fontSize: '12px', color: '#a0aec0' }}>Rarity:</span>
                    <select name="rarity" value={equipment.rarity || 1} onChange={handleLocalFieldChange} style={selectStyle}>
                        {[1, 2, 3, 4, 5, 6].map(num => (
                            <option key={num} value={num}>{num}★</option>
                        ))}
                    </select>
                </label>
                <label>
                    <span style={{ fontSize: '12px', color: '#a0aec0' }}>Variant Year:</span>
                    <input type="number" name="serviceYear" value={equipment.serviceYear || ''} onChange={handleLocalFieldChange} placeholder="Inherited" style={inputStyle} />
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '12px' }}>
                    <input type="checkbox" name="isCraftable" checked={equipment.isCraftable ?? true} onChange={(e) => onUpdateEquipment({ isCraftable: e.target.checked })} />
                    <span style={{ fontSize: '12px' }}>Craftable</span>
                </label>
            </div>

            {/* BaseStatsMatrix Link with record conversion cast mapping string indexing capability */}
            <BaseStatsMatrix
                title="Base Stats Matrix Configuration"
                stats={equipment.stats as Record<string, number>}
                onChange={(statKey, val) => onUpdateEquipment({ stats: { ...equipment.stats, [statKey]: val } })}
            />

            {/* Recipe Production Cost Framework Layout Matrix */}
            {/* CONDITIONAL RECIPE BLOCK: Entirely hidden if item is not craftable */}
            {/* CONDITIONAL PRODUCTION BLUEPRINT RECIPE - ONLY VISIBLE IF CRAFTABLE */}
            {equipment.isCraftable && (
                <div style={{ marginTop: '20px', padding: '12px', background: '#111', borderRadius: '4px', border: '1px solid #2d3748' }}>
                    <h5 style={{ margin: '0 0 10px 0', color: '#a0aec0', fontSize: '12px' }}>💰 Production Blueprint Cost Recipe</h5>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                        {CORE_RECIPE_RESOURCES.map((res) => (
                            <label key={res} style={{ fontSize: '11px' }}>
                                <span style={{ textTransform: 'capitalize', color: '#cbd5e0' }}>{res.replace('_', ' ')}:</span>
                                <input
                                    type="number"
                                    value={equipment.recipe ? (equipment.recipe[res] ?? 0) : 0}
                                    onChange={(e) => handleRecipeChange(res, Number(e.target.value))}
                                    style={{ ...inputStyle, marginBottom: 0, padding: '4px' }}
                                />
                            </label>
                        ))}
                    </div>
                </div>
            )}

            {/* COMPLETELY EXPOSED ALL STATS & ALL RESOURCES UPGRADE TIERS SCALING CONFIGURATION */}
            {/* UPGRADE TIERS - ALL STATS AND RESOURCES */}
            <div style={{ marginTop: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                    <h5 style={{ margin: 0, color: '#4fd1c5', fontSize: '12px' }}>Upgrades Linear Progression Levels</h5>
                    <button type="button" onClick={handleAddUpgradeTier} style={{ background: '#2b6cb0', border: 'none', color: '#fff', fontSize: '11px', padding: '3px 8px', borderRadius: '3px', cursor: 'pointer' }}>+ Upgrade Tier</button>
                </div>

                {currentUpgradesList.map((upg, uIdx) => {
                    // Extract extra user-appended non-core resource items currently tracking inside state parameters
                    const activeCustomCosts = Object.keys(upg.costs || {}).filter(k => !CORE_UPGRADE_RESOURCES.includes(k));
                    const isMinimized = !!minimizedTiers[uIdx];

                    return (
                        <div key={uIdx} style={{ background: '#111424', padding: '12px', borderRadius: '4px', marginBottom: '12px', borderLeft: '3px solid #319795' }}>
                            <div style={{ display: 'flex', gap: '10px'}}>
                                <span>Upgrade Levels: </span>
                                <input
                                    type="text"
                                    placeholder="Levels (1-10)"
                                    value={upg.levels || ''}
                                    onChange={(e) => {
                                        const nextUpgrades = [...currentUpgradesList];
                                        nextUpgrades[uIdx].levels = e.target.value;
                                        onUpdateEquipment({ upgrades: nextUpgrades });
                                    }}
                                    style={{ ...inputStyle, width: '130px', marginBottom: 0 }}
                                />
                                {/* Minimize toggle button */}
                                <button type="button" onClick={() => toggleMinimizeTier(uIdx)} style={{ background: '#4a5568', border: 'none', padding: '4px 10px', color: '#fff', fontSize: '11px', cursor: 'pointer', borderRadius: '3px' }}>
                                    {isMinimized ? '▶ Expand Config' : '▼ Minimize Tier'}
                                </button>

                                <button type="button" onClick={() => onUpdateEquipment({ upgrades: currentUpgradesList.filter((_, i) => i !== uIdx) })} style={{ background: '#9b2c2c', border: 'none', padding: '2px 8px', color: '#fff', fontSize: '10px', marginLeft: 'auto', cursor: 'pointer', borderRadius: '3px' }}>Delete Tier</button>
                            </div>

                            {/* Hidden gracefully if minimized toggle flag is active */}
                            {!isMinimized && (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '12px' }}>
                                    <div style={{ textAlign: 'left', width: '100%' }}>
                                        <p style={{ fontSize: '14px', margin: 0 }}>Use 1-5 to declare a range. Use a standalone number to declare for only that level.</p>
                                    </div>
                                    {/* RESOURCE COST INCREMENTS BLOCK */}
                                    <div>
                                        <span style={{ fontSize: '11px', color: '#ecc94b', display: 'block', marginBottom: '4px' }}>Resource Costs Multiplier:</span>

                                        {/* Core Set Static Display Grid */}
                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px', marginBottom: '6px' }}>
                                            {CORE_UPGRADE_RESOURCES.map((res) => (
                                                <div key={res} style={{ display: 'flex', flexDirection: 'column' }}>
                                                    <span style={{ fontSize: '10px', color: '#718096', textTransform: 'capitalize' }}>
                                                        {res.replace('_', ' ')}
                                                    </span>
                                                    <input type="number" placeholder="0" value={upg.costs?.[res] ?? ''} onChange={(e) => handleUpdateTierValue(uIdx, 'costs', res, Number(e.target.value))} style={{ ...inputStyle, padding: '4px', marginBottom: 0 }} />
                                                </div>
                                            ))}
                                        </div>

                                        {/* Appended Custom Resource Grid Layout with individual deletion access hooks */}
                                        {activeCustomCosts.length > 0 && (
                                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', marginBottom: '8px', background: '#1a1d36', padding: '6px', borderRadius: '3px' }}>
                                                {activeCustomCosts.map(res => (
                                                    <div key={res} style={{ display: 'flex', alignItems: 'center', background: '#2d3748', padding: '2px 6px', borderRadius: '3px', border: '1px solid #4a5568' }}>
                                                        <span style={{ fontSize: '10px', color: '#fc8181', flexGrow: 1, textTransform: 'capitalize', overflow: 'hidden', textOverflow: 'ellipsis' }}>{res.replace('_', ' ')}</span>
                                                        <input type="number" value={upg.costs?.[res] ?? ''} onChange={(e) => handleUpdateTierValue(uIdx, 'costs', res, Number(e.target.value))} style={{ ...inputStyle, width: '45px', padding: '2px', marginBottom: 0, fontSize: '11px', textAlign: 'center' }} />
                                                        <button type="button" onClick={() => handleRemoveCustomFieldFromTier(uIdx, 'costs', res)} style={{ background: 'none', border: 'none', color: '#e53e3e', marginLeft: '4px', cursor: 'pointer', fontSize: '11px', padding: 0 }}>✕</button>
                                                    </div>
                                                ))}
                                            </div>
                                        )}

                                        {/* Append Selector Dropdown (Statically excludes both default and locally chosen parameters) */}
                                        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                                            <select
                                                value={selectedResourceAttr[uIdx] || ''}
                                                onChange={(e) => setSelectedResourceAttr(prev => ({ ...prev, [uIdx]: e.target.value }))}
                                                style={{ ...selectStyle, marginBottom: 0, width: '180px', height: '24px', padding: '2px', fontSize: '11px' }}
                                            >
                                                <option value="">-- Add Extra Resource Type --</option>
                                                {ALL_POSSIBLE_RESOURCES
                                                    .filter(r => !CORE_UPGRADE_RESOURCES.includes(r) && !activeCustomCosts.includes(r))
                                                    .map(res => (
                                                        <option key={res} value={res}>{res.replace('_', ' ')}</option>
                                                    ))
                                                }
                                            </select>
                                            <button type="button" onClick={() => handleAppendCustomFieldToTier(uIdx, 'costs')} style={{ background: '#4a5568', color: '#fff', border: 'none', padding: '2px 8px', fontSize: '11px', cursor: 'pointer', borderRadius: '3px' }}>+</button>
                                        </div>
                                    </div>

                                    {/* COMBAT STAT PERFORMANCE DELTAS MATRIX BLOCK */}
                                    {/* COMBAT STAT PERFORMANCE DELTAS (RESTORED TO DIRECT GRID SELECTION) */}
                                    <div>
                                        <span style={{ fontSize: '11px', color: '#ecc94b', display: 'block', marginBottom: '4px' }}>Stat Performance Delta (Δ Upgrades):</span>
                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                                            {ALL_POSSIBLE_STATS.map(({ key, label }) => (
                                                <div key={key} style={{ display: 'flex', alignItems: 'center', background: '#1a202c', padding: '2px 6px', borderRadius: '3px', border: '1px solid #2d3748' }}>
                                                    <span style={{ fontSize: '10px', color: '#cbd5e0', flexGrow: 1 }}>{label}</span>
                                                    <input
                                                        type="number"
                                                        placeholder="0"
                                                        // Displays empty string instead of 0 if the key was deleted from state
                                                        value={upg.stats?.[key] ?? ''}
                                                        onChange={(e) => {
                                                            const val = e.target.value === '' ? 0 : Number(e.target.value);
                                                            handleUpdateTierValue(uIdx, 'stats', key, val);
                                                        }}
                                                        style={{ ...inputStyle, width: '45px', padding: '2px', marginBottom: 0, fontSize: '11px', textAlign: 'center' }}
                                                    /></div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}