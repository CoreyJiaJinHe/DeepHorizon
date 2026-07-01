import React from 'react';
import { ProgressionTierCard, type ClassTierDefinition } from './ProgressionTierCard';
import { BaseStatsMatrix } from './BaseStatsMatrix';
import { AllowedEquipmentManager } from './AllowedEquipmentManager';
import { HardpointLayoutManager, type JsonSlotAssignment } from './HardpointLayoutManager';
import { CustomEvolutionManager, type CustomEvolution } from './CustomEvolutionManager'

export interface JsonEvolutionCost {
    resourceType: string;
    amount: number;
}

export interface Variant {
    name: string;
    launchYear: number;
    suffix?: string;
    hasStats?: boolean;
    hasAllowedEquipmentTypes?: boolean;
    hasEquipment?: boolean;
    hasVariantEvolutions?: boolean;
    hasCustomEvolutions?: boolean;
    statOverrides?: Record<string, number>;
    allowedEquipmentTypes?: string[];
    defaultEquipmentSlots?: JsonSlotAssignment[];

    variantEvolutions?: any[]; // Array of ClassTierDefinition matching ProgressionTierCard
    customEvolutions?: CustomEvolution[];
    disabledTiers?: number[];
}

interface VariantCardProps {
    variant: Variant;
    vIdx: number;
    shipData: any;
    schema: {
        resourceTypes: string[];
        equipmentTypes: string[];
        equipmentTemplates: string[];
        speeds: string[];
        ranges: string[];
    };
    onUpdateVariant: (updatedFields: Partial<Variant>) => void;
    onRemoveVariant: () => void;
    onToggleDisabledTier: (tierIndex: number) => void;
    onToggleOverrideType: (type: 'stats' | 'allowedEquipmentTypes' | 'equipment' | 'variantEvolutions' | 'customEvolutions') => void;
    // onCustomEvolutionChange: (evoIdx: number, field: keyof CustomEvolution, value: any) => void;
}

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
    return (
        <div style={{ padding: '15px', background: '#1e1e2d', borderRadius: '6px', marginBottom: '15px', border: '1px solid #4a5568' }}>

            {/* Name and Launch Year Header block */}
            <div style={{ display: 'flex', gap: '15px', alignItems: 'center', background: '#161622', padding: '10px', borderRadius: '4px' }}>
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
                <button
                    type="button"
                    onClick={onRemoveVariant}
                    style={{ padding: '6px 12px', background: '#e53e3e', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}
                >
                    Remove Sister
                </button>
            </div>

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
                    {variant.hasStats ? '✕ Remove Stat Block Overrides' : '+ Add StatBlock Overrides'}
                </button>
                <button type="button" onClick={() => onToggleOverrideType('allowedEquipmentTypes')} style={{ padding: '4px 10px', background: variant.hasAllowedEquipmentTypes ? '#e53e3e' : '#2f855a', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>
                    {variant.hasAllowedEquipmentTypes ? '✕ Remove Allowed Tags Overrides' : '+ Add Allowed Tag Overrides'}
                </button>
                <button type="button" onClick={() => onToggleOverrideType('equipment')} style={{ padding: '4px 10px', background: variant.hasEquipment ? '#e53e3e' : '#553c9a', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>
                    {variant.hasEquipment ? '✕ Remove Equipment Overrides' : '+ Add Unique Equipment Loadout'}
                </button>
                <button type="button" onClick={() => onToggleOverrideType('variantEvolutions')} style={{ padding: '4px 10px', background: variant.hasVariantEvolutions ? '#e53e3e' : '#2c7a7b', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>
                    {variant.hasVariantEvolutions ? '✕ Remove Variant Progression' : '+ Insert Variant Evolution?'}
                </button>
                <button type="button" onClick={() => onToggleOverrideType('customEvolutions')} style={{ padding: '4px 10px', background: variant.hasCustomEvolutions ? '#e53e3e' : '#b83280', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>
                    {variant.hasCustomEvolutions ? '✕ Remove Custom Evolutions Graph' : '+ Add Custom Evolution Path'}
                </button>
            </div>

            {/* 1. StatBlock Matrix Container */}
            {variant.hasStats && variant.statOverrides && (
                <div style={{ marginTop: '12px', background: '#0f0f13', padding: '12px', borderRadius: '4px', borderLeft: '3px solid #2b6cb0' }}>
                    <BaseStatsMatrix
                        stats={variant.statOverrides}
                        baselineStats={shipData}
                        title="⚡ Surgical Functional Stat Overrides (StatBlock Matrix Target)"
                        onChange={(name, value) => {
                            const updatedStats = { ...variant.statOverrides, [name]: value };
                            onUpdateVariant({ statOverrides: updatedStats });
                        }}
                    />
                </div>
            )}

            {/* 1.5 Allowed Equipment Tag Matrix Container */}
            {variant.hasAllowedEquipmentTypes && (
                <div style={{ marginTop: '12px', background: '#0f0f13', padding: '12px', borderRadius: '4px', borderLeft: '3px solid #2f855a' }}>
                    <AllowedEquipmentManager
                        title="🧳 Variant Allowed Equipment Categories (Tag Filter Matrix Override)"
                        equipmentTypes={schema.equipmentTypes}
                        selectedTypes={variant.allowedEquipmentTypes || []}
                        onChange={(updatedTags) => onUpdateVariant({ allowedEquipmentTypes: updatedTags })}
                    />
                </div>
            )}

            {/* 2. Custom Equipment Slots Matrix Container */}
            {variant.hasEquipment && variant.defaultEquipmentSlots && (
                <div style={{ marginTop: '12px', background: '#0f0f13', padding: '12px', borderRadius: '4px', borderLeft: '3px solid #553c9a' }}>
                    <HardpointLayoutManager
                        title="🛠️ Variant Specific Equipment Override Target Slots"
                        slotCount={shipData.slotCount}
                        equipmentSlots={variant.defaultEquipmentSlots}
                        equipmentTemplates={schema.equipmentTemplates}
                        onSlotChange={(slotIndex, equipmentCode) => {
                            const currentSlots = variant.defaultEquipmentSlots || [];
                            const filtered = currentSlots.filter(s => s.slotIndex !== slotIndex);
                            const updatedSlots = equipmentCode
                                ? [...filtered, { slotIndex, equipmentCode }].sort((a, b) => a.slotIndex - b.slotIndex)
                                : filtered;
                            onUpdateVariant({ defaultEquipmentSlots: updatedSlots });
                        }}
                    />
                </div>
            )}

            {/* LEVEL 2: Standalone Variant-Wide Progression Tiers */}
            {variant.hasVariantEvolutions && variant.variantEvolutions && (
                <div style={{ marginTop: '12px', background: '#0f0f13', padding: '12px', borderRadius: '4px', borderLeft: '3px solid #2c7a7b' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={{ fontSize: '12px', color: '#4fd1c5', fontWeight: 'bold' }}>Variant Linear Progression Sequence</span>
                        <button
                            type="button"
                            onClick={() => {
                                const nextTierIndex = (variant.variantEvolutions?.length || 0) + 1;

                                // 1. Replicate our runtime array lists for the variant block
                                const baseStats = ['hp', 'firepower', 'torpedo', 'aa', 'armor', 'evasion', 'asw', 'los', 'luck'];
                                const capStats = ['capFirepower', 'capTorpedo', 'capAA', 'capArmor', 'capEvasion', 'capASW', 'capLOS', 'capLuck'];

                                const defaultStatOverrides: Record<string, number> = {};

                                // Check variant overrides first, fallback to class shipData, then add relative modifications
                                baseStats.forEach(stat => {
                                    const variantBase = variant.statOverrides?.[stat];
                                    const classBase = shipData?.[stat] || 0;
                                    const currentBase = Number(variantBase !== undefined ? variantBase : classBase);

                                    defaultStatOverrides[stat] = currentBase + 2;
                                });

                                capStats.forEach(cap => {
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

                                    // Seed the base resource amounts
                                    evolutionCosts: [
                                        { resourceType: 'fuel', amount: 100 },
                                        { resourceType: 'ammo', amount: 100 }
                                    ],

                                    // Inject the default +2 / +4 attributes
                                    statOverrides: defaultStatOverrides,
                                    defaultEquipmentSlots: undefined
                                };
                                onUpdateVariant({
                                    variantEvolutions: [...(variant.variantEvolutions || []), newLinearEvo]
                                });
                            }}
                            style={{ background: '#2c7a7b', border: 'none', color: '#fff', padding: '4px 12px', fontSize: '11px', borderRadius: '3px', cursor: 'pointer', fontWeight: 'bold' }}
                        >
                            + Add Custom Variant Progression Tier
                        </button>
                    </div>

                    {variant.variantEvolutions.map((customEvo: CustomEvolution, tIdx) => {

                        // 1. ADAPTER: Map CustomEvolution schema values into ClassTierDefinition expectations
                        const UIAdapterTier: ClassTierDefinition = {
                            tierIndex: customEvo.tierIndex ?? (tIdx + 1),
                            requiredShipLevel: customEvo.requiredShipLevel ?? 1,
                            evolutionCosts: customEvo.evolutionCosts || [],
                            // Inject toLaunchYear safely into stat overrides for the UI form field
                            statOverrides: {
                                ...(customEvo.statOverrides || {}),
                                launchYear: customEvo.toLaunchYear
                            },
                            defaultEquipmentSlots: customEvo.defaultEquipmentSlots,
                            suffix: customEvo.toSuffix || '', // Send toSuffix value down to UI 'suffix' slot
                            allowedEquipmentTypes: undefined
                        };

                        return (
                            <div key={`variant-tier-wrapper-${tIdx}`} style={{ marginBottom: '15px', border: '1px dashed #2c7a7b', padding: '10px', borderRadius: '4px', background: '#11111a' }}>

                                {/* Implementation Note for this linear step */}
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '10px', background: '#1a202c', padding: '8px', borderRadius: '3px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <span style={{ fontSize: '11px', color: '#ecc94b', fontWeight: 'bold' }}>🎯 Assign Custom Target Tier Index:</span>
                                        <input
                                            type="number"
                                            min="1"
                                            value={customEvo.tierIndex || ''}
                                            onChange={(e) => {
                                                const updatedEvos = [...variant.variantEvolutions!];
                                                updatedEvos[tIdx] = { ...customEvo, tierIndex: Number(e.target.value) };
                                                onUpdateVariant({ variantEvolutions: updatedEvos });
                                            }}
                                            style={{ width: '60px', padding: '2px 4px', background: '#0f0f13', color: '#fff', border: '1px solid #4a5568', borderRadius: '3px', fontSize: '11px', textAlign: 'center' }}
                                        />
                                        <span style={{ fontSize: '11px', color: '#718096', fontStyle: 'italic' }}>
                                            (Allows standalone custom configurations like an isolated Tier 3 or Tier 5 upgrade step)
                                        </span>
                                    </div>

                                    <div>
                                        <label style={{ fontSize: '10px', color: '#cbd5e0', display: 'block', marginBottom: '2px' }}>Evolution Comment / Note:</label>
                                        <input
                                            type="text"
                                            placeholder="Describe this linear upgrade step..."
                                            value={customEvo.comment || ''}
                                            onChange={(e) => {
                                                const updatedEvos = [...variant.variantEvolutions!];
                                                updatedEvos[tIdx] = { ...customEvo, comment: e.target.value };
                                                onUpdateVariant({ variantEvolutions: updatedEvos });
                                            }}
                                            style={{ width: '100%', boxSizing: 'border-box', background: '#0f0f13', color: '#fff', border: '1px solid #4a5568', fontSize: '11px', padding: '4px 8px', borderRadius: '3px' }}
                                        />
                                    </div>
                                </div>

                                <ProgressionTierCard
                                    tier={UIAdapterTier}
                                    tIdx={tIdx}
                                    fallbackSlotCount={shipData.slotCount}
                                    isBlockedByLaterTier={false}
                                    shipData={shipData}
                                    schema={schema}
                                    onUpdateTier={(updatedTier: any) => {
                                        const updatedEvos = [...variant.variantEvolutions!];

                                        // 1. Clean out the launchYear tracking from statOverrides
                                        const { launchYear, ...cleanStatOverrides } = updatedTier.statOverrides || {};

                                        // 2. Build a completely fresh item reference, explicitly choosing what keys are allowed
                                        const sterileEvo: CustomEvolution = {
                                            tierIndex: updatedTier.tierIndex,
                                            requiredShipLevel: updatedTier.requiredShipLevel,
                                            evolutionCosts: updatedTier.evolutionCosts?.length ? updatedTier.evolutionCosts : undefined,
                                            statOverrides: Object.keys(cleanStatOverrides).length ? (cleanStatOverrides as Record<string, number>) : {},
                                            defaultEquipmentSlots: updatedTier.defaultEquipmentSlots,
                                            

                                            // Transfer historical keys from customEvo if they exist
                                            comment: customEvo.comment,
                                            toClassName: customEvo.toClassName,
                                            toVariantName: customEvo.toVariantName,

                                            // Map the UI value strictly to your target key
                                            toSuffix: updatedTier.suffix || undefined,
                                            toLaunchYear: launchYear !== undefined ? Number(launchYear) : (customEvo.toLaunchYear || shipData.launchYear)

                                        };

                                        // 3. Absolute scorched-earth deletion on any prototype/accidental properties
                                        delete (sterileEvo as any).suffix;
                                        delete (sterileEvo as any).launchYear;

                                        updatedEvos[tIdx] = sterileEvo;
                                        onUpdateVariant({ variantEvolutions: updatedEvos });
                                    }}
                                    onRemoveTier={() => {
                                        const updatedEvos = variant.variantEvolutions!.filter((_, idx) => idx !== tIdx);
                                        onUpdateVariant({ variantEvolutions: updatedEvos });
                                    }}
                                />
                            </div>
                        );
                    })}
                </div>
            )}
            {/* LEVEL 3: Explicit Custom Evolution Targets */}
            {variant.hasCustomEvolutions && variant.customEvolutions && (
                <CustomEvolutionManager
                    title="Cross Class Mutation Paths (Variant Level Custom Evolution)"
                    buttonText="+ Append Variant Fork Edge"
                    customEvolutions={variant.customEvolutions!}
                    schema={schema}
                    onChange={(updatedEvos) => onUpdateVariant({ customEvolutions: updatedEvos })}
                />
            )}
        </div>
    );
}