import React, { useState } from 'react';
import { 
    type EvolutionLink, 
    type EquipmentData, 
    type ResourceTypeKey,
    type EvolutionFodderCostRequirement 
} from './types';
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
    const [customInputs, setCustomInputs] = useState<Record<number, Record<string, boolean>>>({});
    
    // Tracking active fodder manual mode per link and fodder index: `${linkIdx}-${fodderIdx}`
    const [fodderManualModes, setFodderManualModes] = useState<Record<string, boolean>>({});
    
    // Tracking global template browser modal target for fodder
    const [activeFodderModalTarget, setActiveFodderModalTarget] = useState<{ linkIdx: number; fodderIdx: number } | null>(null);

    // Tracking target link index when browsing global templates for the "To" target
    const [activeToModalLinkIndex, setActiveToModalLinkIndex] = useState<number | null>(null);

    const handleAddLink = () => {
        onUpdateLinks([...evolutionLinks, { from: '', to: '' }]);
    };

    const handleRemoveLink = (index: number) => {
        onUpdateLinks(evolutionLinks.filter((_, i) => i !== index));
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

    // ------------------------------------------------------------------
    // Dynamic Resource Costs Handlers
    // ------------------------------------------------------------------
    const handleAddResourceCost = (linkIdx: number) => {
        const nextLinks = [...evolutionLinks];
        const currentCosts = { ...(nextLinks[linkIdx].resourceCosts || {}) };

        const unusedResource = (allResourceTypes as readonly ResourceTypeKey[]).find(
            res => !(res in currentCosts)
        ) || allResourceTypes[0];

        currentCosts[unusedResource] = 100;

        nextLinks[linkIdx] = { ...nextLinks[linkIdx], resourceCosts: currentCosts };
        onUpdateLinks(nextLinks);
    };

    const handleUpdateResourceKey = (
        linkIdx: number, 
        oldKey: ResourceTypeKey, 
        newKey: ResourceTypeKey
    ) => {
        if (oldKey === newKey) return;

        const nextLinks = [...evolutionLinks];
        const currentCosts = { ...(nextLinks[linkIdx].resourceCosts || {}) };
        const amount = currentCosts[oldKey] ?? 0;

        delete currentCosts[oldKey];
        currentCosts[newKey] = amount;

        nextLinks[linkIdx] = { ...nextLinks[linkIdx], resourceCosts: currentCosts };
        onUpdateLinks(nextLinks);
    };

    const handleUpdateResourceAmount = (
        linkIdx: number, 
        key: ResourceTypeKey, 
        amount: number
    ) => {
        const nextLinks = [...evolutionLinks];
        const currentCosts = { ...(nextLinks[linkIdx].resourceCosts || {}) };

        if (isNaN(amount) || amount < 0) {
            delete currentCosts[key];
        } else {
            currentCosts[key] = amount;
        }

        nextLinks[linkIdx] = {
            ...nextLinks[linkIdx],
            resourceCosts: Object.keys(currentCosts).length > 0 ? currentCosts : undefined
        };
        onUpdateLinks(nextLinks);
    };

    const handleRemoveResourceCost = (linkIdx: number, key: ResourceTypeKey) => {
        const nextLinks = [...evolutionLinks];
        const currentCosts = { ...(nextLinks[linkIdx].resourceCosts || {}) };

        delete currentCosts[key];

        nextLinks[linkIdx] = {
            ...nextLinks[linkIdx],
            resourceCosts: Object.keys(currentCosts).length > 0 ? currentCosts : undefined
        };
        onUpdateLinks(nextLinks);
    };

    // ------------------------------------------------------------------
    // Fodder Costs Handlers
    // ------------------------------------------------------------------
    const toggleFodderManualMode = (linkIdx: number, fodderIdx: number, isManual: boolean) => {
        setFodderManualModes(prev => ({
            ...prev,
            [`${linkIdx}-${fodderIdx}`]: isManual
        }));
    };

    const handleAddFodderCost = (index: number) => {
        const nextLinks = [...evolutionLinks];
        const currentFodder = [...(nextLinks[index].fodderCosts || [])];
        
        currentFodder.push({ fodderEquipmentTemplateCode: '', quantity: 1 });
        nextLinks[index] = { ...nextLinks[index], fodderCosts: currentFodder };
        onUpdateLinks(nextLinks);
    };

    const handleUpdateFodderCost = (
        linkIdx: number, 
        fodderIdx: number, 
        updatedItem: EvolutionFodderCostRequirement
    ) => {
        const nextLinks = [...evolutionLinks];
        const currentFodder = [...(nextLinks[linkIdx].fodderCosts || [])];

        currentFodder[fodderIdx] = updatedItem;

        nextLinks[linkIdx] = { ...nextLinks[linkIdx], fodderCosts: currentFodder };
        onUpdateLinks(nextLinks);
    };

    const handleRemoveFodderCost = (linkIdx: number, fodderIdx: number) => {
        const nextLinks = [...evolutionLinks];
        const currentFodder = (nextLinks[linkIdx].fodderCosts || []).filter((_, i) => i !== fodderIdx);

        nextLinks[linkIdx] = {
            ...nextLinks[linkIdx],
            fodderCosts: currentFodder.length > 0 ? currentFodder : undefined
        };
        onUpdateLinks(nextLinks);
    };

    // Safe reference for modal fodder context
    const activeModalFodderObject = activeFodderModalTarget 
        ? evolutionLinks[activeFodderModalTarget.linkIdx]?.fodderCosts
        : undefined;

    return (
        <div className={styles.evolutionLinksManagerRoot}>
            <div className={styles.evolutionLinksManagerHeader}>
                <span className={styles.evolutionLinksManagerTitle}>
                    🔗 Evolution Links
                </span>
                <button
                    type="button"
                    onClick={handleAddLink}
                    className={styles.evolutionLinksManagerAddBtn}
                >
                    <b>+ Add Link</b>
                </button>
            </div>

            <div className={styles.evolutionLinksManagerContainer}>
                {evolutionLinks.map((link, idx) => {
                    const isFromCustom = !!customInputs[idx]?.[`from_custom`];
                    const isToCustom = !!customInputs[idx]?.[`to_custom`];
                    const activeResourceEntries = Object.entries(link.resourceCosts || {}) as [ResourceTypeKey, number][];

                    return (
                        <div key={idx} className={styles.evolutionLinksManagerCard}>
                            <div className={styles.evolutionLinksManagerRowGroup}>

                                {/* FROM SELECTOR */}
                                <div className={styles.evolutionLinksManagerFormRow}>
                                    <span className={styles.evolutionLinksManagerLabel}>From:</span>
                                    {isFromCustom ? (
                                        <input
                                            type="text"
                                            placeholder="Custom item code..."
                                            value={link.from}
                                            onChange={(e) => handleUpdateField(idx, 'from', e.target.value)}
                                            className={styles.evolutionLinksManagerInput}
                                        />
                                    ) : (
                                        <select
                                            value={link.from}
                                            onChange={(e) => handleUpdateField(idx, 'from', e.target.value)}
                                            className={styles.evolutionLinksManagerSelect}
                                        >
                                            <option value="">-- Local Variant --</option>
                                            {availableItems.map((item) => (
                                                <option key={item.code} value={item.code}>
                                                    {item.code || 'unnamed'}
                                                </option>
                                            ))}
                                        </select>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => handleToggleCustom(idx, 'from', !isFromCustom)}
                                        className={styles.evolutionLinksManagerToggleBtn}
                                    >
                                        {isFromCustom ? 'Dropdown' : 'Custom'}
                                    </button>
                                </div>

                                {/* TO SELECTOR */}
                                <div className={styles.evolutionLinksManagerFormRow}>
                                    <span className={styles.evolutionLinksManagerLabel}>To:</span>
                                    {isToCustom ? (
                                        <input
                                            type="text"
                                            placeholder="Custom item code..."
                                            value={link.to}
                                            onChange={(e) => handleUpdateField(idx, 'to', e.target.value)}
                                            className={styles.evolutionLinksManagerInput}
                                        />
                                    ) : (
                                        <select
                                            value={link.to}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                if (val === '__GLOBAL_POPUP_EXPLORER__') {
                                                    setActiveToModalLinkIndex(idx);
                                                } else {
                                                    handleUpdateField(idx, 'to', val);
                                                }
                                            }}
                                            className={styles.evolutionLinksManagerSelect}
                                        >
                                            <option value="">-- Local Variant --</option>
                                            <option value="__GLOBAL_POPUP_EXPLORER__" style={{ color: '#4fd1c5', fontWeight: 'bold' }}>
                                                [Select from Global Schema...]
                                            </option>
                                            {availableItems.map((item) => (
                                                <option key={item.code} value={item.code}>
                                                    {item.code || 'unnamed'}
                                                </option>
                                            ))}
                                        </select>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => handleToggleCustom(idx, 'to', !isToCustom)}
                                        className={styles.evolutionLinksManagerToggleBtn}
                                    >
                                        {isToCustom ? 'Dropdown' : 'Custom'}
                                    </button>
                                </div>

                                {/* DYNAMIC RESOURCE COSTS SECTION */}
                                <div className={styles.evolutionLinksManagerSection}>
                                    <div className={styles.evolutionLinksManagerSubHeader}>
                                        <span className={styles.evolutionLinksManagerSubTitle}>Resource Costs</span>
                                        <button
                                            type="button"
                                            onClick={() => handleAddResourceCost(idx)}
                                            className={styles.evolutionLinksManagerSubAddBtn}
                                        >
                                            + Add Resource
                                        </button>
                                    </div>

                                    {activeResourceEntries.map(([resKey, amount]) => (
                                        <div key={resKey} className={styles.evolutionLinksManagerFodderRow}>
                                            <select
                                                value={resKey}
                                                onChange={(e) => handleUpdateResourceKey(
                                                    idx, 
                                                    resKey, 
                                                    e.target.value as ResourceTypeKey
                                                )}
                                                className={styles.evolutionLinksManagerSelect}
                                            >
                                                {allResourceTypes.map((r) => (
                                                    <option 
                                                        key={r} 
                                                        value={r} 
                                                        disabled={r !== resKey && r in (link.resourceCosts || {})}
                                                    >
                                                        {r}
                                                    </option>
                                                ))}
                                            </select>
                                            <input
                                                type="number"
                                                min="0"
                                                placeholder="Amount"
                                                value={amount}
                                                onChange={(e) => handleUpdateResourceAmount(
                                                    idx, 
                                                    resKey, 
                                                    parseInt(e.target.value, 10)
                                                )}
                                                className={styles.evolutionLinksManagerQtyInput}
                                            />
                                            <button
                                                type="button"
                                                onClick={() => handleRemoveResourceCost(idx, resKey)}
                                                className={styles.evolutionLinksManagerRemoveSubBtn}
                                            >
                                                ✕
                                            </button>
                                        </div>
                                    ))}
                                </div>

                                {/* FODDER / CATALYST COSTS SECTION */}
                                <div className={styles.evolutionLinksManagerSection}>
                                    <div className={styles.evolutionLinksManagerSubHeader}>
                                        <span className={styles.evolutionLinksManagerSubTitle}>Fodder / Blueprint Requirements</span>
                                        <button
                                            type="button"
                                            onClick={() => handleAddFodderCost(idx)}
                                            className={styles.evolutionLinksManagerSubAddBtn}
                                        >
                                            + Add Fodder
                                        </button>
                                    </div>

                                    {(link.fodderCosts || []).map((item, fIdx) => {
                                        const isManual = !!fodderManualModes[`${idx}-${fIdx}`];

                                        return (
                                            <div key={fIdx} style={{ display: 'flex', gap: '4px', alignItems: 'center', marginBottom: '6px' }}>
                                                {isManual ? (
                                                    <div style={{ display: 'flex', gap: '4px', flexGrow: 1, alignItems: 'center' }}>
                                                        <input
                                                            type="text"
                                                            placeholder="Enter Custom Code String..."
                                                            value={item.fodderEquipmentTemplateCode}
                                                            onChange={(e) => handleUpdateFodderCost(idx, fIdx, { ...item, fodderEquipmentTemplateCode: e.target.value })}
                                                            style={{ flexGrow: 1, background: '#1a202c', color: '#fff', border: '1px solid #4a5568', padding: '2px', fontSize: '11px', height: '22px' }}
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={() => toggleFodderManualMode(idx, fIdx, false)}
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
                                                                toggleFodderManualMode(idx, fIdx, true);
                                                            } else if (val === '__GLOBAL_POPUP_EXPLORER__') {
                                                                setActiveFodderModalTarget({ linkIdx: idx, fodderIdx: fIdx });
                                                            } else {
                                                                handleUpdateFodderCost(idx, fIdx, { ...item, fodderEquipmentTemplateCode: val });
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
                                                            <option 
                                                                key={`fam-opt-${famItem.code}-${itemIdx}`} 
                                                                value={`${equipmentFamily?.groupCode ? `${equipmentFamily.groupCode}_` : ''}${famItem.code}`} 
                                                                style={{ color: '#fc8181' }}
                                                            >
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
                                                    onChange={(e) => handleUpdateFodderCost(idx, fIdx, { ...item, quantity: Math.max(1, Number(e.target.value)) })}
                                                    style={{ width: '45px', background: '#1a202c', color: '#fff', border: '1px solid #4a5568', padding: '2px', fontSize: '11px' }}
                                                />

                                                <button
                                                    type="button"
                                                    onClick={() => handleRemoveFodderCost(idx, fIdx)}
                                                    style={{ background: 'none', border: 'none', color: '#e53e3e', cursor: 'pointer', fontSize: '12px', marginLeft: '4px' }}
                                                >
                                                    ✕
                                                </button>
                                            </div>
                                        );
                                    })}
                                </div>

                                {/* REMOVE LINK ACTION */}
                                <div className={styles.evolutionLinksManagerActionRow}>
                                    <button
                                        type="button"
                                        onClick={() => handleRemoveLink(idx)}
                                        className={styles.evolutionLinksManagerRemoveBtn}
                                    >
                                        <b>Remove Link</b>
                                    </button>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* MODAL FOR FODDER SELECT */}
            <FodderBlueprintTemplateBrowser
                isOpen={activeFodderModalTarget !== null}
                onClose={() => setActiveFodderModalTarget(null)}
                schema={schema}
                currentFodderCosts={activeModalFodderObject || []}
                onSelect={(chosenCode) => {
                    if (activeFodderModalTarget !== null) {
                        const { linkIdx, fodderIdx } = activeFodderModalTarget;
                        const currentItem = evolutionLinks[linkIdx]?.fodderCosts?.[fodderIdx];
                        if (currentItem) {
                            handleUpdateFodderCost(linkIdx, fodderIdx, {
                                ...currentItem,
                                fodderEquipmentTemplateCode: chosenCode,
                            });
                        }
                    }
                    setActiveFodderModalTarget(null);
                }}
            />

            {/* MODAL FOR OUT-OF-FAMILY "TO" TARGET SELECT */}
            <FodderBlueprintTemplateBrowser
                isOpen={activeToModalLinkIndex !== null}
                onClose={() => setActiveToModalLinkIndex(null)}
                schema={schema}
                currentFodderCosts={[]}
                onSelect={(chosenCode) => {
                    if (activeToModalLinkIndex !== null) {
                        handleUpdateField(activeToModalLinkIndex, 'to', chosenCode);
                    }
                    setActiveToModalLinkIndex(null);
                }}
            />
        </div>
    );
}