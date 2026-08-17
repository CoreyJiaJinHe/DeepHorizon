import React, { useState, useMemo } from 'react';
import {
    type EvolutionLink,
    type EquipmentData,
    type ResourceTypeKey,
    type EvolutionFodderCostRequirement,
    allResourceTypes
} from '@deephorizon/shared';
import { FodderBlueprintTemplateBrowser } from './FodderBlueprintTemplateBrowser';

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
        <div style={{
            display: 'flex',
            flexDirection: 'column',
            width: '100%',
            maxWidth: '100%',
            boxSizing: 'border-box',
            gap: '10px', overflowX:'hidden'
        }}>
            {/* SIDEBAR HEADER */}
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                width: '100%',
                boxSizing: 'border-box',
                gap: '8px'
            }}>
                <span style={{ fontWeight: 'bold', fontSize: '14px', whiteSpace: 'nowrap' }}>
                    🔗 Evolution Links ({evolutionLinks.length})
                </span>
                <button
                    type="button"
                    onClick={handleAddLink}
                    style={{
                        background: '#0f766e',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '4px',
                        padding: '5px 10px',
                        fontSize: '11px',
                        fontWeight: 'bold',
                        cursor: 'pointer',
                        flexShrink: 0
                    }}
                >
                    + Add Link
                </button>
            </div>

            {/* SIDEBAR CARDS LIST */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '100%', boxSizing: 'border-box', overflowX:'hidden'}}>
                {evolutionLinks.length === 0 ? (
                    <div style={{ fontSize: '12px', color: '#64748b', fontStyle: 'italic', padding: '8px 0' }}>
                        No evolution links added.
                    </div>
                ) : (
                    evolutionLinks.map((link, idx) => (
                        <EvolutionLinkCard
                            key={idx}
                            link={link}
                            index={idx}
                            onEdit={setEditingLinkIdx}
                            onRemove={handleRemoveLink}
                        />
                    ))
                )}
            </div>

            {/* VIEWPORT MODAL OVERLAY */}
            {editingLinkIdx !== null && evolutionLinks[editingLinkIdx] && (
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

// VIEWPORT MODAL COMPONENT (Fixed overlay outside sidebar flow)
interface EvolutionLinkEditorModalProps {
    isOpen: boolean;
    linkIdx: number;
    link: EvolutionLink;
    schema: any;
    equipmentFamily: any;
    availableItems: EquipmentData[];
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

    const isFromItemKnown = useMemo(() => {
        return !link.from || availableItems.some((i) => i.code === link.from);
    }, [link.from, availableItems]);

    const isToItemKnown = useMemo(() => {
        return !link.to || availableItems.some((i) => i.code === link.to);
    }, [link.to, availableItems]);

    const [isFromCustom, setIsFromCustom] = useState(!isFromItemKnown);
    const [isToCustom, setIsToCustom] = useState(!isToItemKnown);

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

    // STYLES WITH STRICT TRUNCATION AND FLEX CONTAINMENT
    const baseInputStyle: React.CSSProperties = {
        background: '#0f172a',
        color: '#f8fafc',
        border: '1px solid #334155',
        borderRadius: '4px',
        padding: '6px 8px',
        fontSize: '12px',
        boxSizing: 'border-box',
        width: '100%',
        minWidth: 0, // Prevents flex children from overflowing due to intrinsic text width
        maxWidth: '100%',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
        overflow: 'hidden'
    };

    const baseButtonStyle: React.CSSProperties = {
        background: '#334155',
        color: '#f8fafc',
        border: 'none',
        borderRadius: '4px',
        padding: '6px 10px',
        fontSize: '11px',
        fontWeight: 600,
        cursor: 'pointer',
        whiteSpace: 'nowrap',
        flexShrink: 0 // Ensures buttons never get squeezed off-screen
    };

    return (
        <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.75)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 1000,
            padding: '16px',
            boxSizing: 'border-box'
        }}>
            <div style={{
                background: '#0f172a',
                border: '1px solid #334155',
                borderRadius: '8px',
                width: '100%',
                maxWidth: '600px',
                maxHeight: '90vh',
                overflowY: 'auto',
                padding: '20px',
                color: '#f8fafc',
                display: 'flex',
                flexDirection: 'column',
                gap: '16px',
                boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)',
                boxSizing: 'border-box'
            }}>
                {/* MODAL HEADER */}
                <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    borderBottom: '1px solid #1e293b',
                    paddingBottom: '12px'
                }}>
                    <h3 style={{ margin: 0, fontSize: '16px', color: '#2dd4bf' }}>
                        Editing Evolution Link #{linkIdx + 1}
                    </h3>
                    <button
                        type="button"
                        onClick={onClose}
                        style={{ background: 'none', border: 'none', color: '#94a3b8', fontSize: '18px', cursor: 'pointer', padding: '0 4px' }}
                    >
                        ✕
                    </button>
                </div>

                {/* EVOLUTION PATH CONFIGURATION */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%', boxSizing: 'border-box' }}>
                    {/* FROM FIELD */}
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center', width: '100%', minWidth: 0 }}>
                        <span style={{ width: '45px', fontSize: '12px', color: '#94a3b8', flexShrink: 0 }}>From:</span>
                        <div style={{ flex: 1, minWidth: 0 }}>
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
                    {/* Inject missing value so the select doesn't fall back to blank */}
                    {link.from && !availableItems.some((i) => i.code === link.from) && (
                        <option value={link.from}>{link.from}</option>
                    )}
                    {availableItems.map((item) => (
                        <option key={item.code} value={item.code}>{item.code || 'unnamed'}</option>
                    ))}
                </select>
                            )}
                        </div>
                        <button
                            type="button"
                            onClick={() => { setIsFromCustom(!isFromCustom); if (isFromCustom) handleFieldChange('from', ''); }}
                            style={baseButtonStyle}
                        >
                            {isFromCustom ? 'Dropdown' : 'Custom'}
                        </button>
                    </div>

                    {/* TO FIELD */}
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center', width: '100%', minWidth: 0 }}>
                        <span style={{ width: '45px', fontSize: '12px', color: '#94a3b8', flexShrink: 0 }}>To:</span>
                        <div style={{ flex: 1, minWidth: 0 }}>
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
                    <option value="__GLOBAL_POPUP_EXPLORER__" style={{ color: '#2dd4bf', fontWeight: 'bold' }}>
                        [Select from Global Schema...]
                    </option>
                    {/* Inject missing value so the select doesn't fall back to blank */}
                    {link.to && !availableItems.some((i) => i.code === link.to) && (
                        <option value={link.to}>{link.to}</option>
                    )}
                    {availableItems.map((item) => (
                        <option key={item.code} value={item.code}>{item.code || 'unnamed'}</option>
                    ))}
                </select>
                            )}
                        </div>
                        <button
                            type="button"
                            onClick={() => { setIsToCustom(!isToCustom); if (isToCustom) handleFieldChange('to', ''); }}
                            style={baseButtonStyle}
                        >
                            {isToCustom ? 'Dropdown' : 'Custom'}
                        </button>
                    </div>
                </div>

                {/* RESOURCE COSTS SECTION */}
                <div style={{ background: '#1e293b', padding: '12px', borderRadius: '6px', border: '1px solid #334155', boxSizing: 'border-box', width: '100%' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={{ fontWeight: 'bold', fontSize: '13px' }}>Resource Costs</span>
                        <button type="button" onClick={handleAddResourceCost} style={{ ...baseButtonStyle, background: '#0f766e' }}>+ Add Resource</button>
                    </div>

                    {(Object.entries(link.resourceCosts || {}) as [ResourceTypeKey, number][]).map(([resKey, amount]) => (
                        <div key={resKey} style={{ display: 'flex', gap: '8px', marginBottom: '6px', alignItems: 'center', width: '100%', minWidth: 0 }}>
                            <div style={{ flex: 1, minWidth: 0 }}>
                                <select
                                    value={resKey}
                                    onChange={(e) => handleUpdateResourceKey(resKey, e.target.value as ResourceTypeKey)}
                                    style={baseInputStyle}
                                >
                                    {allResourceTypes.map((r) => (
                                        <option key={r} value={r} disabled={r !== resKey && r in (link.resourceCosts || {})}>{r}</option>
                                    ))}
                                </select>
                            </div>
                            <input
                                type="number"
                                min="0"
                                value={amount}
                                onChange={(e) => handleUpdateResourceAmount(resKey, parseInt(e.target.value, 10))}
                                style={{ ...baseInputStyle, width: '80px', flexShrink: 0 }}
                            />
                            <button
                                type="button"
                                onClick={() => handleRemoveResourceCost(resKey)}
                                style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', fontSize: '14px', flexShrink: 0 }}
                            >
                                ✕
                            </button>
                        </div>
                    ))}
                </div>

                {/* FODDER REQUIREMENTS SECTION */}
                <div style={{ background: '#1e293b', padding: '12px', borderRadius: '6px', border: '1px solid #334155', boxSizing: 'border-box', width: '100%' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={{ fontWeight: 'bold', fontSize: '13px' }}>Fodder Requirements</span>
                        <button type="button" onClick={handleAddFodderCost} style={{ ...baseButtonStyle, background: '#0f766e' }}>+ Add Fodder</button>
                    </div>

                    {(link.fodderCosts || []).map((item, fIdx) => (
                        <FodderRequirementRow
                            key={fIdx}
                            item={item}
                            schema={schema}
                            equipmentFamily={equipmentFamily}
                            onChange={(updated) => handleUpdateFodderCost(fIdx, updated)}
                            onRemove={() => handleRemoveFodderCost(fIdx)}
                            onOpenBrowser={() => setActiveFodderModalTarget(fIdx)}
                            baseInputStyle={baseInputStyle}
                            baseButtonStyle={baseButtonStyle}
                        />
                    ))}
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '4px' }}>
                    <button
                        type="button"
                        onClick={onClose}
                        style={{ ...baseButtonStyle, background: '#2563eb', padding: '8px 16px', fontSize: '12px' }}
                    >
                        Done / Close
                    </button>
                </div>
            </div>

            {/* NESTED SCHEMAS */}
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

// FODDER ROW WITH SELF-CONTAINED MANUAL STATE
function FodderRequirementRow({
    item,
    schema,
    equipmentFamily,
    onChange,
    onRemove,
    onOpenBrowser,
    baseInputStyle,
    baseButtonStyle
}: {
    item: EvolutionFodderCostRequirement;
    schema: any;
    equipmentFamily: any;
    onChange: (updated: EvolutionFodderCostRequirement) => void;
    onRemove: () => void;
    onOpenBrowser: () => void;
    baseInputStyle: React.CSSProperties;
    baseButtonStyle: React.CSSProperties;
}) {
    const [isManual, setIsManual] = useState(false);

    // Compute all known option codes to check if selection exists in local options
    const isCodeInLocalOptions = useMemo(() => {
        if (!item.fodderEquipmentTemplateCode) return true;

        const familyCodes = (equipmentFamily?.items || []).map(
            (famItem: any) => `${equipmentFamily?.groupCode ? `${equipmentFamily.groupCode}_` : ''}${famItem.code}`
        );
        const schemaCodes = (schema?.equipmentTemplates || [])
            .filter((tmpl: any) => !equipmentFamily?.type || tmpl?.type === equipmentFamily.type)
            .map((tmpl: any) => tmpl.code);

        return familyCodes.includes(item.fodderEquipmentTemplateCode) || schemaCodes.includes(item.fodderEquipmentTemplateCode);
    }, [item.fodderEquipmentTemplateCode, equipmentFamily, schema]);

    return (
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '8px', width: '100%', minWidth: 0 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
                {isManual ? (
                    <div style={{ display: 'flex', gap: '4px', alignItems: 'center', width: '100%', minWidth: 0 }}>
                        <input
                            type="text"
                            value={item.fodderEquipmentTemplateCode}
                            onChange={(e) => onChange({ ...item, fodderEquipmentTemplateCode: e.target.value })}
                            style={baseInputStyle}
                        />
                        <button type="button" onClick={() => setIsManual(false)} style={baseButtonStyle}>
                            Select Options
                        </button>
                    </div>
                ) : (
                    <select
                        value={item.fodderEquipmentTemplateCode}
                        onChange={(e) => {
                            if (e.target.value === '__MANUAL_CUSTOM_STRING__') setIsManual(true);
                            else if (e.target.value === '__GLOBAL_POPUP_EXPLORER__') onOpenBrowser();
                            else onChange({ ...item, fodderEquipmentTemplateCode: e.target.value });
                        }}
                        style={baseInputStyle}
                    >
                        <option value="">-- Add Filtered Fodder Template --</option>
                        <option value="__MANUAL_CUSTOM_STRING__" style={{ color: '#fbbf24', fontWeight: 'bold' }}>
                            [Manual Input Custom String...]
                        </option>
                        <option value="__GLOBAL_POPUP_EXPLORER__" style={{ color: '#2dd4bf', fontWeight: 'bold' }}>
                            [Global Template Browser Modal...]
                        </option>

                        {/* Dynamic option injection when code is picked from Global Browser or non-local template */}
                        {item.fodderEquipmentTemplateCode && !isCodeInLocalOptions && (
                            <option value={item.fodderEquipmentTemplateCode}>
                                {item.fodderEquipmentTemplateCode}
                            </option>
                        )}

                        {(equipmentFamily?.items || []).map((famItem: any, itemIdx: number) => (
                            <option key={itemIdx} value={`${equipmentFamily?.groupCode ? `${equipmentFamily.groupCode}_` : ''}${famItem.code}`} style={{ color: '#fca5a5' }}>
                                {famItem.name} ({famItem.code})
                            </option>
                        ))}
                        {(schema?.equipmentTemplates || [])
                            .filter((tmpl: any) => !equipmentFamily?.type || tmpl?.type === equipmentFamily.type)
                            .map((tmpl: any) => (
                                <option key={tmpl.code} value={tmpl.code}>{tmpl.name || tmpl.code} ({tmpl.code})</option>
                            ))}
                    </select>
                )}
            </div>

            <span style={{ fontSize: '12px', color: '#94a3b8', flexShrink: 0 }}>Qty:</span>
            <input
                type="number"
                min={1}
                value={item.quantity}
                onChange={(e) => onChange({ ...item, quantity: Math.max(1, Number(e.target.value)) })}
                style={{ ...baseInputStyle, width: '55px', flexShrink: 0 }}
            />
            <button
                type="button"
                onClick={onRemove}
                style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', fontSize: '14px', flexShrink: 0 }}
            >
                ✕
            </button>
        </div>
    );
}

// SIDEBAR ITEM CARD
interface EvolutionLinkCardProps {
    link: EvolutionLink;
    index: number;
    onEdit: (index: number) => void;
    onRemove: (index: number) => void;
}
export function EvolutionLinkCard({ link, index, onEdit, onRemove }: EvolutionLinkCardProps) {
    const resourceEntries = Object.entries(link.resourceCosts || {});
    const fodderEntries = link.fodderCosts || [];
    const fodderCount = fodderEntries.length;

    const MAX_VISIBLE_RESOURCES = 2;
    const visibleResources = resourceEntries.slice(0, MAX_VISIBLE_RESOURCES);
    const extraCount = resourceEntries.length - MAX_VISIBLE_RESOURCES;

    const resourceSummaryText = resourceEntries.length > 0
        ? `${visibleResources.map(([k, v]) => `${k}:${v}`).join(', ')}${extraCount > 0 ? ` (+${extraCount} more)` : ''}`
        : '0';

    const resourceTooltip = resourceEntries.length > 0
        ? resourceEntries.map(([k, v]) => `${k}: ${v}`).join('\n')
        : 'No resource costs';

    const fodderTooltip = fodderCount > 0
        ? fodderEntries.map((f) => `${f.fodderEquipmentTemplateCode} (x${f.quantity})`).join('\n')
        : 'No fodder costs';

    const fromText = link.from || '(Empty From)';
    const toText = link.to || '(Empty To)';

    return (
        <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '8px 10px',
            backgroundColor: '#1e293b',
            border: '1px solid #334155',
            borderRadius: '6px',
            width: '100%',
            boxSizing: 'border-box',
            gap: '8px'
        }}>
            {/* STACKED CONTENT CONTAINER */}
            <div style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '2px',
                flex: 1,
                minWidth: 0
            }}>
                {/* ROW 1: FROM ITEM ID */}
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '11px',
                    fontWeight: 'bold',
                    color: '#f8fafc'
                }}>
                    <span style={{ color: '#94a3b8', flexShrink: 0, fontWeight: 'normal', fontSize: '10px' }}>From:</span>
                    <span 
                        title={fromText}
                        style={{
                            display: 'block',
                            maxWidth: '22ch', // HARD INTRINSIC CAP: Stops parent width expansion
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                        }}
                    >
                        {fromText}
                    </span>
                </div>

                {/* ROW 2: TO ITEM ID */}
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '11px',
                    fontWeight: 'bold',
                    color: '#f8fafc'
                }}>
                    <span style={{ color: '#2dd4bf', flexShrink: 0 }}>➔</span>
                    <span 
                        title={toText}
                        style={{
                            display: 'block',
                            maxWidth: '22ch', // HARD INTRINSIC CAP: Truncates reliably at ~22 chars
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                        }}
                    >
                        {toText}
                    </span>
                </div>

                {/* ROW 3: RESOURCE & FODDER SUMMARY */}
                <div style={{
                    fontSize: '10px',
                    color: '#94a3b8',
                    display: 'flex',
                    gap: '6px',
                    alignItems: 'center',
                    marginTop: '2px'
                }}>
                    <span 
                        title={resourceTooltip}
                        style={{
                            display: 'block',
                            maxWidth: '20ch', // HARD INTRINSIC CAP: Resource summary
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            cursor: resourceEntries.length > 0 ? 'help' : 'default'
                        }}
                    >
                        Res: {resourceSummaryText}
                    </span>

                    <span style={{ flexShrink: 0 }}>•</span>

                    <span 
                        title={fodderTooltip}
                        style={{
                            flexShrink: 0,
                            whiteSpace: 'nowrap',
                            cursor: fodderCount > 0 ? 'help' : 'default'
                        }}
                    >
                        Fodder: {fodderCount}
                    </span>
                </div>
            </div>

            {/* ACTION BUTTONS (STRICT FLEX-SHRINK 0) */}
            <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
                <button
                    type="button"
                    onClick={() => onEdit(index)}
                    style={{
                        padding: '4px 8px',
                        background: '#2563eb',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '4px',
                        fontSize: '11px',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap'
                    }}
                >
                    Edit
                </button>
                <button
                    type="button"
                    onClick={() => onRemove(index)}
                    style={{
                        padding: '4px 6px',
                        background: '#dc2626',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '4px',
                        fontSize: '11px',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap'
                    }}
                >
                    ✕
                </button>
            </div>
        </div>
    );
}