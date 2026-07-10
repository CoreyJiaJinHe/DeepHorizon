import { useState } from 'react';
import { ProgressionTierCard, } from './ProgressionTierCard';
import { BaseStatsMatrix } from './BaseStatsMatrix';
import { AllowedEquipmentManager } from './AllowedEquipmentManager';
import { HardpointLayoutManager, } from './HardpointLayoutManager';
import { CustomEvolutionManager, } from './CustomEvolutionManager';

import { type CustomEvolution, type Variant, type ClassTierDefinition } from "../types"
import styles from './VariantCard.module.css';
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
        const currentEvolutions = variant.variantEvolutions || [];
        const nextTierIndex = (variant.variantEvolutions?.length || 0) + 1;

        // 1. Replicate our runtime array lists for the variant block
        const defaultStatOverrides: Record<string, number> = {};
        // 2. Find the corresponding progressive tier configuration on the base class shipData
        // (e.g., if we are creating Variant Tier 1, look for Class Tier 1's scaling matrix)
        const matchingBaseTier = (shipData.tiers || []).find((t: any) => t.tierIndex === nextTierIndex);
        
        const allStatKeys = [...BASE_STATS, ...CAP_STATS];

        allStatKeys.forEach(stat => {
            const classCoreValue = Number(shipData?.[stat] || 0);
            const variantOverrideValue = variant.statOverrides?.[stat];

            // 1. Calculate how much this variant deviates from the standard base class identity
            // If the variant doesn't override this stat, the deviation is 0.
            const variantDelta = variantOverrideValue !== undefined 
                ? Number(variantOverrideValue) - classCoreValue 
                : 0;

            // 2. Determine the starting point for this tier
            // If the base class tier defines specific tier stats, use them. Otherwise, fall back to the core stats.
            const baseTierTarget = matchingBaseTier?.statOverrides?.[stat] !== undefined
                ? Number(matchingBaseTier.statOverrides[stat])
                : classCoreValue;

            // 3. Final Stat = Absolute Base Tier Target + The Variant's Unique Modification Delta
            defaultStatOverrides[stat] = baseTierTarget + variantDelta;
        });
        // // Check variant overrides first, fallback to class shipData, then add relative modifications
        // BASE_STATS.forEach(stat => {
        //     const variantBase = variant.statOverrides?.[stat];
        //     const classBase = shipData?.[stat] || 0;
        //     const currentBase = Number(variantBase !== undefined ? variantBase : classBase);

        //     defaultStatOverrides[stat] = currentBase + 2;
        // });

        // CAP_STATS.forEach(cap => {
        //     const variantCap = variant.statOverrides?.[cap];
        //     const classCap = shipData?.[cap] || 0;
        //     const currentCap = Number(variantCap !== undefined ? variantCap : classCap);

        //     defaultStatOverrides[cap] = currentCap + 4;
        // });

        // 3. Construct your clean sterile custom evolution matrix
        const newLinearEvo: CustomEvolution = {
            tierIndex: nextTierIndex,
            requiredShipLevel: matchingBaseTier?.requiredShipLevel || (nextTierIndex * 10),
            toSuffix: matchingBaseTier?.suffix || 'Refit',
            toLaunchYear: variant.launchYear || shipData.launchYear,
            comment: '',
            evolutionCosts: matchingBaseTier?.evolutionCosts || [
                { resourceType: 'fuel', amount: 100 },
                { resourceType: 'ammo', amount: 100 }
            ],
            statOverrides: defaultStatOverrides,
            defaultEquipmentSlots: variant.hasEquipment && variant.defaultEquipmentSlots ? variant.defaultEquipmentSlots : (shipData.defaultEquipmentSlots || undefined),
            allowedEquipmentTypes: variant.hasAllowedEquipmentTypes && variant.allowedEquipmentTypes ? variant.allowedEquipmentTypes : (shipData.allowedEquipmentTypes || undefined)
        };

        onUpdateVariant({
            variantEvolutions: [...currentEvolutions, newLinearEvo]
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
        <div className={styles.variantCardRoot}>

            {/* Name and Launch Year Header block */}
            <div className={styles.variantCardHeader}>
                <input
                    type="text"
                    placeholder="Sister Ship Variant Name"
                    value={variant.name}
                    onChange={(e) => onUpdateVariant({ name: e.target.value })}
                    required
                    className={styles.variantCardInputName}
                />
                <input
                    type="number"
                    placeholder="Launch Year Override"
                    value={variant.launchYear}
                    onChange={(e) => onUpdateVariant({ launchYear: Number(e.target.value) })}
                    className={styles.variantCardInputYear}
                />
                {/* MODIFY MODAL TOGGLE BUTTON */}
                <button
                    type="button"
                    onClick={() => setIsEditing(!isEditing)}
                    className={`${styles.variantCardToggleButton} ${isEditing ? styles.variantCardToggleButtonActive : styles.variantCardToggleButtonInactive}`}
                >
                    {isEditing ? 'Hide Configuration' : 'Modify Variant'}
                </button>
                <button
                    type="button"
                    onClick={onRemoveVariant}
                    className={styles.variantCardRemoveButton}
                >
                    Remove Sister
                </button>
            </div>
            {/* CONDITIONAL RENDER WRAPPER: Only shows if isEditing state is true */}
            {isEditing && (
                <>
                    {/* Tier Gate Upgrade Lockbox Panel */}
                    <div className={styles.variantCardConstraintPanel}>
                        <span className={styles.variantCardConstraintLabel}>🚫 Gatekeeper Upgrades Constraint:</span>
                        {(shipData.tiers || []).map((t: any) => {
                            const isDisabled = (variant.disabledTiers || []).includes(t.tierIndex);
                            return (
                                <label key={`disabled-gate-${vIdx}-${t.tierIndex}`} className={`${styles.variantCardGateLabel} ${isDisabled ? styles.variantCardGateLabelDisabled : styles.variantCardGateLabelEnabled}`}>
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
                            <span className={styles.variantCardNoTiersNotice}>No progressive tiers configured to disable yet.</span>
                        )}
                    </div>

                    {/* Blueprint Extension Injector Toggles Hub */}
                    <div className={styles.variantCardExtensionsHub}>
                        <span className={styles.variantCardExtensionsLabel}>Configure Variant Blueprint Extensions:</span>
                        <button type="button" onClick={() => onToggleOverrideType('stats')} className={`${styles.variantCardExtensionButton} ${variant.hasStats ? styles.variantCardExtensionButtonRemove : styles.variantCardExtensionButtonStats}`}>
                            {variant.hasStats ? '✕ Remove Stat Block Overrides' : '+ Add Stat Block Overrides'}
                        </button>
                        <button type="button" onClick={() => onToggleOverrideType('allowedEquipmentTypes')} className={`${styles.variantCardExtensionButton} ${variant.hasAllowedEquipmentTypes ? styles.variantCardExtensionButtonRemove : styles.variantCardExtensionButtonTags}`}>
                            {variant.hasAllowedEquipmentTypes ? '✕ Remove Allowed Equipment Tags Overrides' : '+ Add Allowed EquipmentTag Overrides'}
                        </button>
                        <button type="button" onClick={() => onToggleOverrideType('equipment')} className={`${styles.variantCardExtensionButton} ${variant.hasEquipment ? styles.variantCardExtensionButtonRemove : styles.variantCardExtensionButtonEquipment}`}>
                            {variant.hasEquipment ? '✕ Remove Equipment Overrides' : '+ Add Unique Equipment Loadout'}
                        </button>
                        <button type="button" onClick={() => onToggleOverrideType('variantEvolutions')} className={`${styles.variantCardExtensionButton} ${variant.hasVariantEvolutions ? styles.variantCardExtensionButtonRemove : styles.variantCardExtensionButtonProgression}`}>
                            {variant.hasVariantEvolutions ? '✕ Remove Variant Evolution' : '+ Insert Variant Evolution?'}
                        </button>
                        <button type="button" onClick={() => onToggleOverrideType('customEvolutions')} className={`${styles.variantCardExtensionButton} ${variant.hasCustomEvolutions ? styles.variantCardExtensionButtonRemove : styles.variantCardExtensionButtonCustomEvo}`}>
                            {variant.hasCustomEvolutions ? '✕ Remove Custom Evolution Paths' : '+ Add Custom Evolution Path'}
                        </button>
                    </div>

                    {/* --- STATE-DRIVEN SUB-NAVBAR FOR CHOSEN OVERRIDES --- */}
                    {activeTabsList.length > 0 && (
                        <div className={styles.variantCardSubNavbar}>
                            {activeTabsList.map((tab: any) => (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() => setActiveTab(tab.id)}
                                    className={`${styles.variantCardSubNavbarTab} ${activeTab === tab.id ? styles.variantCardSubNavbarTabActive : styles.variantCardSubNavbarTabInactive}`}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>
                    )}

                    {/* --- VISUALIZATION VIEWPORT FRAME --- */}
                    {activeTabsList.length > 0 && (
                        <div className={styles.variantCardViewportFrame}>

                            {/* 1. StatBlock Matrix Container */}
                            {activeTab === 'stats' && variant.hasStats && (
                                <div className={`${styles.variantCardMatrixContainer} ${styles.variantCardMatrixStats}`}>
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
                                                onChange={(name: string, value: any) => {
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
                                <div className={`${styles.variantCardMatrixContainer} ${styles.variantCardMatrixTags}`}>
                                    <AllowedEquipmentManager
                                        title="🧳 Variant Allowed Equipment Categories (Tag Filter Matrix Override)"
                                        equipmentTypes={schema.equipmentTypes}
                                        selectedTypes={variant.allowedEquipmentTypes || shipData.allowedEquipmentTypes || []}
                                        onChange={(updatedTags: any) => onUpdateVariant({ allowedEquipmentTypes: updatedTags })}
                                    />
                                </div>
                            )}

                            {/* 2. Custom Equipment Slots Matrix Container */}
                            {activeTab === 'equipment' && variant.hasEquipment && variant.defaultEquipmentSlots && (
                                <div className={`${styles.variantCardMatrixContainer} ${styles.variantCardMatrixEquipment}`}>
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
                                <div className={`${styles.variantCardMatrixContainer} ${styles.variantCardMatrixProgression}`}>
                                    <div className={styles.variantCardProgressionHeader}>
                                        <span className={styles.variantCardProgressionTitle}>Variant Linear Progression Sequence</span>
                                        <button
                                            type="button"
                                            onClick={handleAddVariantTier}
                                            className={styles.variantCardAddTierButton}
                                        >
                                            + Add Custom Variant Progression Tier
                                        </button>
                                    </div>

                                    {(!variant.variantEvolutions || variant.variantEvolutions.length === 0) ? (
                                        <div className={styles.variantCardEmptyProgressionNotice}>
                                            No progressive evolution steps configured yet for this sister variant.
                                        </div>
                                    ) : (
                                        variant.variantEvolutions.map((customEvo: any, tIdx: number) => {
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
                                                <div key={`variant-tier-wrapper-${tIdx}`} className={styles.variantCardTierWrapper}>

                                                    {/* Implementation Note for this linear step / COLLAPSE TOOLBAR */}
                                                    <div className={`${styles.variantCardTierToolbar} ${isCollapsed ? styles.variantCardTierToolbarCollapsed : styles.variantCardTierToolbarExpanded}`}>
                                                        <div className={styles.variantCardTierLayoutGroup}>

                                                            {/* --- CONDITIONALLY RENDER INTERCHANGEABLE HEADER MODES --- */}
                                                            {!isCollapsed ? (
                                                                // EDIT MODE: Standard input controls with contextual feedback
                                                                <div className={styles.variantCardTierEditMode}>
                                                                    <span className={styles.variantCardTierEditLabel}>🎯 Assign Custom Target Tier Index:</span>
                                                                    <input
                                                                        type="number"
                                                                        min="1"
                                                                        value={customEvo.tierIndex || ''}
                                                                        onChange={(e) => handleUpdateTierIndex(tIdx, customEvo, Number(e.target.value))}
                                                                        className={styles.variantCardTierEditInput}
                                                                    />
                                                                    <span className={styles.variantCardTierEditFeedback}>
                                                                        (Allows standalone custom configurations like an isolated Tier 3 or Tier 5 upgrade step)
                                                                    </span>
                                                                </div>
                                                            ) : (
                                                                // READ-ONLY DASHBOARD MODE: Completely replaces the input box layout when minimized
                                                                <div className={styles.variantCardTierDashboardMode}>
                                                                    <span className={styles.variantCardTierBadge}>
                                                                        Tier {customEvo.tierIndex || (tIdx + 1)}
                                                                    </span>

                                                                    <div className={styles.variantCardTierDashboardMetrics}>
                                                                        <span className={styles.variantCardMetricSuffix}>
                                                                            <strong>Suffix:</strong> "{UIAdapterTier.suffix || 'None'}"
                                                                        </span>
                                                                        <span className={styles.variantCardMetricLevel}>
                                                                            <strong>Req Level:</strong> {UIAdapterTier.requiredShipLevel}
                                                                        </span>
                                                                        <span className={styles.variantCardMetricYear}>
                                                                            <strong>Launch Year:</strong> {UIAdapterTier.statOverrides?.launchYear || 'Base'}
                                                                        </span>
                                                                        <span className={styles.variantCardMetricCost}>
                                                                            <strong>Evolution Cost:</strong> {UIAdapterTier.evolutionCosts && UIAdapterTier.evolutionCosts.length > 0
                                                                                ? UIAdapterTier.evolutionCosts.map((c: any) => `${c.amount} ${c.resourceType}`).join(', ')
                                                                                : 'Free'}
                                                                        </span>
                                                                        {customEvo.comment && (
                                                                            <span className={styles.variantCardMetricComment} title={customEvo.comment}>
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
                                                            className={styles.variantCardTierCollapseButton}
                                                        >
                                                            {isCollapsed ? '▲ Expand Card' : '▼ Minimize Card'}
                                                        </button>
                                                    </div>

                                                    {/* Collapsible Content Wrapper */}
                                                    {!isCollapsed && (
                                                        <>
                                                            <div className={styles.variantCardTierCommentBox}>
                                                                <label className={styles.variantCardTierCommentLabel}>Evolution Comment / Note:</label>
                                                                <input
                                                                    type="text"
                                                                    placeholder="Describe this linear upgrade step..."
                                                                    value={customEvo.comment || ''}
                                                                    onChange={(e) => handleUpdateTierComment(tIdx, customEvo, e.target.value)}
                                                                    className={styles.variantCardTierCommentInput}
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
                                    onChange={(updatedEvos: any) => onUpdateVariant({ customEvolutions: updatedEvos })}
                                />
                            )}
                        </div>
                    )}

                    {/* Empty Configuration State Notice */}
                    {activeTabsList.length === 0 && (
                        <div className={styles.variantCardEmptyExtensionsNotice}>
                            No Blueprint extensions enabled yet. Activate modules above to build custom overrides.
                        </div>
                    )}
                </>
            )}
        </div>
    );
}