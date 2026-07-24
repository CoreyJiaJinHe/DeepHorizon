import React, { useState } from 'react';
import { CORE_RESOURCES, SECONDARY_CORE_RESOURCES, OTHER_RESOURCES } from "@deephorizon/shared";
import type { ResourceTypeKey, UpgradeTierRequirement } from './types';

const CORE_UPGRADE_RESOURCES = [...CORE_RESOURCES, 'development_material', 'improvement_material'];
const ALL_POSSIBLE_RESOURCES = [...CORE_RESOURCES, ...SECONDARY_CORE_RESOURCES, ...OTHER_RESOURCES];

interface EquipmentItemUpgradeLevelRowProps {
    upg: UpgradeTierRequirement;
    onUpdateTier: (updatedTier: UpgradeTierRequirement) => void;
    onRemoveTier: () => void;
}

export function EquipmentItemUpgradeLevelRow({
    upg,
    onUpdateTier,
    onRemoveTier,
}: EquipmentItemUpgradeLevelRowProps) {
    const [minimized, setMinimized] = useState(false);

    const resourceCosts = upg.resourceCosts || {};
    const activeCustomCosts = Object.keys(resourceCosts).filter(k => !CORE_UPGRADE_RESOURCES.includes(k));

    const handleUpdateResourceCost = (resKey: string, val: number) => {
        const nextCosts = { ...resourceCosts };
        if (val > 0 && !isNaN(val)) {
            nextCosts[resKey as ResourceTypeKey] = val;
        } else {
            delete nextCosts[resKey as ResourceTypeKey];
        }
        onUpdateTier({ ...upg, resourceCosts: nextCosts });
    };
    const clampLevel = (val: number): number => {
        if (isNaN(val)) return 1;
        return Math.min(10, Math.max(1, val));
    };


    return (
        <div style={{ background: '#111424', padding: '12px', borderRadius: '4px', marginBottom: '12px', borderLeft: '3px solid #319795' }}>
            {/* Header row remains exactly as it was, with the toggle added next to the label */}
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: minimized ? '0px' : '10px' }}>
                <span
                    onClick={() => setMinimized(!minimized)}
                    style={{ cursor: 'pointer', userSelect: 'none', color: '#cbd5e0', fontSize: '11px' }}
                >
                    {minimized ? '▶' : '▼'}
                </span>
                <span style={{ fontSize: '11px', color: '#cbd5e0' }}>Tier Range:</span>
                <input
                    type="number"
                    placeholder="From"
                    value={upg.fromLevel ?? ''}
                    onChange={(e) => onUpdateTier({ ...upg, fromLevel: e.target.value === '' ? 1 : clampLevel(Number(e.target.value)) })}
                    style={{ width: '50px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568', padding: '3px' }}
                />
                <span style={{ fontSize: '11px', color: '#718096' }}>-</span>
                <input
                    type="number"
                    placeholder="To"
                    value={upg.toLevel ?? ''}
                    onChange={(e) => onUpdateTier({ ...upg, toLevel: e.target.value === '' ? 0 : clampLevel(Number(e.target.value)) })}
                    style={{ width: '50px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568', padding: '3px' }}
                />

                <button
                    type="button"
                    onClick={onRemoveTier}
                    style={{ border: 'none', background: '#9b2c2c', color: '#fff', padding: '2px 8px', fontSize: '10px', borderRadius: '3px', marginLeft: 'auto', cursor: 'pointer' }}
                >
                    Delete Tier
                </button>
            </div>

            {/* Collapsible section */}
            {!minimized && (
                <>
                    {/* Core Resource Costs */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px', marginBottom: '6px' }}>
                        {CORE_UPGRADE_RESOURCES.map((res) => (
                            <div key={res} style={{ display: 'flex', flexDirection: 'column' }}>
                                <span style={{ fontSize: '10px', color: '#718096', textTransform: 'capitalize' }}>{res.replace('_', ' ')}</span>
                                <input
                                    type="number"
                                    placeholder="0"
                                    value={resourceCosts[res as ResourceTypeKey] ?? ''}
                                    onChange={(e) => handleUpdateResourceCost(res, Number(e.target.value))}
                                    style={{ background: '#2d3748', color: '#fff', border: '1px solid #4a5568', padding: '4px' }}
                                />
                            </div>
                        ))}
                    </div>

                    {/* Extra Custom Resource Costs */}
                    {activeCustomCosts.length > 0 && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', background: '#1a1d36', padding: '6px', borderRadius: '3px' }}>
                            {activeCustomCosts.map(res => (
                                <div key={res} style={{ display: 'flex', alignItems: 'center', background: '#2d3748', padding: '2px 6px', borderRadius: '3px', border: '1px solid #4a5568' }}>
                                    <span style={{ fontSize: '10px', color: '#fc8181', flexGrow: 1, textTransform: 'capitalize' }}>{res.replace('_', ' ')}</span>
                                    <input
                                        type="number"
                                        value={resourceCosts[res as ResourceTypeKey] ?? ''}
                                        onChange={(e) => handleUpdateResourceCost(res, Number(e.target.value))}
                                        style={{ width: '45px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568', padding: '2px', fontSize: '11px', textAlign: 'center' }}
                                    />
                                    <button type="button" onClick={() => handleUpdateResourceCost(res, 0)} style={{ background: 'none', border: 'none', color: '#e53e3e', marginLeft: '4px', cursor: 'pointer' }}>✕</button>
                                </div>
                            ))}
                        </div>
                    )}
                </>
            )}
        </div>
    );
}