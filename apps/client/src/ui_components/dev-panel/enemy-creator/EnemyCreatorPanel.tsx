import React, { useState, useEffect, useReducer, useMemo, useCallback } from 'react';
//TODO: Unify the CSS. We have fucking five different CSS styles right now.
//DONE TODO: Implement showCapStats. We don't actually have a button to trigger it.
//DONE TODO: Adjust how enemy boss units are seeded. Right now, we appear to be seeding one playable version of each capturable boss.
//It's fine if I make a separate json for non-capturable bosses. But if I don't, it'll be a problem.
// --- Types & Interfaces ---

import { determineHPCap, type JsonEnemyVariant, type ShipType, type UnifiedJsonEnemyClass } from '@deephorizon/shared'
import type { SchemaConfig } from '../types';
import styles from './EnemyCreatorPanel.module.css'
import { EnemySidebarCodex } from './EnemySidebarCodex';
import { VariantEditorItem } from './EnemyVariantEditorItem';
import { EnemyHardpointFittingsSection } from './EnemyHardpointFittingsSection';
import { EnemyGeneralInfoSection } from './EnemyGeneralInfoSection';
import { EquipmentTemplateBrowser } from '../../shared_components/EquipmentTemplateBrowser';
import { EnemyOperationalCapabilitiesForm } from './EnemyOperationalCapabilitiesForm';
import { EnemyStatMatrix } from './EnemyStatMatrix';


// --- Mock Data ---
const mockExistingData: UnifiedJsonEnemyClass[] = [
    {
        shipClass: "Abyssal Boss Battleship",
        shipType: "battleship",
        nationality: "Abyssal",
        rarity: 5,
        slotCount: 4,
        speed: "fast",
        range: "long",
        aircraftCount: 12,
        baseExpWorth: 600,
        totalFuel: 90,
        totalAmmo: 120,
        weight: 32000,
        hp: 100, firepower: 92, torpedo: 0, aa: 50, armor: 130, evasion: 20, asw: 0, los: 60, luck: 15,
        playableStats: {
            slotCount: 4,
            hp: 85, firepower: 92, torpedo: 0, aa: 80, armor: 90, evasion: 20, asw: 0, los: 55, luck: 1
        },
        defaultEquipmentSlots: [
            { slotIndex: 0, equipmentCode: "wpn_aby_410mm_twin" },
            { slotIndex: 1, equipmentCode: "wpn_aby_410mm_twin" }
        ],
        variants: [
            {
                code: "E_BOSS_BATTLESHIP_01",
                name: "Abyssal Princess",
                description: "The wild, uncontrolled boss encounter."
            },
            {
                code: "E_BOSS_BATTLESHIP_02",
                name: "Abyssal Princess (Desperate)",
                description: "An empowered boss variation.",
                hp: 150, firepower: 140, armor: 160
            }
        ]
    }
];

// Define a default variant template for initial state
const defaultInitialVariant: JsonEnemyVariant = {
    code: "E_NEW_VARIANT_01",
    name: "New Enemy Variant 1",
    description: "Auto-generated variant descriptor."
};

const emptyFormState: UnifiedJsonEnemyClass = {
    shipClass: "",
    shipType: "ironclad",
    nationality: "Abyssal",
    rarity: 1,
    slotCount: 1,
    speed: "slow",
    range: "short",
    aircraftCount: 0,
    baseExpWorth: 100,
    hp: 1, firepower: 1, torpedo: 1, aa: 1, armor: 1, evasion: 1, asw: 1, los: 1, luck: 1,
    defaultEquipmentSlots: [],
    variants: [defaultInitialVariant] // Always starts with 1 default variant
};




// --- Main Component ---
interface EnemyCreatorPanelProps {
    apiUrl: string;
}
// --- Form Reducer & State Types ---
type StatScope = 'base' | 'rootPlayable' | 'variant' | 'variantPlayable';

