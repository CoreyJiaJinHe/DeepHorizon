import React from 'react';

// Reusing components we built previously
import { OperationalCapabilitiesForm } from './OperationalCapabilitiesForm';
import { BaseStatsMatrix } from './BaseStatsMatrix';
import { HardpointLayoutManager } from './HardpointLayoutManager';
import { AllowedEquipmentManager } from './AllowedEquipmentManager';

import { type ClassTierDefinition } from "../types"

interface ProgressionTierCardProps {
    tier: ClassTierDefinition;
    tIdx: number;
    fallbackSlotCount: number;
    isBlockedByLaterTier: boolean;
    shipData: Record<string, any>;
    schema: {
        resourceTypes: string[];
        equipmentTypes: string[];
        equipmentTemplates: { code: string; type: string }[];
        speeds: string[];
        ranges: string[];
    };
    onUpdateTier: (updatedTier: ClassTierDefinition) => void;
    onRemoveTier: () => void;
}

export function ProgressionTierCard({
    tier,
    fallbackSlotCount,
    isBlockedByLaterTier,
    shipData,
    schema,
    onUpdateTier,
    onRemoveTier
}: ProgressionTierCardProps) {
    console.log(shipData)
    // Local UI state forces the manager to ALWAYS start closed (inheritance = true) on mount,
    // regardless of what data structure currently exists in the tier prop.
    const [isCustomizing, setIsCustomizing] = React.useState(false);

    // 2. Session UI state: Allows collapsing the manager to save space while preserving overrides
    const [isCollapsed, setIsCollapsed] = React.useState(false);

    // 3. Local Card UI state: Collapses the ENTIRE tier module interface when the user is done modifying it
    const [isCardCollapsed, setIsCardCollapsed] = React.useState(false);

    // 2. Handle the visibility toggle and data cleaning in one explicit block
    const toggleCustomization = () => {
        if (isCustomizing) {
            // ACTION: User hit "Reset to Baseline Selections"
            setIsCustomizing(false);
            setIsCollapsed(false);

            // Strip the property away entirely in a clean new object reference
            const { allowedEquipmentTypes, ...cleanedTier } = tier;
            onUpdateTier(cleanedTier as ClassTierDefinition);
        } else {
            // ACTION: User hit "Customize Slot Categories"
            setIsCustomizing(true);
            setIsCollapsed(false);

            // Pre-populate the custom array with whatever the ship currently inherits
            const inheritedSelections = [...(shipData.allowedEquipmentTypes || [])];
            onUpdateTier({
                ...tier,
                allowedEquipmentTypes: inheritedSelections
            });
        }
    };
    // --- Safely extract evolutionCosts or default to an empty array ---
    const activeEvolutionCosts = tier.evolutionCosts || [];

    const selectedResources = activeEvolutionCosts.map(c => c.resourceType);
    const availableResources = schema.resourceTypes.filter(res => !selectedResources.includes(res));
    const activeSlotCount = tier.statOverrides?.slotCount || fallbackSlotCount || 3;

    // 1. Create a ref to act as your high-speed scratchpad
    const tierRef = React.useRef(tier);

    // 2. Keep the ref perfectly synced whenever the parent data genuinely changes
        React.useEffect(() => {
        tierRef.current = tier;
    }, [tier]);
    const updateOverrides = (key: string, value: any) => {
        // Read from the ref to ensure we get the absolute latest mutation in this frame
        const currentTier = tierRef.current;
        // If your parent component updates via a master state hook,
        // we bridge rapid calls by mutating the local scope execution context.
        const overrides = { ...(currentTier.statOverrides || {}) };
        if (value === '') {
            delete overrides[key];
        } else {
            overrides[key] = value;
        }
        
        // Mutate the tier inline so the very next loop iteration in the same frame 
        // reads the updated object if it references it.
        // tier.statOverrides = overrides;

        // Update our scratchpad instantly so the next call in this event loop sees it
        const updatedTier = { ...currentTier, statOverrides: overrides };
        tierRef.current = updatedTier;
        // Dispatch to the parent component's master state
        onUpdateTier(updatedTier);
    };

    const computedStatsMatrixValues = React.useMemo(() => {
        const currentOverrides = tier.statOverrides || {};
        const mirror: Record<string, any> = {};

        // Scan all keys from the root shipData to act as our baseline placeholders
        Object.keys(shipData).forEach((key) => {
            // Skip the nested tiers array or metadata to avoid loops
            if (key === 'progressionTiers' || key === 'variants') return;

            mirror[key] = typeof currentOverrides[key] === 'number'
                ? currentOverrides[key]
                : shipData[key] ?? 0;
        });
        return mirror;
    }, [tier.statOverrides, shipData]);

    // COMPACT CONTEXT VIEW (Rendered when the user collapses the module after completion)
    if (isCardCollapsed) {
        return (
            <div style={{ background: '#1a1a26', padding: '8px 12px', borderRadius: '4px', marginBottom: '8px', border: '1px solid #4a5568', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <button
                        type="button"
                        onClick={() => setIsCardCollapsed(false)}
                        style={{ background: 'transparent', border: 'none', color: '#ecc94b', cursor: 'pointer', fontSize: '14px', padding: 0 }}
                    >
                        ▶
                    </button>
                    <span style={{ fontSize: '12px', color: '#ecc94b', fontWeight: 'bold' }}>
                        Tier {tier.tierIndex} Configuration {tier.requiredShipLevel ? `— Level ${tier.requiredShipLevel}` : ''} {tier.suffix ? `— (${tier.suffix})` : ''}
                    </span>
                    <span style={{ fontSize: '11px', color: '#718096', fontStyle: 'italic' }}>
                        (Modifications hidden to save workspace space)
                    </span>
                </div>
                <button
                    type="button"
                    onClick={() => setIsCardCollapsed(false)}
                    style={{ background: '#2d3748', color: '#cbd5e0', border: '1px solid #4a5568', padding: '3px 10px', fontSize: '11px', borderRadius: '3px', cursor: 'pointer' }}
                >
                    ⚙️ Expand/Modify
                </button>
            </div>
        );
    }

    // FULL CONFIGURATION VIEW
    return (
        <div style={{ background: '#161622', padding: '12px', borderRadius: '4px', marginBottom: '8px', border: '1px solid #2d3748' }}>

            {/* Header Pipeline controls */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                    <button
                        type="button"
                        onClick={() => setIsCardCollapsed(true)}
                        style={{ background: 'transparent', border: 'none', color: '#4fd1c5', cursor: 'pointer', fontSize: '14px', padding: 0 }}
                        title="Collapse this entire layout element"
                    >
                        ▼
                    </button>
                    <span style={{ fontSize: '12px', color: '#4fd1c5', fontWeight: 'bold' }}>Tier {tier.tierIndex} Upgrade Target Configuration</span>
                    <button
                        type="button"
                        disabled={isBlockedByLaterTier}
                        onClick={onRemoveTier}
                        style={{
                            background: isBlockedByLaterTier ? '#2d3748' : '#e53e3e',
                            color: isBlockedByLaterTier ? '#718096' : '#fff',
                            border: 'none',
                            padding: '2px 8px',
                            fontSize: '11px',
                            borderRadius: '3px',
                            cursor: isBlockedByLaterTier ? 'not-allowed' : 'pointer'
                        }}
                        title={isBlockedByLaterTier ? "Must remove higher tiers first" : "Delete this tier progression"}
                    >
                        ✕ Remove Tier
                    </button>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                        type="button"
                        disabled={availableResources.length === 0}
                        onClick={() => {
                            const newEvolutionCosts = [...activeEvolutionCosts, { resourceType: availableResources[0] || '', amount: 0 }];
                            onUpdateTier({ ...tier, evolutionCosts: newEvolutionCosts });
                        }}
                        style={{ background: availableResources.length === 0 ? '#4a5568' : '#2c7a7b', color: '#fff', border: 'none', padding: '4px 12px', fontSize: '11px', borderRadius: '3px', cursor: availableResources.length === 0 ? 'not-allowed' : 'pointer' }}
                    >
                        + Add Cost Requirement
                    </button>
                    <button
                        type="button"
                        onClick={() => setIsCardCollapsed(true)}
                        style={{ background: '#4a5568', color: '#fff', border: 'none', padding: '4px 12px', fontSize: '11px', borderRadius: '3px', cursor: 'pointer', fontWeight: 'bold' }}
                    >
                        ✓ Done Editing
                    </button>
                </div>
            </div>

            {/* Constraints Matrix */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#20202e', padding: '6px 10px', borderRadius: '3px', marginBottom: '10px' }}>
                <span style={{ fontSize: '11px', color: '#cbd5e0' }}>Required Hull/Ship Level for Progression:</span>
                <input
                    type="number"
                    min="1"
                    value={tier.requiredShipLevel ?? ''}
                    onChange={(e) => {
                        const nextTier = { ...tier };
                        if (e.target.value === '') nextTier.requiredShipLevel = 1;
                        else nextTier.requiredShipLevel = Number(e.target.value);
                        onUpdateTier(nextTier);
                    }}
                    placeholder="e.g. 30"
                    style={{ width: '70px', padding: '3px', background: '#0f0f13', color: '#fff', border: '1px solid #4a5568', fontSize: '11px', textAlign: 'center' }}
                />
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginRight: "0px", justifyContent: 'flex-end', flexGrow: 1 }}>
                    <span style={{ fontSize: '11px', color: '#cbd5e0' }}>Hull Name Suffix:</span>
                    <input
                        type="text"
                        value={tier.suffix ?? ''}
                        onChange={(e) => onUpdateTier({ ...tier, suffix: e.target.value })}
                        placeholder="e.g. Kai, 改, MkII (Optional)"
                        style={{ flexGrow: 1, maxWidth: '200px', padding: '3px 6px', background: '#0f0f13', color: '#fff', border: '1px solid #4a5568', fontSize: '11px' }}
                    />
                </div>
            </div>

            {/* 1. Resource Requirement Tokens Loops */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px' }}>
                {activeEvolutionCosts.map((cost, cIdx) => (
                    <div key={cIdx} style={{ display: 'flex', gap: '6px', alignItems: 'center', background: '#0f0f13', padding: '4px', borderRadius: '3px' }}>
                        <select
                            value={cost.resourceType}
                            onChange={(e) => {
                                const updatedCosts = [...activeEvolutionCosts];
                                updatedCosts[cIdx].resourceType = e.target.value;
                                onUpdateTier({ ...tier, evolutionCosts: updatedCosts });
                            }}
                            style={{ padding: '3px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568', fontSize: '11px' }}
                        >
                            {schema.resourceTypes.filter(r => r === cost.resourceType || !selectedResources.includes(r)).map(res => (
                                <option key={res} value={res}>{res}</option>
                            ))}
                        </select>
                        <input
                            type="number"
                            value={cost.amount}
                            onChange={(e) => {
                                const updatedCosts = [...activeEvolutionCosts];
                                updatedCosts[cIdx].amount = Number(e.target.value);
                                onUpdateTier({ ...tier, evolutionCosts: updatedCosts });
                            }}
                            style={{ width: '70px', padding: '3px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568', fontSize: '11px' }}
                        />
                        <button
                            type="button"
                            onClick={() => {
                                const updatedCosts = activeEvolutionCosts.filter((_, idx) => idx !== cIdx);
                                onUpdateTier({ ...tier, evolutionCosts: updatedCosts });
                            }}
                            style={{ background: 'transparent', border: 'none', color: '#fc8181', cursor: 'pointer', fontSize: '11px' }}
                        >
                            ✕
                        </button>
                    </div>
                ))}
                {activeEvolutionCosts.length === 0 && <span style={{ fontSize: '11px', color: '#718096', alignSelf: 'center' }}>No resource requirements set for this blueprint phase.</span>}
            </div>

            {/* 2. Overhaul Stat Overrides Performance Layout Matrix Grid */}
            {/* 2. REUSED OPERATIONAL CAPABILITIES MANAGER FORM */}
            <div style={{ background: '#0f0f13', padding: '10px', borderRadius: '4px', borderLeft: '3px solid #dd6b20', marginBottom: '10px' }}>
                <OperationalCapabilitiesForm
                    values={{
                        launchYear: computedStatsMatrixValues.launchYear,
                        weight: computedStatsMatrixValues.weight,
                        rarity: computedStatsMatrixValues.rarity,
                        totalFuel: computedStatsMatrixValues.totalFuel,
                        totalAmmo: computedStatsMatrixValues.totalAmmo,
                        airplaneCount: computedStatsMatrixValues.airplaneCount,
                        slotCount: computedStatsMatrixValues.slotCount,
                        speed: computedStatsMatrixValues.speed,
                        range: computedStatsMatrixValues.fireRange || computedStatsMatrixValues.range,
                    }}
                    schema={{
                        speeds: schema.speeds,
                        ranges: schema.ranges,
                    }}
                    onChange={(name, value) => {
                        // Remap visual component target names if necessary to align back to blueprint scheme
                        const modelKey = name === 'range' ? 'fireRange' : name;
                        updateOverrides(modelKey, value);
                    }}
                />
            </div>

            {/* REUSED COMPONENTIZED MATRICES ROW */}
            <div style={{ display: "flex", justifyContent: "space-between", gap: '12px', alignItems: 'stretch', marginBottom: '10px' }}>
                {/* 3. REUSED BASE STATS MATRIX LAYOUT */}
                <div style={{ flex: 1, background: '#0f0f13', padding: '10px', borderRadius: '4px', borderLeft: '3px solid #3182ce', }}>
                    <BaseStatsMatrix
                        stats={computedStatsMatrixValues || {}}
                        baselineStats={shipData}
                        title={`⚡ Tier ${tier.tierIndex} Base Stats Overrides`}
                        onChange={(name, value) => updateOverrides(name, value)}
                    />
                </div>

                {/* 4. REUSED HARDPOINT SLOTS MATRIX LAYOUT MANAGER */}
                <div style={{
                    flexDirection:'column',
                    display: 'flex',
                    flex: 1,
                    background: '#0f0f13',
                    padding: '10px',
                    }}>
                    {tier.defaultEquipmentSlots ? (
                        <HardpointLayoutManager
                            slotCount={activeSlotCount}
                            equipmentSlots={tier.defaultEquipmentSlots}
                            equipmentTemplates={schema.equipmentTemplates}
                            allowedEquipmentTypes={tier.allowedEquipmentTypes || shipData.allowedEquipmentTypes}
                            title="🛠️ Tier Loadout Configuration"
                            onSlotChange={(slotIndex, equipmentCode) => {
                                const currentSlots = tier.defaultEquipmentSlots || [];
                                const filtered = currentSlots.filter(s => s.slotIndex !== slotIndex);

                                const defaultEquipmentSlots = equipmentCode
                                    ? [...filtered, { slotIndex, equipmentCode }].sort((a, b) => a.slotIndex - b.slotIndex)
                                    : filtered;

                                onUpdateTier({ ...tier, defaultEquipmentSlots });
                            }}
                        />
                    ) : (
                        <span style={{ fontSize: '11px', color: '#718096', fontStyle: 'italic', display: 'block', marginTop: '12px' }}>
                            Currently inheriting standard inventory loadout parameters configured on the baseline shell.
                        </span>
                    )}
                        <button
                            type="button"
                            onClick={() => {
                                onUpdateTier({
                                    ...tier,
                                    defaultEquipmentSlots: tier.defaultEquipmentSlots ? undefined : []
                                });
                            }}
                            style={{bottom:'16px',
                                alignSelf: 'center',
                                marginTop:'auto',
                                background: '#2d3748',
                                color: '#cbd5e0',
                                border: 'none',
                                padding: '4px 8px',
                                fontSize: '10px',
                                borderRadius: '3px',
                                cursor: 'pointer' }}
                        >
                            {tier.defaultEquipmentSlots ? "Reset to Baseline Gear" : "⚙️ Customize Tier Loadout"}
                        </button>
                    {/* </div> */}

                    
                </div>

            </div>

            {/* 5. Reusing our Allowed Equipment Framework */}
            <div style={{ background: '#0f0f13', padding: '10px', borderRadius: '4px', borderLeft: '3px solid #2c7a7b' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        {/* Collapse Arrow Toggle (Only visible if we have active customization overrides layer active) */}
                        {isCustomizing && (
                            <button
                                type="button"
                                onClick={() => setIsCollapsed(!isCollapsed)}
                                style={{ background: 'transparent', border: 'none', color: '#4fd1c5', cursor: 'pointer', fontSize: '12px', padding: 0 }}
                            >
                                {isCollapsed ? '▶' : '▼'}
                            </button>
                        )}

                        <span style={{ fontSize: '11px', color: '#4fd1c5', fontWeight: 'bold' }}>
                            🧳 Tier {tier.tierIndex} Permitted Equipment Type Expansion
                            {isCustomizing && isCollapsed && <span style={{ color: '#a0aec0', fontWeight: 'normal', fontSize: '10px' }}> (Customized Overrides Active)</span>}
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={toggleCustomization}
                        style={{ background: '#2d3748', color: '#cbd5e0', border: 'none', padding: '2px 8px', fontSize: '10px', borderRadius: '3px', cursor: 'pointer' }}
                    >
                        {isCustomizing ? "Reset to Baseline Selections" : "⚙️ Customize Slot Categories"}
                    </button>
                </div>

                {isCustomizing ? (
                    // Hide the layout view layout container entirely if collapsed state is active
                    !isCollapsed && (
                        <div style={{ marginTop: '6px' }}>
                            <AllowedEquipmentManager
                                title=""
                                equipmentTypes={schema.equipmentTypes}
                                selectedTypes={tier.allowedEquipmentTypes || []}
                                onChange={(updatedTypes) => onUpdateTier({ ...tier, allowedEquipmentTypes: updatedTypes })}
                            />
                        </div>
                    )
                ) : (
                    <span style={{ fontSize: '11px', color: '#718096', fontStyle: 'italic' }}>
                        Inheriting base hull mounting categories setup.
                    </span>
                )}
            </div>
        </div>
    );
}