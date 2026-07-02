import { useState } from 'react';
import { ProgressionTierCard, } from './ProgressionTierCard';
import { BaseStatsMatrix } from './BaseStatsMatrix';
import { AllowedEquipmentManager } from './AllowedEquipmentManager';
import { HardpointLayoutManager, } from './HardpointLayoutManager';
import { CustomEvolutionManager, } from './CustomEvolutionManager';

import { type CustomEvolution, type Variant, type ClassTierDefinition } from "../types"

// --- Types & Constants ---
interface VariantCardProps {
    variant: Variant;
    vIdx: number;
    shipData: any;
    schema: {
        resourceTypes: string[];
        equipmentTypes: string[];
        equipmentTemplates: { code: string; type: string }[];
        speeds: string[];
        ranges: string[];
    };
    onUpdateVariant: (updatedFields: Partial<Variant>) => void;
    onRemoveVariant: () => void;
    onToggleDisabledTier: (tierIndex: number) => void;
    onToggleOverrideType: (type: 'stats' | 'allowedEquipmentTypes' | 'equipment' | 'variantEvolutions' | 'customEvolutions') => void;
    // onCustomEvolutionChange: (evoIdx: number, field: keyof CustomEvolution, value: any) => void;
}
const BASE_STATS = ['hp', 'firepower', 'torpedo', 'aa', 'armor', 'evasion', 'asw', 'los', 'luck'];
const CAP_STATS = ['capFirepower', 'capTorpedo', 'capAA', 'capArmor', 'capEvasion', 'capASW', 'capLOS', 'capLuck'];

// --- Pure Transformer Helpers ---
/** Maps CustomEvolution schemas into UI layout expectations (ClassTierDefinition) */
function mapToUIAdapter(customEvo: CustomEvolution, tIdx: number, baselineYear: number): ClassTierDefinition {
    return {
        tierIndex: customEvo.tierIndex ?? (tIdx + 1),
        requiredShipLevel: customEvo.requiredShipLevel ?? ((tIdx + 1) * 10),
        evolutionCosts: customEvo.evolutionCosts && customEvo.evolutionCosts.length
            ? customEvo.evolutionCosts
            : [
                { resourceType: 'fuel', amount: 100 },
                { resourceType: 'ammo', amount: 100 }
            ],
        // Inject toLaunchYear safely into stat overrides for the UI form field
        statOverrides: {
            ...(customEvo.statOverrides || {}),
            launchYear: customEvo.toLaunchYear ?? baselineYear,
        },
        defaultEquipmentSlots: customEvo.defaultEquipmentSlots,
        suffix: customEvo.toSuffix || 'Refit', // Send toSuffix value down to UI 'suffix' slot
        // Pass down variant definitions if specified, otherwise fall back gracefully
        allowedEquipmentTypes: customEvo.allowedEquipmentTypes
    };
}

/** Sanitizes and enforces structural type purity on updated tier states */
function createSterileEvo(updatedTier: any, customEvo: CustomEvolution, fallbackYear: number): CustomEvolution {
    // 1. Clean out the launchYear tracking from statOverrides
    const { launchYear, ...cleanStatOverrides } = updatedTier.statOverrides || {};

    // 2. Build a completely fresh item reference, explicitly choosing what keys are allowed
    const sterileEvo: CustomEvolution = {
        tierIndex: updatedTier.tierIndex,
        requiredShipLevel: updatedTier.requiredShipLevel,
        evolutionCosts: updatedTier.evolutionCosts?.length
            ? updatedTier.evolutionCosts
            : (customEvo.evolutionCosts?.length ? customEvo.evolutionCosts : undefined),
        statOverrides: Object.keys(cleanStatOverrides).length ? (cleanStatOverrides as Record<string, number>) : (updatedTier.statOverrides || {}),
        defaultEquipmentSlots: updatedTier.defaultEquipmentSlots,
        allowedEquipmentTypes: updatedTier.allowedEquipmentTypes !== undefined ? updatedTier.allowedEquipmentTypes : (customEvo.allowedEquipmentTypes || undefined),

        // Transfer historical keys from customEvo if they exist
        comment: customEvo.comment,
        toClassName: customEvo.toClassName,
        toVariantName: customEvo.toVariantName,

        // Map the UI value strictly to your target key
        toSuffix: updatedTier.suffix || undefined,
        toLaunchYear: launchYear !== undefined ? Number(launchYear) : fallbackYear
    };

    // 3. Absolute scorched-earth deletion on any prototype/accidental properties
    delete (sterileEvo as any).suffix;
    delete (sterileEvo as any).launchYear;

    return sterileEvo;
}