type FormAction =
    | { type: 'SET_FORM'; payload: UnifiedJsonEnemyClass }
    | { type: 'UPDATE_FIELD'; field: keyof UnifiedJsonEnemyClass; value: any }
    | { type: 'TOGGLE_ROOT_PLAYABLE'; checked: boolean }
    | { type: 'UPDATE_SLOT'; slotIndex: number; equipmentCode: string }
    | { type: 'ADD_VARIANT' }
    | { type: 'REMOVE_VARIANT'; variantIndex: number }
    | { type: 'UPDATE_VARIANT_FIELD'; variantIndex: number; field: string; value: any }
    | { type: 'TOGGLE_VARIANT_PLAYABLE'; variantIndex: number; checked: boolean }
    | {
        type: 'UPDATE_STATS';
        scope: StatScope;
        variantIndex?: number;
        updates: Record<string, number>;
    };

function enemyFormReducer(state: UnifiedJsonEnemyClass, action: FormAction): UnifiedJsonEnemyClass {
    switch (action.type) {
        case 'SET_FORM':
            return action.payload;

        case 'UPDATE_FIELD':
            const value = typeof action.value === 'number' ? Math.max(0, action.value) : action.value;
            return { ...state, [action.field]: value };

        case 'TOGGLE_ROOT_PLAYABLE':
            return {
                ...state,
                totalFuel: action.checked ? state.totalFuel || 0 : undefined,
                totalAmmo: action.checked ? state.totalAmmo || 0 : undefined,
                weight: action.checked ? state.weight || 0 : undefined,
                playableStats: action.checked ? (state.playableStats || {
                    slotCount: state.slotCount, hp: state.hp,
                    firepower: Math.max(0, Math.round((state.firepower ?? 0) / 5)),
                    torpedo: Math.max(0, Math.round((state.torpedo ?? 0) / 5)),
                    aa: Math.max(0, Math.round((state.aa ?? 0) / 5)),
                    armor: Math.max(0, Math.round((state.armor ?? 0) / 5)),
                    evasion: Math.max(0, Math.round((state.evasion ?? 0) / 5)),
                    asw: Math.max(0, Math.round((state.asw ?? 0) / 5)),
                    los: Math.max(0, Math.round((state.los ?? 0) / 5)),
                    luck: Math.max(0, Math.round((state.luck ?? 0) / 5)),
                    // AUTOMATIC HP CAP FILL: When shipType changes, calculate new maxBonusCapHP
                    maxBonusCapHP: determineHPCap(state.shipType as ShipType),

                    capFirepower: state.firepower, capTorpedo: state.torpedo, capAA: state.aa, capArmor: state.armor,
                    capEvasion: state.evasion, capASW: state.asw, capLOS: state.los, capLuck: state.luck
                }) : undefined
            };

        case 'UPDATE_SLOT': {
            const slots = [...state.defaultEquipmentSlots];
            const idx = slots.findIndex(s => s.slotIndex === action.slotIndex);
            if (!action.equipmentCode) {
                if (idx >= 0) slots.splice(idx, 1);
            } else if (idx >= 0) {
                slots[idx] = { ...slots[idx], equipmentCode: action.equipmentCode };
            } else {
                slots.push({ slotIndex: action.slotIndex, equipmentCode: action.equipmentCode });
            }
            return { ...state, defaultEquipmentSlots: slots };
        }

        case 'ADD_VARIANT': {
            const nextIdx = state.variants.length + 1;
            const autoCode = state.shipClass
                ? `E_${state.shipClass.toUpperCase().replace(/\s+/g, '_')}_0${nextIdx}`
                : `E_NEW_VARIANT_0${nextIdx}`;

            const newVariant: JsonEnemyVariant = {
                code: autoCode,
                name: `${state.shipClass || 'New Enemy'} Variant ${nextIdx}`,
                description: "Auto-generated variant descriptor."
            };
            return { ...state, variants: [...state.variants, newVariant] };
        }
        case 'REMOVE_VARIANT': {
            // Prevent removing if only 1 variant exists
            if (state.variants.length <= 1) return state;

            const variants = state.variants.filter((_, idx) => idx !== action.variantIndex);
            return { ...state, variants };
        }

        case 'UPDATE_VARIANT_FIELD': {
            const variants = [...state.variants];
            variants[action.variantIndex] = {
                ...variants[action.variantIndex],
                [action.field]: action.value
            };
            return { ...state, variants };
        }

        case 'TOGGLE_VARIANT_PLAYABLE': {
            const variants = [...state.variants];
            const cur = variants[action.variantIndex];

            const sourceFirepower = cur.firepower ?? state.firepower ?? 0;
            const sourceTorpedo = cur.torpedo ?? state.torpedo ?? 0;
            const sourceAa = cur.aa ?? state.aa ?? 0;
            const sourceArmor = cur.armor ?? state.armor ?? 0;
            const sourceEvasion = cur.evasion ?? state.evasion ?? 0;
            const sourceAsw = cur.asw ?? state.asw ?? 0;
            const sourceLos = cur.los ?? state.los ?? 0;
            const sourceLuck = cur.luck ?? state.luck ?? 0;

            const defaultStats = {
                slotCount: cur.slotCount ?? state.slotCount,
                hp: cur.hp ?? state.hp,
                firepower: Math.max(0, Math.round(sourceFirepower / 5)),
                torpedo: Math.max(0, Math.round(sourceTorpedo / 5)),
                aa: Math.max(0, Math.round(sourceAa / 5)),
                armor: Math.max(0, Math.round(sourceArmor / 5)),
                evasion: Math.max(0, Math.round(sourceEvasion / 5)),
                asw: Math.max(0, Math.round(sourceAsw / 5)),
                los: Math.max(0, Math.round(sourceLos / 5)),
                luck: Math.max(0, Math.round(sourceLuck / 5)),
                maxBonusCapHP: determineHPCap(state.shipType as ShipType),
                capFirepower: sourceFirepower,
                capTorpedo: sourceTorpedo,
                capAA: sourceAa,
                capArmor: sourceArmor,
                capEvasion: sourceEvasion,
                capASW: sourceAsw,
                capLOS: sourceLos,
                capLuck: sourceLuck
            };

            variants[action.variantIndex] = {
                ...cur,
                totalFuel: action.checked ? cur.totalFuel || 0 : undefined,
                totalAmmo: action.checked ? cur.totalAmmo || 0 : undefined,
                weight: action.checked ? cur.weight || 0 : undefined,
                playableStats: action.checked ? (defaultStats || cur.playableStats) : undefined
            };
            return { ...state, variants };
        }
        case 'UPDATE_STATS': {
            const { scope, variantIndex, updates } = action;
            // Clamp every incoming stat value to 0 minimum
            const sanitizedUpdates: Record<string, number> = {};
            for (const [key, val] of Object.entries(updates)) {
                sanitizedUpdates[key] = Math.max(0, val);
            }

            if (scope === 'base') {
                return { ...state, ...updates };
            }

            if (scope === 'rootPlayable') {
                if (!state.playableStats) return state;
                return {
                    ...state,
                    playableStats: { ...state.playableStats, ...updates }
                };
            }

            if (variantIndex === undefined) return state;
            const variants = [...state.variants];
            const targetVariant = variants[variantIndex];
            if (!targetVariant) return state;

            if (scope === 'variant') {
                variants[variantIndex] = { ...targetVariant, ...updates };
                return { ...state, variants };
            }

            if (scope === 'variantPlayable') {
                if (!targetVariant.playableStats) return state;
                variants[variantIndex] = {
                    ...targetVariant,
                    playableStats: { ...targetVariant.playableStats, ...updates }
                };
                return { ...state, variants };
            }

            return state;
        }

        default:
            return state;
    }
}

