import React, { useState } from 'react';
import {FodderBlueprintTemplateBrowser} from './FodderBlueprintTemplateBrowser'
import styles from './EquipmentItemUpgradeLevelRow.module.css'

import { CORE_RESOURCES, SECONDARY_CORE_RESOURCES, OTHER_RESOURCES } from "@deephorizon/shared"
import type { EquipmentFamilyData, SchemaConfig } from './types';
const CORE_UPGRADE_RESOURCES = [...CORE_RESOURCES, 'development_materials', 'improvement_materials'];

// Assuming CORE_RESOURCES, SECONDARY_CORE_RESOURCES, OTHER_RESOURCES are imported or declared here
const ALL_POSSIBLE_RESOURCES = [
    ...CORE_RESOURCES, ...SECONDARY_CORE_RESOURCES, ...OTHER_RESOURCES
];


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

interface EquipmentItemUpgradeLevelRowProps {
    uIdx: number;
    upg: any;
    currentUpgradesList: any[];
    equipmentFamily: EquipmentFamilyData;
    schema: SchemaConfig;
    onUpdateEquipment: (fields: any) => void;
    handleUpdateTierValue: (uIdx: number, mapKey: 'costs' | 'stats' | 'fodderCosts', nestedKey: string, value: number) => void;
    handleRemoveCustomFieldFromTier: (uIdx: number, type: 'costs' | 'stats' | 'fodderCosts', targetKey: string) => void;
}