// --- Component ---
export function VariantCard({
    variant,
    vIdx,
    shipData,
    schema,
    onUpdateVariant,
    onRemoveVariant,
    onToggleDisabledTier,
    onToggleOverrideType
}: VariantCardProps) {
    // --- Local Tab and Collapse Navigation State ---
    const [activeTab, setActiveTab] = useState<string>('');
    const [collapsedTiers, setCollapsedTiers] = useState<Record<number, boolean>>({});
    const [isEditing, setIsEditing] = useState<boolean>(false); // <-- Tracks visibility of configurations

    const toggleTierCollapse = (tIdx: number) => {
        setCollapsedTiers(prev => ({ ...prev, [tIdx]: !prev[tIdx] }));
    };

    // --- Action Handlers ---
    const handleAddVariantTier = () => {
        const nextTierIndex = (variant.variantEvolutions?.length || 0) + 1;

        // 1. Replicate our runtime array lists for the variant block
        const defaultStatOverrides: Record<string, number> = {};

        // Check variant overrides first, fallback to class shipData, then add relative modifications
        BASE_STATS.forEach(stat => {
            const variantBase = variant.statOverrides?.[stat];
            const classBase = shipData?.[stat] || 0;
            const currentBase = Number(variantBase !== undefined ? variantBase : classBase);

            defaultStatOverrides[stat] = currentBase + 2;
        });

        CAP_STATS.forEach(cap => {
            const variantCap = variant.statOverrides?.[cap];
            const classCap = shipData?.[cap] || 0;
            const currentCap = Number(variantCap !== undefined ? variantCap : classCap);

            defaultStatOverrides[cap] = currentCap + 4;
        });

        const newLinearEvo: CustomEvolution = {
            tierIndex: nextTierIndex,
            requiredShipLevel: nextTierIndex * 10, // Keeps level logic scaling identically
            toSuffix: 'Refit',
            toLaunchYear: variant.launchYear || shipData.launchYear,
            comment: '',
            evolutionCosts: [
                { resourceType: 'fuel', amount: 100 },
                { resourceType: 'ammo', amount: 100 }
            ],
            statOverrides: defaultStatOverrides,
            defaultEquipmentSlots: variant.hasEquipment && variant.defaultEquipmentSlots ? variant.defaultEquipmentSlots : (shipData.defaultEquipmentSlots || undefined),
            allowedEquipmentTypes: variant.hasAllowedEquipmentTypes && variant.allowedEquipmentTypes ? variant.allowedEquipmentTypes : (shipData.allowedEquipmentTypes || undefined)
        };

        onUpdateVariant({
            variantEvolutions: [...(variant.variantEvolutions || []), newLinearEvo]
        });
    };

    const handleUpdateVariantTier = (tIdx: number, updatedTier: any, customEvo: CustomEvolution, fallbackYear: number) => {
        const updatedEvos = [...(variant.variantEvolutions || [])];
        updatedEvos[tIdx] = createSterileEvo(updatedTier, customEvo, fallbackYear);
        onUpdateVariant({ variantEvolutions: updatedEvos });
    };



    const handleUpdateTierComment = (tIdx: number, customEvo: CustomEvolution, value: string) => {
        const updatedEvos = [...(variant.variantEvolutions || [])];
        updatedEvos[tIdx] = { ...customEvo, comment: value };
        onUpdateVariant({ variantEvolutions: updatedEvos });
    };

    const handleUpdateTierIndex = (tIdx: number, customEvo: CustomEvolution, value: number) => {
        const updatedEvos = [...(variant.variantEvolutions || [])];
        updatedEvos[tIdx] = { ...customEvo, tierIndex: value };
        onUpdateVariant({ variantEvolutions: updatedEvos });
    };

    const handleRemoveVariantTier = (tIdx: number) => {
        const updatedEvos = variant.variantEvolutions!.filter((_, idx) => idx !== tIdx);
        onUpdateVariant({ variantEvolutions: updatedEvos });
    };

    const handleSlotChange = (slotIndex: number, equipmentCode: string) => {
        const currentSlots = variant.defaultEquipmentSlots || [];
        const filtered = currentSlots.filter(s => s.slotIndex !== slotIndex);
        const updatedSlots = equipmentCode
            ? [...filtered, { slotIndex, equipmentCode }].sort((a, b) => a.slotIndex - b.slotIndex)
            : filtered;
        onUpdateVariant({ defaultEquipmentSlots: updatedSlots });
    };

    // Calculate which buttons populate the dynamic sub-navbar frame
    const activeTabsList = [
        { id: 'stats', label: 'Stats Overrides', active: !!variant.hasStats },
        { id: 'tags', label: 'Allowed Equipment Tags', active: !!variant.hasAllowedEquipmentTypes },
        { id: 'equipment', label: 'Custom Default Loadout', active: !!variant.hasEquipment },
        { id: 'progression', label: 'Custom Progression Tiers', active: !!variant.hasVariantEvolutions },
        { id: 'customEvolutions', label: 'Custom Evolution', active: !!variant.hasCustomEvolutions }
    ].filter(tab => tab.active);

    // Fallback sync to auto-focus a live tab if selection gaps occur
    if (activeTabsList.length > 0 && !activeTabsList.some(t => t.id === activeTab)) {
        setActiveTab(activeTabsList[0].id);
    }

    return (
        <div style={{ padding: '15px', background: '#1e1e2d', borderRadius: '6px', marginBottom: '15px', border: '1px solid #4a5568' }}>

            {/* Name and Launch Year Header block */}
            <div style={{ display: 'flex', gap: '15px', alignItems: 'center', background: '#161622', borderRadius: '4px' }}>
                <input
                    type="text"
                    placeholder="Sister Ship Variant Name"
                    value={variant.name}
                    onChange={(e) => onUpdateVariant({ name: e.target.value })}
                    required
                    style={{ padding: '6px', background: '#0f0f13', border: '1px solid #4a5568', color: '#fff', flex: 3 }}
                />
                <input
                    type="number"
                    placeholder="Launch Year Override"
                    value={variant.launchYear}
                    onChange={(e) => onUpdateVariant({ launchYear: Number(e.target.value) })}
                    style={{ padding: '6px', background: '#0f0f13', border: '1px solid #4a5568', color: '#fff', flex: 1 }}
                />
                {/* MODIFY MODAL TOGGLE BUTTON */}
                <button
                    type="button"
                    onClick={() => setIsEditing(!isEditing)}
                    style={{
                        padding: '6px 12px',
                        background: isEditing ? '#ecc94b' : '#4a5568',
                        color: isEditing ? '#1a202c' : '#fff',
                        border: 'none',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        fontWeight: 'bold',
                        transition: 'all 0.2s ease'
                    }}
                >
                    {isEditing ? 'Hide Configuration' : 'Modify Variant'}
                </button>
                <button
                    type="button"
                    onClick={onRemoveVariant}
                    style={{ padding: '6px 12px', background: '#e53e3e', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}
                >
                    Remove Sister
                </button>
            </div>
            {/* CONDITIONAL RENDER WRAPPER: Only shows if isEditing state is true */}
            {isEditing && (
                <>
                    {/* Tier Gate Upgrade Lockbox Panel */}
                    <div style={{ marginTop: '10px', padding: '8px 12px', background: '#14141f', borderRadius: '4px', display: 'flex', alignItems: 'center', gap: '12px', border: '1px solid #2d3748' }}>
                        <span style={{ fontSize: '12px', color: '#ecc94b', fontWeight: 'bold' }}>🚫 Gatekeeper Upgrades Constraint:</span>
                        {(shipData.tiers || []).map((t: any) => {
                            const isDisabled = (variant.disabledTiers || []).includes(t.tierIndex);
                            return (
                                <label key={`disabled-gate-${vIdx}-${t.tierIndex}`} style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', color: isDisabled ? '#fc8181' : '#cbd5e0' }}>
                                    <input
                                        type="checkbox"
                                        checked={isDisabled}
                                        onChange={() => onToggleDisabledTier(t.tierIndex)}
                                    />
                                    Disable Tier {t.tierIndex}
                                </label>
                            );
                        })}
                        {(shipData.tiers || []).length === 0 && (
                            <span style={{ fontSize: '11px', color: '#718096' }}>No progressive tiers configured to disable yet.</span>
                        )}
                    </div>

                    {/* Blueprint Extension Injector Toggles Hub */}
                    <div style={{ display: 'flex', gap: '10px', marginTop: '12px', paddingBottom: '10px', borderBottom: '1px solid #2d3748', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '13px', color: '#cbd5e0', alignSelf: 'center' }}>Configure Variant Blueprint Extensions:</span>
                        <button type="button" onClick={() => onToggleOverrideType('stats')} style={{ padding: '4px 10px', background: variant.hasStats ? '#e53e3e' : '#2b6cb0', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>
                            {variant.hasStats ? '✕ Remove Stat Block Overrides' : '+ Add Stat Block Overrides'}
                        </button>
                        <button type="button" onClick={() => onToggleOverrideType('allowedEquipmentTypes')} style={{ padding: '4px 10px', background: variant.hasAllowedEquipmentTypes ? '#e53e3e' : '#2f855a', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>
                            {variant.hasAllowedEquipmentTypes ? '✕ Remove Allowed Equipment Tags Overrides' : '+ Add Allowed EquipmentTag Overrides'}
                        </button>
                        <button type="button" onClick={() => onToggleOverrideType('equipment')} style={{ padding: '4px 10px', background: variant.hasEquipment ? '#e53e3e' : '#553c9a', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>
                            {variant.hasEquipment ? '✕ Remove Equipment Overrides' : '+ Add Unique Equipment Loadout'}
                        </button>
                        <button type="button" onClick={() => onToggleOverrideType('variantEvolutions')} style={{ padding: '4px 10px', background: variant.hasVariantEvolutions ? '#e53e3e' : '#2c7a7b', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>
                            {variant.hasVariantEvolutions ? '✕ Remove Variant Evolution' : '+ Insert Variant Evolution?'}
                        </button>
                        <button type="button" onClick={() => onToggleOverrideType('customEvolutions')} style={{ padding: '4px 10px', background: variant.hasCustomEvolutions ? '#e53e3e' : '#b83280', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>
                            {variant.hasCustomEvolutions ? '✕ Remove Custom Evolution Paths' : '+ Add Custom Evolution Path'}
                        </button>
                    </div>

                    {/* --- STATE-DRIVEN SUB-NAVBAR FOR CHOSEN OVERRIDES --- */}
                    {activeTabsList.length > 0 && (
                        <div style={{ display: 'flex', gap: '6px', marginTop: '10px', background: '#11111a', padding: '6px 8px', borderRadius: '4px', border: '1px solid #2d3748' }}>
                            {activeTabsList.map(tab => (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() => setActiveTab(tab.id)}
                                    style={{
                                        padding: '6px 14px',
                                        background: activeTab === tab.id ? '#4a5568' : 'transparent',
                                        border: 'none',
                                        color: activeTab === tab.id ? '#fff' : '#a0aec0',
                                        borderRadius: '3px',
                                        cursor: 'pointer',
                                        fontSize: '12px',
                                        fontWeight: activeTab === tab.id ? 'bold' : 'normal',
                                        transition: 'all 0.15s ease'
                                    }}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>
                    )}

                    {/* --- VISUALIZATION VIEWPORT FRAME --- */}
                    {activeTabsList.length > 0 && (
                        <div style={{ marginTop: '12px', minHeight: '100px' }}>

                            {/* 1. StatBlock Matrix Container */}
                            {activeTab === 'stats' && variant.hasStats && (
                                <div style={{ background: '#0f0f13', padding: '12px', borderRadius: '4px', borderLeft: '3px solid #2b6cb0' }}>
                                    {(() => {
                                        // 1. SANITIZE BASELINE: Cast all root shipData entries safely to numbers
                                        const sanitizedBaseline: Record<string, number> = {};
                                        [...BASE_STATS, ...CAP_STATS].forEach(stat => {
                                            const rawVal = shipData?.[stat];
                                            sanitizedBaseline[stat] = rawVal !== undefined && !isNaN(Number(rawVal)) ? Number(rawVal) : 0;
                                        });
                                        console.log(sanitizedBaseline)
                                        // 2. INITIALIZE OVERRIDES: If the override state object doesn't exist yet, mirror baseline safely
                                        const currentOverrides: Record<string, number> = {};
                                        [...BASE_STATS, ...CAP_STATS].forEach(stat => {
                                            const overrideVal = variant.statOverrides?.[stat];
                                            // If the variant has an explicit override for this specific stat, use it. Otherwise, fall back to base class value.
                                            currentOverrides[stat] = overrideVal !== undefined && !isNaN(Number(overrideVal))
                                                ? Number(overrideVal)
                                                : sanitizedBaseline[stat];
                                        });
                                        console.log(currentOverrides)
                                        return (
                                            <BaseStatsMatrix
                                                stats={currentOverrides}
                                                baselineStats={sanitizedBaseline} // FIXED: No more NaN or string collisions passing down
                                                title="⚡ Surgical Functional Stat Overrides (StatBlock Matrix Target)"
                                                onChange={(name, value) => {
                                                    // Ensure values coming out of the form fields are strictly numbers
                                                    const updatedStats = {
                                                        ...(variant.statOverrides || sanitizedBaseline),
                                                        [name]: value !== undefined && !isNaN(Number(value)) ? Number(value) : 0
                                                    };
                                                    onUpdateVariant({ statOverrides: updatedStats });
                                                }}
                                            />
                                        );
                                    })()}
                                </div>
                            )}

                            {/* 1.5 Allowed Equipment Tag Matrix Container */}
                            {activeTab === 'tags' && variant.hasAllowedEquipmentTypes && (
                                <div style={{ background: '#0f0f13', padding: '12px', borderRadius: '4px', borderLeft: '3px solid #2f855a' }}>
                                    <AllowedEquipmentManager
                                        title="🧳 Variant Allowed Equipment Categories (Tag Filter Matrix Override)"
                                        equipmentTypes={schema.equipmentTypes}
                                        selectedTypes={variant.allowedEquipmentTypes || shipData.allowedEquipmentTypes || []}
                                        onChange={(updatedTags) => onUpdateVariant({ allowedEquipmentTypes: updatedTags })}
                                    />
                                </div>
                            )}

                            {/* 2. Custom Equipment Slots Matrix Container */}
                            {activeTab === 'equipment' && variant.hasEquipment && variant.defaultEquipmentSlots && (
                                <div style={{ background: '#0f0f13', padding: '12px', borderRadius: '4px', borderLeft: '3px solid #553c9a' }}>
                                    <HardpointLayoutManager
                                        title="🛠️ Variant Specific Equipment Override Target Slots"
                                        slotCount={shipData.slotCount}
                                        equipmentSlots={variant.defaultEquipmentSlots}
                                        allowedEquipmentTypes={variant.allowedEquipmentTypes || shipData.allowedEquipmentTypes}
                                        equipmentTemplates={schema.equipmentTemplates}
                                        onSlotChange={handleSlotChange}
                                    />
                                </div>
                            )}

                            {/* LEVEL 2: Standalone Variant-Wide Progression Tiers */}
                            {activeTab === 'progression' && variant.hasVariantEvolutions && (
                                <div style={{ background: '#0f0f13', padding: '12px', borderRadius: '4px', borderLeft: '3px solid #2c7a7b' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                                        <span style={{ fontSize: '12px', color: '#4fd1c5', fontWeight: 'bold' }}>Variant Linear Progression Sequence</span>
                                        <button
                                            type="button"
                                            onClick={handleAddVariantTier}
                                            style={{ background: '#2c7a7b', border: 'none', color: '#fff', padding: '4px 12px', fontSize: '11px', borderRadius: '3px', cursor: 'pointer', fontWeight: 'bold' }}
                                        >
                                            + Add Custom Variant Progression Tier
                                        </button>
                                    </div>

                                    {(!variant.variantEvolutions || variant.variantEvolutions.length === 0) ? (
                                        <div style={{ padding: '15px', color: '#718096', fontSize: '12px', fontStyle: 'italic', textAlign: 'center', background: '#11111a', border: '1px dashed #2d3748', borderRadius: '4px' }}>
                                            No progressive evolution steps configured yet for this sister variant.
                                        </div>
                                    ) : (
                                        variant.variantEvolutions.map((customEvo: CustomEvolution, tIdx) => {
                                            // 1. DYNAMIC BASELINE MERGE: Calculate true inheritance baseline for this variant's tier context
                                            const dynamicTierBaseline = {
                                                ...shipData,
                                                launchYear: variant.launchYear !== undefined ? variant.launchYear : shipData.launchYear,
                                                ...(variant.hasStats && variant.statOverrides ? variant.statOverrides : {}),
                                                allowedEquipmentTypes: variant.hasAllowedEquipmentTypes && variant.allowedEquipmentTypes
                                                    ? variant.allowedEquipmentTypes
                                                    : (shipData.allowedEquipmentTypes || []),
                                                defaultEquipmentSlots: variant.hasEquipment && variant.defaultEquipmentSlots
                                                    ? variant.defaultEquipmentSlots
                                                    : (shipData.defaultEquipmentSlots || [])
                                            };

                                            // 2. ADAPTER: Map CustomEvolution schema values into ClassTierDefinition expectations
                                            const UIAdapterTier = mapToUIAdapter(customEvo, tIdx, dynamicTierBaseline.launchYear);
                                            const isCollapsed = !!collapsedTiers[tIdx];

                                            return (
                                                <div key={`variant-tier-wrapper-${tIdx}`} style={{ marginBottom: '15px', border: '1px dashed #2c7a7b', padding: '10px', borderRadius: '4px', background: '#11111a' }}>

                                                    {/* Implementation Note for this linear step / COLLAPSE TOOLBAR */}
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#1a202c', padding: '6px 10px', borderRadius: '3px', marginBottom: isCollapsed ? '0px' : '10px' }}>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '15px', flexWrap: 'wrap', flex: 1 }}>

                                                            {/* --- CONDITIONALLY RENDER INTERCHANGEABLE HEADER MODES --- */}
                                                            {!isCollapsed ? (
                                                                // EDIT MODE: Standard input controls with contextual feedback
                                                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                                    <span style={{ fontSize: '11px', color: '#ecc94b', fontWeight: 'bold' }}>🎯 Assign Custom Target Tier Index:</span>
                                                                    <input
                                                                        type="number"
                                                                        min="1"
                                                                        value={customEvo.tierIndex || ''}
                                                                        onChange={(e) => handleUpdateTierIndex(tIdx, customEvo, Number(e.target.value))}
                                                                        style={{ width: '60px', padding: '2px 4px', background: '#0f0f13', color: '#fff', border: '1px solid #4a5568', borderRadius: '3px', fontSize: '11px', textAlign: 'center' }}
                                                                    />
                                                                    <span style={{ fontSize: '11px', color: '#718096', fontStyle: 'italic' }}>
                                                                        (Allows standalone custom configurations like an isolated Tier 3 or Tier 5 upgrade step)
                                                                    </span>
                                                                </div>
                                                            ) : (
                                                                // READ-ONLY DASHBOARD MODE: Completely replaces the input box layout when minimized
                                                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                                                                    <span style={{ fontSize: '11px', background: '#2c7a7b', color: '#fff', padding: '2px 6px', borderRadius: '3px', fontWeight: 'bold' }}>
                                                                        Tier {customEvo.tierIndex || (tIdx + 1)}
                                                                    </span>

                                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', background: '#11111a', padding: '2px 10px', borderRadius: '3px', border: '1px solid #2d3748' }}>
                                                                        <span style={{ fontSize: '11px', color: '#a3bffa' }}>
                                                                            <strong>Suffix:</strong> "{UIAdapterTier.suffix || 'None'}"
                                                                        </span>
                                                                        <span style={{ fontSize: '11px', color: '#4fd1c5' }}>
                                                                            <strong>Req Level:</strong> {UIAdapterTier.requiredShipLevel}
                                                                        </span>
                                                                        <span style={{ fontSize: '11px', color: '#f6ad55' }}>
                                                                            <strong>Launch Year:</strong> {UIAdapterTier.statOverrides?.launchYear || 'Base'}
                                                                        </span>
                                                                        <span style={{ fontSize: '11px', color: '#cbd5e0' }}>
                                                                            <strong>Evolution Cost:</strong> {UIAdapterTier.evolutionCosts && UIAdapterTier.evolutionCosts.length > 0
                                                                                ? UIAdapterTier.evolutionCosts.map(c => `${c.amount} ${c.resourceType}`).join(', ')
                                                                                : 'Free'}
                                                                        </span>
                                                                        {customEvo.comment && (
                                                                            <span style={{ fontSize: '11px', color: '#718096', fontStyle: 'italic', maxWidth: '250px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={customEvo.comment}>
                                                                                📝 {customEvo.comment}
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            )}
                                                        </div>

                                                        <button
                                                            type="button"
                                                            onClick={() => toggleTierCollapse(tIdx)}
                                                            style={{ background: '#4a5568', color: '#fff', border: 'none', borderRadius: '3px', padding: '3px 10px', fontSize: '11px', cursor: 'pointer', marginLeft: '10px' }}
                                                        >
                                                            {isCollapsed ? '▲ Expand Card' : '▼ Minimize Card'}
                                                        </button>
                                                    </div>

                                                    {/* Collapsible Content Wrapper */}
                                                    {!isCollapsed && (
                                                        <>
                                                            <div style={{ background: '#161622', padding: '8px', borderRadius: '3px', marginBottom: '10px' }}>
                                                                <label style={{ fontSize: '10px', color: '#cbd5e0', display: 'block', marginBottom: '2px' }}>Evolution Comment / Note:</label>
                                                                <input
                                                                    type="text"
                                                                    placeholder="Describe this linear upgrade step..."
                                                                    value={customEvo.comment || ''}
                                                                    onChange={(e) => handleUpdateTierComment(tIdx, customEvo, e.target.value)}
                                                                    style={{ width: '100%', boxSizing: 'border-box', background: '#0f0f13', color: '#fff', border: '1px solid #4a5568', fontSize: '11px', padding: '4px 8px', borderRadius: '3px' }}
                                                                />
                                                            </div>

                                                            <ProgressionTierCard
                                                                tier={UIAdapterTier}
                                                                tIdx={tIdx}
                                                                fallbackSlotCount={shipData.slotCount}
                                                                isBlockedByLaterTier={false}
                                                                shipData={dynamicTierBaseline}
                                                                schema={schema}
                                                                onUpdateTier={(updatedTier: any) => handleUpdateVariantTier(tIdx, updatedTier, customEvo, dynamicTierBaseline.launchYear)}
                                                                onRemoveTier={() => handleRemoveVariantTier(tIdx)}
                                                            />
                                                        </>
                                                    )}
                                                </div>
                                            );
                                        })
                                    )}
                                </div>
                            )}

                            {/* LEVEL 3: Explicit Custom Evolution Targets */}
                            {activeTab === 'customEvolutions' && variant.hasCustomEvolutions && variant.customEvolutions && (
                                <CustomEvolutionManager
                                    title="Cross Class Mutation Paths (Variant Level Custom Evolution)"
                                    buttonText="+ Append Variant Fork Edge"
                                    customEvolutions={variant.customEvolutions!}
                                    schema={schema}
                                    onChange={(updatedEvos) => onUpdateVariant({ customEvolutions: updatedEvos })}
                                />
                            )}
                        </div>
                    )}

                    {/* Empty Configuration State Notice */}
                    {activeTabsList.length === 0 && (
                        <div style={{ marginTop: '15px', padding: '20px', textAlign: 'center', color: '#718096', fontSize: '13px', background: '#14141f', borderRadius: '4px', border: '1px dashed #2d3748' }}>
                            No Blueprint extensions enabled yet. Activate modules above to build custom overrides.
                        </div>
                    )}
                </>)}
        </div>
    );
}