export default function EnemyCreatorPanel({ apiUrl }: EnemyCreatorPanelProps) {
    const [statusMsg, setStatusMsg] = useState('');

    const [existingEntities, setExistingEntities] = useState<UnifiedJsonEnemyClass[]>([]);
    const [searchTerm, setSearchTerm] = useState("");
    const [filterType, setFilterType] = useState<string>("all");
    // const [formData, setFormData] = useState<UnifiedJsonEnemyClass>(emptyFormState);
    const [selectedEntityIndex, setSelectedEntityIndex] = useState<number | null>(null);
    const [schema, setSchema] = useState<SchemaConfig>({
        shipTypes: [], nationalities: [], speeds: [], ranges: [], equipBehaviorKeyTypes: [], equipmentTypes: [], equipmentTemplates: [], resourceTypes: []
    });
    // --- New States for Equipment Browser ---
    const [equipmentBrowserOpen, setEquipmentBrowserOpen] = useState(false);
    const [activeSlotIndex, setActiveSlotIndex] = useState<number | null>(null);
    // Form Reducer Core
    const [formData, dispatch] = useReducer(enemyFormReducer, emptyFormState);

    useEffect(() => {
        const fetchSchemaData = async () => {
            try {
                const res = await fetch(`${apiUrl}/dev/api/dev-metadata`);
                if (res.ok) {
                    const data = await res.json();
                    setSchema(data);
                }
            } catch (err) {
                console.error("Critical failure compiling base developer schema registry hooks", err);
            }
        };
        fetchSchemaData();

        const fetchEnemyData = async () => {
            try {
                const res = await fetch(`${apiUrl}/dev/api/get-enemies`);
                if (res.ok) {
                    const data = await res.json();
                    setExistingEntities(data.enemies);
                }
            } catch (err) {
                console.error("Critical failure compiling base developer schema registry hooks", err);
            }
        };
        fetchEnemyData();
    }, [apiUrl]);

    // useEffect(() => {
    //     setExistingEntities(mockExistingData);
    // }, []);

    const filteredEntities = useMemo(() => {
        return existingEntities.filter(e => {
            const matchesSearch = e.shipClass.toLowerCase().includes(searchTerm.toLowerCase());
            const matchesType = filterType === "all" || e.shipType === filterType;
            return matchesSearch && matchesType;
        });
    }, [existingEntities, searchTerm, filterType]);

    const handleSelectEntity = useCallback((index: number) => {
        setSelectedEntityIndex(index);
        dispatch({ type: 'SET_FORM', payload: JSON.parse(JSON.stringify(filteredEntities[index])) });
    }, [filteredEntities]);

    const handleCreateNew = useCallback(() => {
        setSelectedEntityIndex(null);
        // Default to "ironclad" if 'all' is selected, otherwise default to the current active filter type
        const activeShipType = (filterType === "all" ? "ironclad" : filterType) as any; // Explicit cast since ShipType could be strictly typed

        dispatch({
            type: 'SET_FORM',
            payload: {
                ...emptyFormState,
                shipType: activeShipType,
                variants: [
                    {
                        code: "E_NEW_VARIANT_01",
                        name: "New Enemy Variant 1",
                        description: "Auto-generated variant descriptor."
                    }
                ]
            }
        });
    }, [filterType]);

    const validateForm = (): string | null => {
        // 1. Root Level Required Fields
        if (!formData.shipClass || !formData.shipClass.trim()) {
            return "Ship Class Name is required.";
        }
        if (!formData.shipType) {
            return "Ship Type is required.";
        }

        // 2. Variant Level Required Fields
        if (formData.variants.length === 0) {
            return "At least one Hostile Variant is required.";
        }

        for (let i = 0; i < formData.variants.length; i++) {
            const variant = formData.variants[i];
            if (!variant.code || !variant.code.trim()) {
                return `Variant #${i + 1} is missing a Code.`;
            }
        }

        return null; // All validation checks passed
    };

    const handleSave = async (e: React.FormEvent) => {
        if (e) e.preventDefault();
        // Run validation check
        const errorMsg = validateForm();
        if (errorMsg) {
            setStatusMsg(`❌ ${errorMsg}`);
            return;
        }

        console.log("Saving entity payload:", formData);
        try {
            const response = await fetch(`${apiUrl}/dev/api/write-enemy`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });
            console.log(response);
            if (response.ok) {
                setStatusMsg('✅ Configuration generated and written successfully.');
            } else {
                setStatusMsg('❌ Host pipeline rejected configuration data.');
            }
        } catch {
            setStatusMsg('❌ Local connection failure.');
        }
    };

    const rootBaseStats = useMemo(() => ({
        hp: formData.hp, firepower: formData.firepower, torpedo: formData.torpedo,
        aa: formData.aa, armor: formData.armor, evasion: formData.evasion,
        asw: formData.asw, los: formData.los, luck: formData.luck
    }), [formData]);

    // const isPlayable = Boolean(formData.playableStats);
    console.log(formData);

    return (
        <div style={{ display: 'flex', height: '100vh', backgroundColor: 'var(--dev-root-bg, #111827)', color: 'var(--dev-text, #f3f4f6)', padding: '1rem', gap: '1rem', fontFamily: 'sans-serif', boxSizing: 'border-box' }}>
            {/* LEFT COLUMN: Explorer Sidebar */}
            <EnemySidebarCodex
                existingEntities={existingEntities}
                searchTerm={searchTerm}
                setSearchTerm={setSearchTerm}
                filterType={filterType}
                setFilterType={setFilterType}
                schema={schema}
                handleCreateNew={handleCreateNew}
                selectedEntityIndex={selectedEntityIndex}
                handleSelectEntity={handleSelectEntity}
            />

            {/* RIGHT COLUMN: Form Editor */}
            <form onSubmit={handleSave} style={{ width: '70%', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--dev-panel-bg, #1f2937)', borderRadius: '0.5rem', padding: '1.5rem', border: '1px solid var(--dev-border, #374151)', overflowY: 'auto', boxSizing: 'border-box' }}>
                {/* Closable Status Banner Row */}
                {statusMsg && (
                    <div
                        className={'styles.enemyClassCreatorPanelStatusHeader'}
                        style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '0.5rem 0.75rem',
                            marginBottom: '0.75rem',
                            borderRadius: '4px'
                        }}
                    >
                        <span>{statusMsg}</span>
                        <button
                            type="button"
                            onClick={() => setStatusMsg('')}
                            style={{
                                background: 'transparent',
                                border: 'none',
                                cursor: 'pointer',
                                fontSize: '1rem',
                                lineHeight: 1,
                                padding: '0 0.25rem',
                                color: 'inherit'
                            }}
                            aria-label="Close status message"
                        >
                            ✕
                        </button>
                    </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid var(--dev-border, #374151)', paddingBottom: '1rem' }}>
                    <h2 style={{ margin: 0, fontSize: '1.5rem', color: 'var(--dev-text-heading)'}}>
                        {formData.shipClass ? `Editing: ${formData.shipClass}` : "Create New Enemy Class"}
                    </h2>
                    <button type="submit" style={{ backgroundColor: 'var(--btn-success-bg, #16a34a)', color: 'var(--btn-success-text, #fff)', padding: '0.5rem 1.5rem', borderRadius: '0.25rem', fontWeight: 'bold', border: 'none', cursor: 'pointer' }}>
                        Save to Memory
                    </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1.5rem' }}>
                    {/* Basic Info */}
                    <EnemyGeneralInfoSection
                        formData={formData}
                        schema={schema}
                        dispatch={dispatch}
                    />
                    {/* Base Combat Stats */}
                    <div>
                        <EnemyStatMatrix
                            title="Base Hostile Stats"
                            stats={rootBaseStats}
                            onChange={(name, value) => dispatch({ type: 'UPDATE_STATS', scope: 'base', updates: { [name]: value } })}
                            onBatchChange={(updates) => dispatch({ type: 'UPDATE_STATS', scope: 'base', updates })}
                        />
                    </div>
                </div>

                {/* Specialized Enemy Operational Capabilities Section */}
                <div>
                    <h3 style={{ fontSize: '1.125rem', fontWeight: 'bold', color: 'var(--dev-text-heading, #d1d5db)', borderBottom: '1px solid var(--dev-border, #374151)', paddingBottom: '0.25rem', marginBottom: '1rem' }}>Operational Capabilities</h3>
                    <EnemyOperationalCapabilitiesForm
                        values={{
                            rarity: formData.rarity,
                            slotCount: formData.slotCount,
                            aircraftCount: formData.aircraftCount,
                            speed: formData.speed,
                            range: formData.range,
                            totalFuel: formData.totalFuel,
                            totalAmmo: formData.totalAmmo,
                            weight: formData.weight,
                        }}
                        schema={{ speeds: schema.speeds, ranges: schema.ranges }}
                        onChange={(name, value) => dispatch({ type: 'UPDATE_FIELD', field: name as keyof UnifiedJsonEnemyClass, value })}
                    />
                </div>

                {/* Hardpoint Fittings */}
                <EnemyHardpointFittingsSection
                    formData={formData}
                    schema={schema}
                    dispatch={dispatch}
                    setActiveSlotIndex={setActiveSlotIndex}
                    setEquipmentBrowserOpen={setEquipmentBrowserOpen}
                />

                {/* Root Playable Config */}
                {/* <PlayableConfigPanel
                playableStats={formData.playableStats}
                baselineStats={rootBaseStats}
                fuel={formData.totalFuel}
                ammo={formData.totalAmmo}
                weight={formData.weight}
                onToggle={(checked) => dispatch({ type: 'TOGGLE_ROOT_PLAYABLE', checked })}
                onStatChange={(name, value) => dispatch({ type: 'UPDATE_STATS', scope: 'rootPlayable', updates: { [name]: value } })}
                onBatchStatChange={(updates) => dispatch({ type: 'UPDATE_STATS', scope: 'rootPlayable', updates })}
                onFieldChange={(field, value) => dispatch({ type: 'UPDATE_FIELD', field, value })}
            />
*/}
                {/* Variants Section */}
                <div style={{ marginTop: '1rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--dev-border, #374151)', paddingBottom: '0.5rem', marginBottom: '1rem' }}>
                        <h3 style={{ fontSize: '1.125rem', fontWeight: 'bold', color: 'var(--dev-text-heading, #d1d5db)', margin: 0 }}>Hostile Variants</h3>
                        <button type="button" onClick={() => dispatch({ type: 'ADD_VARIANT' })} style={{ backgroundColor: 'var(--btn-secondary-bg, #374151)', color: 'var(--btn-secondary-text, #fff)', padding: '0.25rem 0.5rem', borderRadius: '0.25rem', fontSize: '0.75rem', border: 'none', cursor: 'pointer' }}>Add Variant</button>
                    </div>

                    {formData.variants.length === 0 ? (
                        <p style={{ fontSize: '0.875rem', color: 'var(--dev-text-muted, #6b7280)' }}>No variants defined. Add one to generate instances.</p>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                            {formData.variants.map((variant, index) => (
                                <VariantEditorItem
                                    key={index}
                                    variant={variant}
                                    index={index}
                                    formData={formData}
                                    rootBaseStats={rootBaseStats}
                                    dispatch={dispatch}
                                />
                            ))}
                        </div>
                    )}
                </div>
            </form>
            {/* Modal Portal Mount */}
            <EquipmentTemplateBrowser
                isOpen={equipmentBrowserOpen}
                schema={schema}
                onClose={() => {
                    setEquipmentBrowserOpen(false);
                    setActiveSlotIndex(null);
                }}
                onSelect={(code) => {
                    if (activeSlotIndex !== null) {
                        dispatch({ type: 'UPDATE_SLOT', slotIndex: activeSlotIndex, equipmentCode: code });
                    }
                    setEquipmentBrowserOpen(false);
                    setActiveSlotIndex(null);
                }}
                forAbyssal={true}
            />
        </div>
    );
}