export function EquipmentItemUpgradeLevelRow({
    uIdx,
    upg,
    currentUpgradesList,
    equipmentFamily,
    schema,
    onUpdateEquipment,
    handleUpdateTierValue,
    handleRemoveCustomFieldFromTier,
}: EquipmentItemUpgradeLevelRowProps) {
    const [isMinimized, setIsMinimized] = useState(false);
    const [sections, setSections] = useState<{ resources?: boolean; stats?: boolean; fodder?: boolean }>({});
    const [currentActiveTab, setCurrentActiveTab] = useState<'resources' | 'stats' | 'fodder'>('resources');

    const [selectedResourceAttr, setSelectedResourceAttr] = useState('');
    const [selectedFodderCode, setSelectedFodderCode] = useState('');
    const [manualFodderMode, setManualFodderMode] = useState(false);
    const [manualFodderString, setManualFodderString] = useState('');

    // Localized Template Browser Modal States
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [modalSearchQuery, setModalSearchQuery] = useState('');

    const activeCustomCosts = Object.keys(upg.costs || {}).filter(k => !CORE_UPGRADE_RESOURCES.includes(k));
    const activeFodderCosts = Object.keys(upg.fodderCosts || {});

    const toggleSection = (section: 'resources' | 'stats' | 'fodder') => {
        setSections(prev => {
            const nextVal = !prev[section];
            if (nextVal) setCurrentActiveTab(section);
            return { ...prev, [section]: nextVal };
        });
    };

    const handleAppendField = (type: 'costs' | 'fodderCosts', forcedKey?: string) => {
        let keyToAppend = forcedKey || '';
        if (!keyToAppend) {
            keyToAppend = type === 'costs' ? selectedResourceAttr : (manualFodderMode ? manualFodderString : selectedFodderCode);
        }

        if (!keyToAppend || !keyToAppend.trim()) return;

        const defaultValue = type === 'fodderCosts' ? 1 : 0;
        handleUpdateTierValue(uIdx, type, keyToAppend.trim(), defaultValue);

        if (type === 'costs') {
            setSelectedResourceAttr('');
        } else {
            setSelectedFodderCode('');
            setManualFodderString('');
            setManualFodderMode(false);
        }
    };


    const styles = {
    input: {
        width: '100%',
        padding: '6px',
        background: '#2d3748',
        color: '#fff',
        border: '1px solid #4a5568',
        boxSizing: 'border-box' as const,
        marginBottom: '8px',
    },
    get select() {
        return { ...this.input, height: '31px' };
    },
    get compactInput() {
        return { ...this.input, maxWidth: '120px' };
    },
    get compactSelect() {
        return { ...this.select, maxWidth: '180px' };
    },
    tabButton: (isActive: boolean) => ({
        padding: '6px 12px',
        background: isActive ? '#319795' : '#2d3748',
        color: '#fff',
        border: 'none',
        borderRadius: '4px 4px 0 0',
        cursor: 'pointer',
        fontSize: '11px',
        fontWeight: 'bold' as const,
        marginRight: '2px',
    }),
};
    return (
        <div style={{ background: '#111424', padding: '12px', borderRadius: '4px', marginBottom: '12px', borderLeft: '3px solid #319795' }}>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                <span style={{ fontSize: '12px', color: '#cbd5e0' }}>Upgrade Levels: </span>
                <input
                    type="text"
                    placeholder="Levels (1-10)"
                    value={upg.levels || ''}
                    onChange={(e) => {
                        const nextUpgrades = currentUpgradesList.map((upg, i) => 
                            i === uIdx ? { ...upg, levels: e.target.value } : upg
                        );
                        onUpdateEquipment({ upgrades: nextUpgrades });
                    }}
                    style={{ ...styles.input, width: '130px', marginBottom: 0 }}
                />
                <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', cursor: 'pointer' }}>
                    <input type="checkbox" checked={!!sections.resources} onChange={() => toggleSection('resources')} />
                    <span>Resources</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', cursor: 'pointer' }}>
                    <input type="checkbox" checked={!!sections.stats} onChange={() => toggleSection('stats')} />
                    <span>Stats Delta</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', cursor: 'pointer' }}>
                    <input type="checkbox" checked={!!sections.fodder} onChange={() => toggleSection('fodder')} />
                    <span>Gear Fodder</span>
                </label>

                <button type="button" onClick={() => setIsMinimized(!isMinimized)} style={{ background: '#4a5568', border: 'none', padding: '4px 10px', color: '#fff', fontSize: '11px', cursor: 'pointer', borderRadius: '3px' }}>
                    {isMinimized ? '▶ Expand Config' : '▼ Minimize Tier'}
                </button>

                <button type="button" onClick={() => onUpdateEquipment({ upgrades: currentUpgradesList.filter((_, i) => i !== uIdx) })} style={{ background: '#9b2c2c', border: 'none', padding: '2px 8px', color: '#fff', fontSize: '10px', marginLeft: 'auto', cursor: 'pointer', borderRadius: '3px' }}>Delete Tier</button>
            </div>

            {!isMinimized && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '12px' }}>
                    <div style={{ textAlign: 'left', width: '100%' }}>
                        <p style={{ fontSize: '11px', color: '#a0aec0', margin: 0 }}>Use 1-5 to declare a range. Use a standalone number to declare for only that level. This also works with commas.</p>
                        <div style={{ display: 'flex', borderBottom: '1px solid #4a5568', marginTop: '8px' }}>
                            {sections.resources && (
                                <button type="button" style={styles.tabButton(currentActiveTab === 'resources')} onClick={() => setCurrentActiveTab('resources')}>Resource Costs</button>
                            )}
                            {sections.stats && (
                                <button type="button" style={styles.tabButton(currentActiveTab === 'stats')} onClick={() => setCurrentActiveTab('stats')}>Stat Performance Delta</button>
                            )}
                            {sections.fodder && (
                                <button type="button" style={styles.tabButton(currentActiveTab === 'fodder')} onClick={() => setCurrentActiveTab('fodder')}>Gear Fodder Costs</button>
                            )}
                        </div>
                    </div>

                    <div style={{ background: '#16192b', padding: '10px', borderRadius: '0 0 4px 4px' }}>
                        {/* TAB 1: RESOURCE COSTS */}
                        {sections.resources && currentActiveTab === 'resources' && (
                            <div>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px', marginBottom: '6px' }}>
                                    {CORE_UPGRADE_RESOURCES.map((res) => (
                                        <div key={res} style={{ display: 'flex', flexDirection: 'column' }}>
                                            <span style={{ fontSize: '10px', color: '#718096', textTransform: 'capitalize' }}>{res.replace('_', ' ')}</span>
                                            <input type="number" placeholder="0" value={upg.costs?.[res] ?? ''} onChange={(e) => handleUpdateTierValue(uIdx, 'costs', res, Number(e.target.value))} style={{ ...styles.input, padding: '4px', marginBottom: 0 }} />
                                        </div>
                                    ))}
                                </div>

                                {activeCustomCosts.length > 0 && (
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', marginBottom: '8px', background: '#1a1d36', padding: '6px', borderRadius: '3px' }}>
                                        {activeCustomCosts.map(res => (
                                            <div key={res} style={{ display: 'flex', alignItems: 'center', background: '#2d3748', padding: '2px 6px', borderRadius: '3px', border: '1px solid #4a5568' }}>
                                                <span style={{ fontSize: '10px', color: '#fc8181', flexGrow: 1, textTransform: 'capitalize', overflow: 'hidden', textOverflow: 'ellipsis' }}>{res.replace('_', ' ')}</span>
                                                <input type="number" value={upg.costs?.[res] ?? ''} onChange={(e) => handleUpdateTierValue(uIdx, 'costs', res, Number(e.target.value))} style={{ ...styles.input, width: '45px', padding: '2px', marginBottom: 0, fontSize: '11px', textAlign: 'center' }} />
                                                <button type="button" onClick={() => handleRemoveCustomFieldFromTier(uIdx, 'costs', res)} style={{ background: 'none', border: 'none', color: '#e53e3e', marginLeft: '4px', cursor: 'pointer', fontSize: '11px' }}>✕</button>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                                    <select
                                        value={selectedResourceAttr}
                                        onChange={(e) => setSelectedResourceAttr(e.target.value)}
                                        style={{ ...styles.select, marginBottom: 0, width: '180px', height: '24px', padding: '2px', fontSize: '11px' }}
                                    >
                                        <option value="">-- Add Extra Resource Type --</option>
                                        {ALL_POSSIBLE_RESOURCES
                                            .filter(r => !CORE_UPGRADE_RESOURCES.includes(r) && !activeCustomCosts.includes(r))
                                            .map(res => (
                                                <option key={res} value={res}>{res.replace('_', ' ')}</option>
                                            ))
                                        }
                                    </select>
                                    <button type="button" onClick={() => handleAppendField('costs')} style={{ background: '#4a5568', color: '#fff', border: 'none', padding: '2px 8px', fontSize: '11px', cursor: 'pointer', borderRadius: '3px' }}>+</button>
                                </div>
                            </div>
                        )}

                        {/* TAB 2: COMBAT STATS */}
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
                                            style={{ ...styles.input, width: '45px', padding: '2px', marginBottom: 0, fontSize: '11px', textAlign: 'center' }}
                                        />
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* TAB 3: GEAR FODDER */}
                        {sections.fodder && currentActiveTab === 'fodder' && (
                            <div>
                                {activeFodderCosts.length > 0 && (
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', marginBottom: '8px' }}>
                                        {activeFodderCosts.map(code => (
                                            <div key={code} style={{ display: 'flex', alignItems: 'center', background: '#2d3748', padding: '4px 8px', borderRadius: '3px', border: '1px solid #4a5568' }}>
                                                <span style={{ fontSize: '11px', color: '#63b3ed', flexGrow: 1, overflow: 'hidden', textOverflow: 'ellipsis', textAlign: 'start' }}>
                                                    Code: <strong>{code}</strong>
                                                </span>
                                                <input
                                                    type="number"
                                                    min={1}
                                                    value={upg.fodderCosts?.[code] ?? 1}
                                                    onChange={(e) => handleUpdateTierValue(uIdx, 'fodderCosts', code, Math.max(1, Number(e.target.value)))}
                                                    style={{ ...styles.input, width: '30px', padding: '2px', marginBottom: 0, fontSize: '11px', textAlign: 'center' }}
                                                />
                                                <button type="button" onClick={() => handleRemoveCustomFieldFromTier(uIdx, 'fodderCosts', code)}
                                                    style={{ background: 'none', border: 'none', color: '#e53e3e', marginLeft: '6px', cursor: 'pointer', fontSize: '11px' }}>✕</button>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                                    {manualFodderMode ? (
                                        <>
                                            <input
                                                type="text"
                                                placeholder="Enter Custom Code String..."
                                                value={manualFodderString}
                                                onChange={(e) => setManualFodderString(e.target.value)}
                                                style={{ ...styles.input, marginBottom: 0, width: '220px', height: '26px', fontSize: '11px' }}
                                            />
                                            <button type="button" onClick={() => setManualFodderMode(false)} style={{ background: '#4a5568', border: 'none', padding: '4px 8px', fontSize: '11px', color: '#fff', borderRadius: '3px', cursor: 'pointer' }}>Cancel</button>
                                        </>
                                    ) : (
                                        <select
                                            value={selectedFodderCode}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                if (val === '__MANUAL_CUSTOM_STRING__') {
                                                    setManualFodderMode(true);
                                                } else if (val === '__GLOBAL_POPUP_EXPLORER__') {
                                                    setIsModalOpen(true);
                                                    setModalSearchQuery('');
                                                } else {
                                                    setSelectedFodderCode(val);
                                                }
                                            }}
                                            style={{ ...styles.select, marginBottom: 0, width: '240px', height: '26px', padding: '2px', fontSize: '11px' }}
                                        >
                                            <option value="">-- Add Filtered Fodder Template --</option>
                                            <option value="__MANUAL_CUSTOM_STRING__" style={{ color: '#ecc94b', fontWeight: 'bold' }}>[Manual Input Custom String...]</option>
                                            <option value="__GLOBAL_POPUP_EXPLORER__" style={{ color: '#4fd1c5', fontWeight: 'bold' }}>[Global Template Browser Modal...]</option>
                                            {(equipmentFamily?.items || []).map((item: any, idx: number) => (
                                                <option key={`fam-opt-${item.code}-${idx}`} value={`${equipmentFamily.groupCode}_${item.code}`} style={{ color: '#fc8181' }}>
                                                    {item.name} ({item.code})
                                                </option>
                                            ))}
                                            {(schema?.equipmentTemplates || [])
                                                .filter((item: any) => !equipmentFamily?.type || item?.type === equipmentFamily.type)
                                                .map((item: any) => (
                                                    <option key={item.code} value={item.code}>
                                                        {item.name || item.code} ({item.code})
                                                    </option>
                                                ))}
                                        </select>
                                    )}
                                    <button type="button" onClick={() => handleAppendField('fodderCosts')} style={{ background: '#2b6cb0', color: '#fff', border: 'none', padding: '4px 10px', fontSize: '11px', cursor: 'pointer', borderRadius: '3px', height: '26px' }}>+ Add Fodder</button>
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

            <FodderBlueprintTemplateBrowser
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                schema={schema}
                currentFodderCosts={upg.fodderCosts}
                onSelect={(chosenCode) => {
                    handleUpdateTierValue(uIdx, 'fodderCosts', chosenCode, 1);
                    setIsModalOpen(false);
                }}
            />
        </div>
    );
}