import React, { useState } from 'react';
import { CORE_RESOURCES, SECONDARY_CORE_RESOURCES, OTHER_RESOURCES, type ResourceTypeKey, type UpgradeTierRequirement } from "@deephorizon/shared";

const CORE_UPGRADE_RESOURCES = [
    ...CORE_RESOURCES,
    ...(SECONDARY_CORE_RESOURCES.filter(res =>
        ['development_material', 'improvement_material'].includes(res)
    ) as ResourceTypeKey[])
];

const EXTENDED_POSSIBLE_RESOURCES = [
    ...(SECONDARY_CORE_RESOURCES.filter(res =>
        !['development_material', 'improvement_material'].includes(res)
    ) as ResourceTypeKey[]),
    ...OTHER_RESOURCES
];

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
    const [minimized, setMinimized] = useState(true);
    const [selectedCustomToAdd, setSelectedCustomToAdd] = useState<string>('');

    const resourceCosts = upg.resourceCosts || {};
    const activeCustomCosts = Object.keys(resourceCosts).filter(k => !CORE_UPGRADE_RESOURCES.includes(k as ResourceTypeKey));
    // Filter available extended resources that aren't already active or core
    const availableResourcesToAdd = EXTENDED_POSSIBLE_RESOURCES.filter(
        res => !resourceCosts[res as ResourceTypeKey] && !CORE_UPGRADE_RESOURCES.includes(res as ResourceTypeKey)
    );

    const handleUpdateResourceCost = (resKey: string, val: number) => {
        const nextCosts = { ...resourceCosts };
        if (val > 0 && !isNaN(val)) {
            nextCosts[resKey as ResourceTypeKey] = val;
        } else {
            delete nextCosts[resKey as ResourceTypeKey];
        }
        onUpdateTier({ ...upg, resourceCosts: nextCosts });
    };
    const handleAddSelectedResource = () => {
        if (!selectedCustomToAdd) return;
        // Default to 1 when newly added so it immediately renders
        handleUpdateResourceCost(selectedCustomToAdd, 1);
        setSelectedCustomToAdd('');
    };

    const clampLevel = (val: number): number => {
        if (isNaN(val)) return 1;
        return Math.min(10, Math.max(1, val));
    };


    return (
        <div style={{ background: '#111424', padding: '12px', borderRadius: '4px', marginBottom: '12px', borderLeft: '3px solid #319795' }}>
            {/* Header row remains exactly as it was, with the toggle added next to the label */}
            <div
                onClick={() => setMinimized(!minimized)}
                style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: minimized ? '0px' : '10px', cursor: 'pointer' }}
            >
                <span style={{ userSelect: 'none', color: '#cbd5e0', fontSize: '11px' }}>
                    {minimized ? '▶' : '▼'}
                </span>

                <div
                    onClick={(e) => e.stopPropagation()}
                    style={{ display: 'flex', gap: '10px', alignItems: 'center' }}
                >
                    <span style={{ fontSize: '11px', color: '#cbd5e0' }}>Level Range:</span>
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
                </div>

                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        onRemoveTier();
                    }}
                    style={{ border: 'none', background: '#9b2c2c', color: '#fff', padding: '2px 8px', fontSize: '10px', borderRadius: '3px', marginLeft: 'auto', cursor: 'pointer' }}
                >
                    Delete Level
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
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', marginBottom: '8px' }}>
                            {activeCustomCosts.map(res => (
                                <div key={res} style={{ display: 'flex', alignItems: 'center', background: '#2d3748', padding: '2px 6px', border: '1px solid #4a5568' }}>
                                    <span style={{ textAlign: 'start', fontSize: '10px', color: '#fc8181', flexGrow: 1, textTransform: 'capitalize' }}>{res.replace(/_/g, ' ')}</span>
                                    <input
                                        type="number"
                                        value={resourceCosts[res as ResourceTypeKey] ?? ''}
                                        onChange={(e) => handleUpdateResourceCost(res, Number(e.target.value))}
                                        style={{ width: '40px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568', padding: '2px', fontSize: '11px', textAlign: 'start' }}
                                    />
                                    <button type="button" onClick={() => handleUpdateResourceCost(res, 0)} style={{ background: 'none', border: 'none', color: '#e53e3e', marginLeft: '4px', cursor: 'pointer' }}>✕</button>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Add Extended Resource Selector */}
                    {availableResourcesToAdd.length > 0 && (
                        <div style={{ display: 'flex', gap: '6px', alignItems: 'center', marginTop: '4px', width: 'fit-content' }}>
                            <select
                                value={selectedCustomToAdd}
                                onChange={(e) => setSelectedCustomToAdd(e.target.value)}
                                style={{ background: '#2d3748', color: '#fff', border: '1px solid #4a5568', padding: '4px', fontSize: '11px', borderRadius: '3px', width: 'auto', minWidth: '180px' }}
                            >
                                <option value="">-- Add Extended Resource Cost --</option>
                                {availableResourcesToAdd.map((res) => (
                                    <option key={res} value={res}>
                                        {res.replace(/_/g, ' ')}
                                    </option>
                                ))}
                            </select>
                            <button
                                type="button"
                                onClick={handleAddSelectedResource}
                                disabled={!selectedCustomToAdd}
                                style={{ background: '#319795', color: '#fff', border: 'none', padding: '4px 10px', fontSize: '11px', borderRadius: '3px', cursor: selectedCustomToAdd ? 'pointer' : 'not-allowed', opacity: selectedCustomToAdd ? 1 : 0.6 }}
                            >
                                Add
                            </button>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}