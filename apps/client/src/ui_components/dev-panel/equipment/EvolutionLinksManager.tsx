import React, { useState } from 'react';
import { 
    type EvolutionLink, 
    type EquipmentData, 
    type ResourceTypeKey,
    type EvolutionFodderCostRequirement 
} from '@deephorizon/shared';
import { allResourceTypes } from '@deephorizon/shared';
import { FodderBlueprintTemplateBrowser } from './FodderBlueprintTemplateBrowser'; 
import styles from './EvolutionLinksManager.module.css';

interface EvolutionLinksManagerProps {
    evolutionLinks: EvolutionLink[];
    availableItems: EquipmentData[];
    schema: any; 
    equipmentFamily?: any; 
    onUpdateLinks: (links: EvolutionLink[]) => void;
}

export function EvolutionLinksManager({ 
    evolutionLinks, 
    availableItems, 
    schema,
    equipmentFamily,
    onUpdateLinks 
}: EvolutionLinksManagerProps) {
    const [editingLinkIdx, setEditingLinkIdx] = useState<number | null>(null);

    const handleAddLink = () => {
        const nextLinks = [...evolutionLinks, { from: '', to: '' }];
        onUpdateLinks(nextLinks);
        setEditingLinkIdx(nextLinks.length - 1);
    };

    const handleRemoveLink = (index: number) => {
        onUpdateLinks(evolutionLinks.filter((_, i) => i !== index));
        if (editingLinkIdx === index) setEditingLinkIdx(null);
    };

    const handleUpdateSingleLink = (index: number, updatedLink: EvolutionLink) => {
        const nextLinks = [...evolutionLinks];
        nextLinks[index] = updatedLink;
        onUpdateLinks(nextLinks);
    };
return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', width: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 'bold', fontSize: '15px', color: '#f8fafc' }}>🔗 Evolution Links</span>
                <button
                    type="button"
                    onClick={handleAddLink}
                    style={{
                        background: '#0f766e',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '4px',
                        padding: '6px 12px',
                        fontSize: '12px',
                        cursor: 'pointer'
                    }}
                >
                    <b>+ Add Link</b>
                </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {evolutionLinks.map((link, idx) => (
                    <EvolutionLinkCard
                        key={idx}
                        link={link}
                        index={idx}
                        onEdit={setEditingLinkIdx}
                        onRemove={handleRemoveLink}
                    />
                ))}
            </div>

            {editingLinkIdx !== null && (
                <EvolutionLinkEditorModal
                    isOpen={true}
                    linkIdx={editingLinkIdx}
                    link={evolutionLinks[editingLinkIdx]}
                    schema={schema}
                    equipmentFamily={equipmentFamily}
                    availableItems={availableItems}
                    onClose={() => setEditingLinkIdx(null)}
                    onUpdateLink={(updated) => handleUpdateSingleLink(editingLinkIdx, updated)}
                />
            )}
        </div>
    );
}


interface EvolutionLinkEditorModalProps {
    isOpen: boolean;
    linkIdx: number;
    link: EvolutionLink;
    schema: any;
    equipmentFamily: any;
    availableItems: any[];
    onClose: () => void;
    onUpdateLink: (updatedLink: EvolutionLink) => void;
}

