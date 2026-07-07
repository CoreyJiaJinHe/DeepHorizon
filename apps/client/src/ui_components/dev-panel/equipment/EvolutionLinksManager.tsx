import React, { useState, useEffect } from 'react';
import {type EvolutionLink, type EquipmentData} from './types'

interface EvolutionLinksManagerProps {
    evolutionLinks: EvolutionLink[];
    availableItems: EquipmentData[];
    onUpdateLinks: (links: EvolutionLink[]) => void;
}

export function EvolutionLinksManager({ evolutionLinks, availableItems, onUpdateLinks }: EvolutionLinksManagerProps) {
    // Correctly types custom inputs tracking as nested boolean maps to resolve standard index signature constraints
    const [customInputs, setCustomInputs] = useState<Record<number, Record<string, boolean>>>({});

    const handleAddLink = () => {
        onUpdateLinks([...evolutionLinks, { from: '', to: '' }]);
    };

    const handleUpdateField = (index: number, direction: 'from' | 'to', value: string) => {
        const nextLinks = [...evolutionLinks];
        nextLinks[index] = { ...nextLinks[index], [direction]: value };
        onUpdateLinks(nextLinks);
    };

    const handleToggleCustom = (index: number, direction: 'from' | 'to', enableCustom: boolean) => {
        setCustomInputs(prev => ({
            ...prev,
            [index]: {
                ...(prev[index] || {}),
                [`${direction}_custom`]: enableCustom
            }
        }));
        if (!enableCustom) {
            handleUpdateField(index, direction, '');
        }
    };

    const inputStyle = { padding: '6px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568', fontSize: '11px', width: '100%', boxSizing: 'border-box' } as const;

    return (
        <div style={{ background: '#1a202c', padding: '12px', borderRadius: '4px', border: '1px solid #2d3748' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px', alignItems: 'center' }}>
                <span style={{ color: '#ecc94b', fontSize: '12px', fontWeight: 'bold' }}>🔗 Evolution Connections</span>
                <button type="button" onClick={handleAddLink} style={{ background: '#2c7a7b', border: 'none', color: '#fff', padding: '2px 6px', cursor: 'pointer', borderRadius: '3px', fontSize: '11px' }}>
                    + Add Link
                </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {evolutionLinks.map((link, idx) => {
                    const isFromCustom = !!customInputs[idx]?.[`from_custom`];
                    const isToCustom = !!customInputs[idx]?.[`to_custom`];

                    return (
                        <div key={idx} style={{ background: '#111424', padding: '8px', borderRadius: '4px', border: '1px solid #2d3748' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                
                                {/* FROM SELECTOR */}
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                    <span style={{ fontSize: '10px', color: '#a0aec0', width: '35px' }}>From:</span>
                                    {isFromCustom ? (
                                        <input type="text" placeholder="Custom item code..." value={link.from} onChange={(e) => handleUpdateField(idx, 'from', e.target.value)} style={inputStyle} />
                                    ) : (
                                        <select value={link.from} onChange={(e) => handleUpdateField(idx, 'from', e.target.value)} style={inputStyle}>
                                            <option value="">-- Local Variant --</option>
                                            {availableItems.map(item => (
                                                <option key={item.code} value={item.code}>{item.code || 'unnamed'}</option>
                                            ))}
                                        </select>
                                    )}
                                    <button type="button" onClick={() => handleToggleCustom(idx, 'from', !isFromCustom)} style={{ background: '#4a5568', color: '#fff', border: 'none', padding: '4px', fontSize: '9px', cursor: 'pointer', borderRadius: '2px', whiteSpace: 'nowrap' }}>
                                        {isFromCustom ? 'Dropdown' : 'Custom'}
                                    </button>
                                </div>

                                {/* TO SELECTOR */}
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                    <span style={{ fontSize: '10px', color: '#a0aec0', width: '35px' }}>To:</span>
                                    {isToCustom ? (
                                        <input type="text" placeholder="Custom item code..." value={link.to} onChange={(e) => handleUpdateField(idx, 'to', e.target.value)} style={inputStyle} />
                                    ) : (
                                        <select value={link.to} onChange={(e) => handleUpdateField(idx, 'to', e.target.value)} style={inputStyle}>
                                            <option value="">-- Local Variant --</option>
                                            {availableItems.map(item => (
                                                <option key={item.code} value={item.code}>{item.code || 'unnamed'}</option>
                                            ))}
                                        </select>
                                    )}
                                    <button type="button" onClick={() => handleToggleCustom(idx, 'to', !isToCustom)} style={{ background: '#4a5568', color: '#fff', border: 'none', padding: '4px', fontSize: '9px', cursor: 'pointer', borderRadius: '2px', whiteSpace: 'nowrap' }}>
                                        {isToCustom ? 'Dropdown' : 'Custom'}
                                    </button>
                                </div>

                                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '4px' }}>
                                    <button type="button" onClick={() => onUpdateLinks(evolutionLinks.filter((_, i) => i !== idx))} style={{ background: '#9b2c2c', color: '#fff', border: 'none', padding: '2px 8px', fontSize: '10px', cursor: 'pointer', borderRadius: '3px' }}>
                                        Remove
                                    </button>
                                </div>

                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}