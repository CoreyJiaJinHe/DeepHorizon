import { useState } from 'react';
import { BaseStatsMatrix } from './BaseStatsMatrix';


import { CORE_RESOURCES, SECONDARY_CORE_RESOURCES, OTHER_RESOURCES } from "@deephorizon/shared"

// Global Registry definitions for all permissible attributes
const CORE_RECIPE_RESOURCES = ['ammo', 'fuel', 'bauxite', 'steel', 'rare_earths',];
const CORE_UPGRADE_RESOURCES = [...CORE_RECIPE_RESOURCES, 'development_materials', 'improvement_materials'];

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
    equipmentFamily: any;
    schema: any;
    vIdx: number;
    onUpdateEquipment: (fields: Partial<EquipmentData>) => void;
    onRemoveEquipment: () => void;
}

export function EquipmentItemCard({ equipment, vIdx, equipmentFamily, schema, onUpdateEquipment, onRemoveEquipment }: EquipmentItemCardProps) {
    const currentUpgradesList: EquipmentUpgradeTier[] = equipment.upgrades || [];
    // Local trackers for drop-down append selections per tier index
    const [selectedResourceAttr, setSelectedResourceAttr] = useState<Record<number, string>>({});
    const [selectedStatAttr, setSelectedStatAttr] = useState<Record<number, string>>({});
    const [selectedFodderCode, setSelectedFodderCode] = useState<Record<number, string>>({});

    const [minimizedCard, setMinimizedCard] = useState<boolean>(false);
    // Tracks which upgrade tier indices are collapsed/minimized locally
    const [minimizedTiers, setMinimizedTiers] = useState<Record<number, boolean>>({});

    const toggleMinimizeTier = (uIdx: number) => {
        setMinimizedTiers(prev => ({ ...prev, [uIdx]: !prev[uIdx] }));
    };

    // Dynamic Section visibility toggles per upgrade tier index
    const [visibleSections, setVisibleSections] = useState<Record<number, { resources?: boolean; stats?: boolean; fodder?: boolean }>>({});
    // Tracks the actively selected tab view in the shared sub-navbar canvas per tier index
    const [activeTabs, setActiveTabs] = useState<Record<number, 'resources' | 'stats' | 'fodder'>>({});

    const toggleSectionVisibility = (uIdx: number, section: 'resources' | 'stats' | 'fodder') => {
        setVisibleSections(prev => {
            const currentTierSections = prev[uIdx] || {};
            const nextVisibility = !currentTierSections[section];

            // Auto-set the active tab focus to this section if it is being turned on
            if (nextVisibility) {
                setActiveTabs(tabPrev => ({ ...tabPrev, [uIdx]: section }));
            }

            return {
                ...prev,
                [uIdx]: { ...currentTierSections, [section]: nextVisibility }
            };
        });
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
        onUpdateEquipment({
            upgrades: [...currentUpgradesList, { levels: '1-10', costs: {}, stats: {}, fodderCosts: {} }]
        });
    };

    // Cleans out 0 values and empty boxes from the actual JSON state array
    const handleUpdateTierValue = (uIdx: number, mapKey: 'costs' | 'stats' | 'fodderCosts', nestedKey: string, value: number) => {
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

    const handleAppendCustomFieldToTier = (uIdx: number, type: 'costs' | 'stats' | 'fodderCosts', forceKey?: string) => {
        let keyToAppend = forceKey || '';

        if (!keyToAppend) {
            if (type === 'costs') keyToAppend = selectedResourceAttr[uIdx];
            else if (type === 'stats') keyToAppend = selectedStatAttr[uIdx];
            else if (type === 'fodderCosts') {
                keyToAppend = manualFodderMode[uIdx] ? manualFodderString[uIdx] : selectedFodderCode[uIdx];
            }
        }

        if (!keyToAppend || keyToAppend.trim() === '') return;

        const defaultValue = type === 'fodderCosts' ? 1 : 0;
        handleUpdateTierValue(uIdx, type, keyToAppend.trim(), defaultValue);

        if (type === 'costs') {
            setSelectedResourceAttr(prev => ({ ...prev, [uIdx]: '' }));
        } else if (type === 'stats') {
            setSelectedStatAttr(prev => ({ ...prev, [uIdx]: '' }));
        } else {
            setSelectedFodderCode(prev => ({ ...prev, [uIdx]: '' }));
            setManualFodderString(prev => ({ ...prev, [uIdx]: '' }));
            setManualFodderMode(prev => ({ ...prev, [uIdx]: false }));
        }
    };

    const handleRemoveCustomFieldFromTier = (uIdx: number, type: 'costs' | 'stats' | 'fodderCosts', targetKey: string) => {
        const updatedUpgrades = currentUpgradesList.map((upg: any, i) => {
            if (i === uIdx) {
                const nestedMap = { ...(upg[type] || {}) };
                delete nestedMap[targetKey]; // Cleanly rip key out of dynamic object scope
                return { ...upg, [type]: nestedMap };
            }
            return upg;
        });
        onUpdateEquipment({ upgrades: updatedUpgrades });
    };

    // Tracks manual input toggle states for fodder configurations
    const [manualFodderMode, setManualFodderMode] = useState<Record<number, boolean>>({});
    const [manualFodderString, setManualFodderString] = useState<Record<number, string>>({});

    // Global Modal State Manager for complete unfiltered lookup explorer access
    const [modalActiveIndex, setModalActiveIndex] = useState<number | null>(null);
    const [modalSearchQuery, setModalSearchQuery] = useState<string>('');

    const inputStyle = { width: '100%', padding: '6px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568', boxSizing: 'border-box', marginBottom: '8px' } as const;
    const selectStyle = { ...inputStyle, height: '31px' } as const;
    const tabButtonStyle = (isActive: boolean) => ({
        padding: '6px 12px',
        background: isActive ? '#319795' : '#2d3748',
        color: '#fff',
        border: 'none',
        borderRadius: '4px 4px 0 0',
        cursor: 'pointer',
        fontSize: '11px',
        fontWeight: 'bold' as const,
        marginRight: '2px'
    });

    


    return (

        <div style={{ padding: '20px', background: '#1e1e2d', borderRadius: '6px', marginBottom: '20px', border: '1px solid #4a5568' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
                <span
                    onClick={() => setMinimizedCard(!minimizedCard)}
                    style={{ color: '#ecc94b', fontWeight: 'bold', cursor: 'pointer', userSelect: 'none' }}
                >
                    {minimizedCard ? '▶' : '▼'} 📦 Item #{vIdx + 1} {equipment.name ? `— ${equipment.name}` : ''}
                </span>

                <button type="button" onClick={onRemoveEquipment} style={{ background: '#e53e3e', color: '#fff', border: 'none', padding: '4px 10px', borderRadius: '4px', cursor: 'pointer' }}>
                    Remove Item
                </button>
            </div>

            {!minimizedCard &&
                (
                    <>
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

                                const activeFodderCosts = Object.keys(upg.fodderCosts || {});
                                const sections = visibleSections[uIdx] || {};
                                const currentActiveTab = activeTabs[uIdx] || 'resources';

                                return (
                                    <div key={uIdx} style={{ background: '#111424', padding: '12px', borderRadius: '4px', marginBottom: '12px', borderLeft: '3px solid #319795' }}>
                                        <div style={{ display: 'flex', gap: '10px' }}>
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
                                            {/* Dynamic Activation Checkboxes */}
                                            <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', cursor: 'pointer' }}>
                                                <input type="checkbox" checked={!!sections.resources} onChange={() => toggleSectionVisibility(uIdx, 'resources')} />
                                                <span>Resources</span>
                                            </label>
                                            <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', cursor: 'pointer' }}>
                                                <input type="checkbox" checked={!!sections.stats} onChange={() => toggleSectionVisibility(uIdx, 'stats')} />
                                                <span>Stats Delta</span>
                                            </label>
                                            <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', cursor: 'pointer' }}>
                                                <input type="checkbox" checked={!!sections.fodder} onChange={() => toggleSectionVisibility(uIdx, 'fodder')} />
                                                <span>Gear Fodder</span>
                                            </label>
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
                                                    <p style={{ fontSize: '14px', margin: 0 }}>Use 1-5 to declare a range. Use a standalone number to declare for only that level. This also works with commas.</p>
                                                    <div style={{ display: 'flex', borderBottom: '1px solid #4a5568', marginBottom: '10px' }}>
                                                        {sections.resources && (
                                                            <button type="button" style={tabButtonStyle(currentActiveTab === 'resources')} onClick={() => setActiveTabs(p => ({ ...p, [uIdx]: 'resources' }))}>
                                                                Resource Costs
                                                            </button>
                                                        )}
                                                        {sections.stats && (
                                                            <button type="button" style={tabButtonStyle(currentActiveTab === 'stats')} onClick={() => setActiveTabs(p => ({ ...p, [uIdx]: 'stats' }))}>
                                                                Stat Performance Delta
                                                            </button>
                                                        )}
                                                        {sections.fodder && (
                                                            <button type="button" style={tabButtonStyle(currentActiveTab === 'fodder')} onClick={() => setActiveTabs(p => ({ ...p, [uIdx]: 'fodder' }))}>
                                                                Gear Fodder Costs
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                                {/* RESOURCE COST INCREMENTS BLOCK */}
                                                {/* TAB INTERFACE BODY CONTAINER */}
                                                <div style={{ background: '#16192b', padding: '10px', borderRadius: '0 0 4px 4px' }}>

                                                    {/* TAB 1: RESOURCE CONFIGURATION */}
                                                    {sections.resources && currentActiveTab === 'resources' && (
                                                        <div>
                                                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px', marginBottom: '6px' }}>
                                                                {CORE_UPGRADE_RESOURCES.map((res) => (
                                                                    <div key={res} style={{ display: 'flex', flexDirection: 'column' }}>
                                                                        <span style={{ fontSize: '10px', color: '#718096', textTransform: 'capitalize' }}>{res.replace('_', ' ')}</span>
                                                                        <input type="number" placeholder="0" value={upg.costs?.[res] ?? ''} onChange={(e) => handleUpdateTierValue(uIdx, 'costs', res, Number(e.target.value))} style={{ ...inputStyle, padding: '4px', marginBottom: 0 }} />
                                                                    </div>
                                                                ))}
                                                            </div>

                                                            {activeCustomCosts.length > 0 && (
                                                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', marginBottom: '8px', background: '#1a1d36', padding: '6px', borderRadius: '3px' }}>
                                                                    {activeCustomCosts.map(res => (
                                                                        <div key={res} style={{ display: 'flex', alignItems: 'center', background: '#2d3748', padding: '2px 6px', borderRadius: '3px', border: '1px solid #4a5568' }}>
                                                                            <span style={{ fontSize: '10px', color: '#fc8181', flexGrow: 1, textTransform: 'capitalize', overflow: 'hidden', textOverflow: 'ellipsis' }}>{res.replace('_', ' ')}</span>
                                                                            <input type="number" value={upg.costs?.[res] ?? ''} onChange={(e) => handleUpdateTierValue(uIdx, 'costs', res, Number(e.target.value))} style={{ ...inputStyle, width: '45px', padding: '2px', marginBottom: 0, fontSize: '11px', textAlign: 'center' }} />
                                                                            <button type="button" onClick={() => handleRemoveCustomFieldFromTier(uIdx, 'costs', res)} style={{ background: 'none', border: 'none', color: '#e53e3e', marginLeft: '4px', cursor: 'pointer', fontSize: '11px' }}>✕</button>
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            )}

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
                                                    )}

                                                    {/* TAB 2: COMBAT STATS PERFORMANCE DELTAS */}
                                                    {sections.stats && currentActiveTab === 'stats' && (
                                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                                                            {ALL_POSSIBLE_STATS.map(({ key, label }) => (
                                                                <div key={key} style={{ display: 'flex', alignItems: 'center', background: '#1a202c', padding: '2px 6px', borderRadius: '3px', border: '1px solid #2d3748' }}>
                                                                    <span style={{ fontSize: '10px', color: '#cbd5e0', flexGrow: 1 }}>{label}</span>
                                                                    <input
                                                                        type="number"
                                                                        placeholder="0"
                                                                        value={upg.stats?.[key] ?? ''}
                                                                        onChange={(e) => {
                                                                            const val = e.target.value === '' ? 0 : Number(e.target.value);
                                                                            handleUpdateTierValue(uIdx, 'stats', key, val);
                                                                        }}
                                                                        style={{ ...inputStyle, width: '45px', padding: '2px', marginBottom: 0, fontSize: '11px', textAlign: 'center' }}
                                                                    />
                                                                </div>
                                                            ))}
                                                        </div>
                                                    )}

                                                    {/* TAB 3: GEAR FODDER TEMPLATES SELECTION MATRIX */}
                                                    {/* TAB 3: GEAR FODDER WITH CUSTOM & GLOBAL INCLUSIONS */}
                                                    {sections.fodder && currentActiveTab === 'fodder' && (
                                                        <div>
                                                            {activeFodderCosts.length > 0 && (
                                                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', marginBottom: '8px' }}>
                                                                    {activeFodderCosts.map(code => (
                                                                        <div key={code} style={{ display: 'flex', alignItems: 'center', background: '#2d3748', padding: '4px 8px', borderRadius: '3px', border: '1px solid #4a5568' }}>
                                                                            <span style={{ alignItems: 'start', textAlign: 'start', fontSize: '11px', color: '#63b3ed', flexGrow: 1, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                                                Code: <strong>{code}</strong>
                                                                            </span>
                                                                            <input
                                                                                type="number"
                                                                                min={1}
                                                                                value={upg.fodderCosts?.[code] ?? 1}
                                                                                onChange={(e) => handleUpdateTierValue(uIdx, 'fodderCosts', code, Math.max(1, Number(e.target.value)))}
                                                                                style={{ ...inputStyle, width: '30px', padding: '2px', marginBottom: 0, fontSize: '11px', textAlign: 'center' }}
                                                                            />
                                                                            <button type="button" onClick={() => handleRemoveCustomFieldFromTier(uIdx, 'fodderCosts', code)}
                                                                                style={{ alignItems: 'end', background: 'none', border: 'none', color: '#e53e3e', marginLeft: '6px', cursor: 'pointer', fontSize: '11px' }}>✕</button>
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            )}

                                                            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                                                                {manualFodderMode[uIdx] ? (
                                                                    <>
                                                                        <input
                                                                            type="text"
                                                                            placeholder="Enter Custom Code String..."
                                                                            value={manualFodderString[uIdx] || ''}
                                                                            onChange={(e) => setManualFodderString(prev => ({ ...prev, [uIdx]: e.target.value }))}
                                                                            style={{ ...inputStyle, marginBottom: 0, width: '220px', height: '26px', fontSize: '11px' }}
                                                                        />
                                                                        <button type="button" onClick={() => setManualFodderMode(p => ({ ...p, [uIdx]: false }))} style={{ background: '#4a5568', border: 'none', padding: '4px 8px', fontSize: '11px', color: '#fff', borderRadius: '3px', cursor: 'pointer' }}>Cancel</button>
                                                                    </>
                                                                ) : (
                                                                    <select
                                                                        value={selectedFodderCode[uIdx] || ''}
                                                                        onChange={(e) => {
                                                                            const val = e.target.value;
                                                                            if (val === '__MANUAL_CUSTOM_STRING__') {
                                                                                setManualFodderMode(p => ({ ...p, [uIdx]: true }));
                                                                            } else if (val === '__GLOBAL_POPUP_EXPLORER__') {
                                                                                setModalActiveIndex(uIdx);
                                                                                setModalSearchQuery('');
                                                                            } else {
                                                                                setSelectedFodderCode(prev => ({ ...prev, [uIdx]: val }));
                                                                            }
                                                                        }}
                                                                        style={{ ...selectStyle, marginBottom: 0, width: '240px', height: '26px', padding: '2px', fontSize: '11px' }}
                                                                    >
                                                                        <option value="">-- Add Filtered Fodder Template --</option>
                                                                        <option value="__MANUAL_CUSTOM_STRING__" style={{ color: '#ecc94b', fontWeight: 'bold' }}>[Manual Input Custom String...]</option>
                                                                        <option value="__GLOBAL_POPUP_EXPLORER__" style={{ color: '#4fd1c5', fontWeight: 'bold' }}>[Global Template Browser Modal...]</option>
                                                                        {(equipmentFamily?.items || []).map((item: any, idx: number) => (
                                                                            // Fix: Use a bulletproof composite key matching item data + sequence index
                                                                            <option key={`fam-opt-${item.code}-${idx}`} value={`${equipmentFamily.equipmentFamilyCode}_${item.code}`} style={{ color: '#fc8181' }}>
                                                                                {item.name} ({item.code})
                                                                            </option>
                                                                        ))}

                                                                        {(schema?.equipmentTemplates || [])
                                                                            .filter((item: any) => !equipmentFamily?.equipmentType || item?.type === equipmentFamily.equipmentType)
                                                                            .map((item: any) => (
                                                                                <option key={item.code} value={item.code}>
                                                                                    {item.name || item.code} ({item.code})
                                                                                </option>
                                                                            ))
                                                                        }
                                                                    </select>
                                                                )}
                                                                <button type="button" onClick={() => handleAppendCustomFieldToTier(uIdx, 'fodderCosts')} style={{ background: '#2b6cb0', color: '#fff', border: 'none', padding: '4px 10px', fontSize: '11px', cursor: 'pointer', borderRadius: '3px', height: '26px' }}>+ Add Fodder</button>
                                                            </div>
                                                        </div>
                                                    )}

                                                    {!sections.resources && !sections.stats && !sections.fodder && (
                                                        <div style={{ textAlign: 'center', padding: '10px', color: '#718096', fontSize: '11px' }}>
                                                            Tick off any item configuration criteria box above to start editing upgrades parameters.
                                                        </div>
                                                    )}

                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </>
                )}

            {/* UNFILTERED GLOBAL Blueprints EXPLORER MODAL */}
            {modalActiveIndex !== null && (
                <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', background: 'rgba(0,0,0,0.75)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 9999, padding: '20px', boxSizing: 'border-box' }}>
                    <div style={{ background: '#1a1d36', width: '550px', maxHeight: '85vh', borderRadius: '6px', border: '1px solid #4a5568', padding: '20px', display: 'flex', flexDirection: 'column' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                            <h4 style={{ margin: 0, color: '#4fd1c5', fontSize: '14px' }}>🔍 Complete Unfiltered Blueprint Lookup Matrix</h4>
                            <button type="button" onClick={() => setModalActiveIndex(null)} style={{ background: 'none', border: 'none', color: '#e53e3e', fontSize: '16px', cursor: 'pointer' }}>✕</button>
                        </div>

                        <input
                            type="text"
                            placeholder="Filter across names, identifiers, or categories..."
                            value={modalSearchQuery}
                            onChange={(e) => setModalSearchQuery(e.target.value)}
                            style={{ ...inputStyle, marginBottom: '12px', background: '#2d3748' }}
                        />

                        <div style={{ flexGrow: 1, overflowY: 'auto', background: '#111424', padding: '8px', borderRadius: '4px', border: '1px solid #2d3748' }}>
                            {(schema?.equipmentTemplates || [])
                                .filter((item: any) => {
                                    const matchString = `${item?.code || ''} ${item?.name || ''} ${item?.type || ''}`.toLowerCase();
                                    const alreadyChosen = (currentUpgradesList[modalActiveIndex]?.fodderCosts || {}).hasOwnProperty(item?.code);
                                    return !alreadyChosen && matchString.includes(modalSearchQuery.toLowerCase());
                                })
                                .map((item: any) => {
                                    return (
                                        <div key={item.code}
                                            style={{
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                                alignItems: 'center', padding: '6px 8px', background: '#2d3748', marginBottom: '4px', borderRadius: '3px'
                                            }}>
                                            <div>
                                                <div style={{ fontSize: '12px', color: '#fff', fontWeight: 'bold', textAlign: 'left' }}>{item?.name || 'Unnamed Template'}</div>
                                                <div style={{ fontSize: '10px', color: '#a0aec0' }}>
                                                    Code: <span style={{ color: '#ecc94b' }}>{item.code}</span> | Type: {item?.type || 'N/A'}
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    handleAppendCustomFieldToTier(modalActiveIndex, 'fodderCosts', item.code);
                                                    setModalActiveIndex(null);
                                                }}
                                                style={{ background: '#319795', border: 'none', padding: '4px 8px', color: '#fff', fontSize: '11px', cursor: 'pointer', borderRadius: '3px' }}
                                            >
                                                Select
                                            </button>
                                        </div>
                                    );
                                })}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}