export function EvolutionLinkEditorModal({
    isOpen,
    linkIdx,
    link,
    schema,
    equipmentFamily,
    availableItems,
    onClose,
    onUpdateLink,
}: EvolutionLinkEditorModalProps) {
    if (!isOpen || !link) return null;

    const [isFromCustom, setIsFromCustom] = useState(false);
    const [isToCustom, setIsToCustom] = useState(false);
    const [fodderManualModes, setFodderManualModes] = useState<Record<number, boolean>>({});
    
    const [activeFodderModalTarget, setActiveFodderModalTarget] = useState<number | null>(null);
    const [isToModalOpen, setIsToModalOpen] = useState<boolean>(false);

    const handleFieldChange = (direction: 'from' | 'to', value: string) => {
        onUpdateLink({ ...link, [direction]: value });
    };

    // --- Resource Handlers ---
    const handleAddResourceCost = () => {
        const currentCosts = { ...(link.resourceCosts || {}) };
        const unusedResource = (allResourceTypes as readonly ResourceTypeKey[]).find(
            res => !(res in currentCosts)
        ) || allResourceTypes[0];

        currentCosts[unusedResource] = 100;
        onUpdateLink({ ...link, resourceCosts: currentCosts });
    };

    const handleUpdateResourceKey = (oldKey: ResourceTypeKey, newKey: ResourceTypeKey) => {
        if (oldKey === newKey) return;
        const currentCosts = { ...(link.resourceCosts || {}) };
        const amount = currentCosts[oldKey] ?? 0;

        delete currentCosts[oldKey];
        currentCosts[newKey] = amount;
        onUpdateLink({ ...link, resourceCosts: currentCosts });
    };

    const handleUpdateResourceAmount = (key: ResourceTypeKey, amount: number) => {
        const currentCosts = { ...(link.resourceCosts || {}) };
        if (isNaN(amount) || amount < 0) {
            delete currentCosts[key];
        } else {
            currentCosts[key] = amount;
        }
        onUpdateLink({
            ...link,
            resourceCosts: Object.keys(currentCosts).length > 0 ? currentCosts : undefined
        });
    };

    const handleRemoveResourceCost = (key: ResourceTypeKey) => {
        const currentCosts = { ...(link.resourceCosts || {}) };
        delete currentCosts[key];
        onUpdateLink({
            ...link,
            resourceCosts: Object.keys(currentCosts).length > 0 ? currentCosts : undefined
        });
    };

    // --- Fodder Handlers ---
    const handleAddFodderCost = () => {
        const currentFodder = [...(link.fodderCosts || [])];
        currentFodder.push({ fodderEquipmentTemplateCode: '', quantity: 1 });
        onUpdateLink({ ...link, fodderCosts: currentFodder });
    };

    const handleUpdateFodderCost = (fodderIdx: number, updatedItem: EvolutionFodderCostRequirement) => {
        const currentFodder = [...(link.fodderCosts || [])];
        currentFodder[fodderIdx] = updatedItem;
        onUpdateLink({ ...link, fodderCosts: currentFodder });
    };

    const handleRemoveFodderCost = (fodderIdx: number) => {
        const currentFodder = (link.fodderCosts || []).filter((_, i) => i !== fodderIdx);
        onUpdateLink({
            ...link,
            fodderCosts: currentFodder.length > 0 ? currentFodder : undefined
        });
    };
const baseInputStyle = {
        background: '#0f172a',
        color: '#f8fafc',
        border: '1px solid #334155',
        borderRadius: '4px',
        padding: '6px 8px',
        fontSize: '12px',
        flexGrow: 1
    };

    const baseButtonStyle = {
        background: '#334155',
        color: '#f8fafc',
        border: 'none',
        borderRadius: '4px',
        padding: '6px 10px',
        fontSize: '12px',
        cursor: 'pointer'
    };

    return (
        <div style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.75)', display: 'flex',
            justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '20px'
        }}>
            <div style={{
                background: '#0f172a', border: '1px solid #334155', borderRadius: '8px',
                width: '100%', maxWidth: '650px', maxHeight: '90vh', overflowY: 'auto',
                padding: '24px', color: '#f8fafc', display: 'flex', flexDirection: 'column', gap: '16px',
                boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)'
            }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #1e293b', paddingBottom: '12px' }}>
                    <h3 style={{ margin: 0, fontSize: '18px', color: '#2dd4bf' }}>
                        Editing Evolution Link #{linkIdx + 1}
                    </h3>
                    <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', color: '#94a3b8', fontSize: '18px', cursor: 'pointer' }}>
                        ✕
                    </button>
                </div>

                {/* FROM / TO CONFIGURATION */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <span style={{ width: '50px', fontSize: '12px', color: '#94a3b8' }}>From:</span>
                        {isFromCustom ? (
                            <input
                                type="text"
                                placeholder="Custom item code..."
                                value={link.from}
                                onChange={(e) => handleFieldChange('from', e.target.value)}
                                style={baseInputStyle}
                            />
                        ) : (
                            <select
                                value={link.from}
                                onChange={(e) => handleFieldChange('from', e.target.value)}
                                style={baseInputStyle}
                            >
                                <option value="">-- Local Variant --</option>
                                {availableItems.map((item) => (
                                    <option key={item.code} value={item.code}>{item.code || 'unnamed'}</option>
                                ))}
                            </select>
                        )}
                        <button type="button" onClick={() => { setIsFromCustom(!isFromCustom); if (isFromCustom) handleFieldChange('from', ''); }} style={baseButtonStyle}>
                            {isFromCustom ? 'Dropdown' : 'Custom'}
                        </button>
                    </div>

                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <span style={{ width: '50px', fontSize: '12px', color: '#94a3b8' }}>To:</span>
                        {isToCustom ? (
                            <input
                                type="text"
                                placeholder="Custom item code..."
                                value={link.to}
                                onChange={(e) => handleFieldChange('to', e.target.value)}
                                style={baseInputStyle}
                            />
                        ) : (
                            <select
                                value={link.to}
                                onChange={(e) => {
                                    if (e.target.value === '__GLOBAL_POPUP_EXPLORER__') setIsToModalOpen(true);
                                    else handleFieldChange('to', e.target.value);
                                }}
                                style={baseInputStyle}
                            >
                                <option value="">-- Local Variant --</option>
                                <option value="__GLOBAL_POPUP_EXPLORER__" style={{ color: '#2dd4bf', fontWeight: 'bold' }}>[Select from Global Schema...]</option>
                                {availableItems.map((item) => (
                                    <option key={item.code} value={item.code}>{item.code || 'unnamed'}</option>
                                ))}
                            </select>
                        )}
                        <button type="button" onClick={() => { setIsToCustom(!isToCustom); if (isToCustom) handleFieldChange('to', ''); }} style={baseButtonStyle}>
                            {isToCustom ? 'Dropdown' : 'Custom'}
                        </button>
                    </div>
                </div>

                {/* RESOURCE COSTS SECTION */}
                <div style={{ background: '#1e293b', padding: '12px', borderRadius: '6px', border: '1px solid #334155' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={{ fontWeight: 'bold', fontSize: '13px' }}>Resource Costs</span>
                        <button type="button" onClick={handleAddResourceCost} style={{ ...baseButtonStyle, background: '#0f766e', fontSize: '11px' }}>+ Add Resource</button>
                    </div>

                    {(Object.entries(link.resourceCosts || {}) as [ResourceTypeKey, number][]).map(([resKey, amount]) => (
                        <div key={resKey} style={{ display: 'flex', gap: '8px', marginBottom: '6px', alignItems: 'center' }}>
                            <select value={resKey} onChange={(e) => handleUpdateResourceKey(resKey, e.target.value as ResourceTypeKey)} style={baseInputStyle}>
                                {allResourceTypes.map((r) => (
                                    <option key={r} value={r} disabled={r !== resKey && r in (link.resourceCosts || {})}>{r}</option>
                                ))}
                            </select>
                            <input type="number" min="0" value={amount} onChange={(e) => handleUpdateResourceAmount(resKey, parseInt(e.target.value, 10))} style={{ ...baseInputStyle, width: '80px', flexGrow: 0 }} />
                            <button type="button" onClick={() => handleRemoveResourceCost(resKey)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', fontSize: '14px' }}>✕</button>
                        </div>
                    ))}
                </div>

                {/* FODDER REQUIREMENTS SECTION */}
                <div style={{ background: '#1e293b', padding: '12px', borderRadius: '6px', border: '1px solid #334155' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={{ fontWeight: 'bold', fontSize: '13px' }}>Fodder Requirements</span>
                        <button type="button" onClick={handleAddFodderCost} style={{ ...baseButtonStyle, background: '#0f766e', fontSize: '11px' }}>+ Add Fodder</button>
                    </div>

                    {(link.fodderCosts || []).map((item, fIdx) => {
                        const isManual = !!fodderManualModes[fIdx];
                        return (
                            <div key={fIdx} style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '8px' }}>
                                {isManual ? (
                                    <div style={{ display: 'flex', gap: '4px', flexGrow: 1, alignItems: 'center' }}>
                                        <input
                                            type="text"
                                            value={item.fodderEquipmentTemplateCode}
                                            onChange={(e) => handleUpdateFodderCost(fIdx, { ...item, fodderEquipmentTemplateCode: e.target.value })}
                                            style={baseInputStyle}
                                        />
                                        <button type="button" onClick={() => setFodderManualModes(p => ({ ...p, [fIdx]: false }))} style={baseButtonStyle}>Select Options</button>
                                    </div>
                                ) : (
                                    <select
                                        value={item.fodderEquipmentTemplateCode}
                                        onChange={(e) => {
                                            if (e.target.value === '__MANUAL_CUSTOM_STRING__') setFodderManualModes(p => ({ ...p, [fIdx]: true }));
                                            else if (e.target.value === '__GLOBAL_POPUP_EXPLORER__') setActiveFodderModalTarget(fIdx);
                                            else handleUpdateFodderCost(fIdx, { ...item, fodderEquipmentTemplateCode: e.target.value });
                                        }}
                                        style={baseInputStyle}
                                    >
                                        <option value="">-- Add Filtered Fodder Template --</option>
                                        <option value="__MANUAL_CUSTOM_STRING__" style={{ color: '#fbbf24', fontWeight: 'bold' }}>[Manual Input Custom String...]</option>
                                        <option value="__GLOBAL_POPUP_EXPLORER__" style={{ color: '#2dd4bf', fontWeight: 'bold' }}>[Global Template Browser Modal...]</option>
                                        {(equipmentFamily?.items || []).map((famItem: any, itemIdx: number) => (
                                            <option key={itemIdx} value={`${equipmentFamily?.groupCode ? `${equipmentFamily.groupCode}_` : ''}${famItem.code}`} style={{ color: '#fca5a5' }}>
                                                {famItem.name} ({famItem.code})
                                            </option>
                                        ))}
                                        {(schema?.equipmentTemplates || []).filter((tmpl: any) => !equipmentFamily?.type || tmpl?.type === equipmentFamily.type).map((tmpl: any) => (
                                            <option key={tmpl.code} value={tmpl.code}>{tmpl.name || tmpl.code} ({tmpl.code})</option>
                                        ))}
                                    </select>
                                )}
                                <span style={{ fontSize: '12px', color: '#94a3b8' }}>Qty:</span>
                                <input
                                    type="number"
                                    min={1}
                                    value={item.quantity}
                                    onChange={(e) => handleUpdateFodderCost(fIdx, { ...item, quantity: Math.max(1, Number(e.target.value)) })}
                                    style={{ width: '55px', ...baseInputStyle, flexGrow: 0 }}
                                />
                                <button type="button" onClick={() => handleRemoveFodderCost(fIdx)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', fontSize: '14px' }}>✕</button>
                            </div>
                        );
                    })}
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '8px' }}>
                    <button type="button" onClick={onClose} style={{ background: '#2563eb', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: '4px', fontWeight: 'bold', fontSize: '13px', cursor: 'pointer' }}>
                        Done / Close
                    </button>
                </div>
            </div>

            {/* NESTED BROWSERS */}
            <FodderBlueprintTemplateBrowser
                isOpen={activeFodderModalTarget !== null}
                onClose={() => setActiveFodderModalTarget(null)}
                schema={schema}
                currentFodderCosts={link.fodderCosts || []}
                onSelect={(chosenCode) => {
                    if (activeFodderModalTarget !== null) {
                        const currentItem = link.fodderCosts?.[activeFodderModalTarget];
                        if (currentItem) handleUpdateFodderCost(activeFodderModalTarget, { ...currentItem, fodderEquipmentTemplateCode: chosenCode });
                    }
                    setActiveFodderModalTarget(null);
                }}
            />
            <FodderBlueprintTemplateBrowser
                isOpen={isToModalOpen}
                onClose={() => setIsToModalOpen(false)}
                schema={schema}
                currentFodderCosts={[]}
                onSelect={(chosenCode) => {
                    handleFieldChange('to', chosenCode);
                    setIsToModalOpen(false);
                }}
            />
        </div>
    );
}

interface EvolutionLinkCardProps {
    link: EvolutionLink;
    index: number;
    onEdit: (index: number) => void;
    onRemove: (index: number) => void;
}

export function EvolutionLinkCard({ link, index, onEdit, onRemove }: EvolutionLinkCardProps) {
    const resourceEntries = Object.entries(link.resourceCosts || {});
    const fodderCount = link.fodderCosts?.length || 0;

    return (
        <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '10px 14px',
            backgroundColor: '#1e293b',
            border: '1px solid #334155',
            borderRadius: '6px',
            marginBottom: '8px'
        }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div style={{ fontWeight: 'bold', color: '#f8fafc', fontSize: '13px' }}>
                    {link.from || '(Empty From)'} ➔ {link.to || '(Empty To)'}
                </div>
                <div style={{ fontSize: '11px', color: '#94a3b8', display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <span>Resources: {resourceEntries.length ? resourceEntries.map(([k, v]) => `${k}: ${v}`).join(', ') : 'None'}</span>
                    <span>•</span>
                    <span>Fodder Requirements: {fodderCount}</span>
                </div>
            </div>
            
            <div style={{ display: 'flex', gap: '8px' }}>
                <button
                    type="button"
                    onClick={() => onEdit(index)}
                    style={{
                        padding: '4px 12px',
                        background: '#2563eb',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '4px',
                        fontSize: '12px',
                        cursor: 'pointer'
                    }}
                >
                    Edit
                </button>
                <button
                    type="button"
                    onClick={() => onRemove(index)}
                    style={{
                        padding: '4px 8px',
                        background: '#dc2626',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '4px',
                        fontSize: '12px',
                        cursor: 'pointer'
                    }}
                >
                    ✕
                </button>
            </div>
        </div>
    );
}