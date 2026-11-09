import React, { useState, useEffect, useReducer, useMemo, useCallback } from 'react';
//TODO: Unify the CSS. We have fucking five different CSS styles right now.
//DONE TODO: Implement showCapStats. We don't actually have a button to trigger it.
//DONE TODO: Adjust how enemy boss units are seeded. Right now, we appear to be seeding one playable version of each capturable boss.
//It's fine if I make a separate json for non-capturable bosses. But if I don't, it'll be a problem.

const styles = {
    layout: {
        container: { display: 'flex', height: '100vh', backgroundColor: 'var(--dev-root-bg, #111827)', color: 'var(--dev-text, #f3f4f6)', padding: '1rem', gap: '1rem', fontFamily: 'sans-serif', boxSizing: 'border-box' as const },
        sidebar: { width: '30%', display: 'flex', flexDirection: 'column' as const, backgroundColor: 'var(--dev-panel-bg, #1f2937)', borderRadius: '0.5rem', padding: '1rem', border: '1px solid var(--dev-border, #374151)', boxSizing: 'border-box' as const },
        editor: { width: '70%', display: 'flex', flexDirection: 'column' as const, backgroundColor: 'var(--dev-panel-bg, #1f2937)', borderRadius: '0.5rem', padding: '1.5rem', border: '1px solid var(--dev-border, #374151)', overflowY: 'auto' as const, boxSizing: 'border-box' as const },
        header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid var(--dev-border, #374151)', paddingBottom: '1rem' },
        list: { display: 'flex', flexDirection: 'column' as const, overflowY: 'auto' as const, gap: '0.5rem', flexGrow: 1, paddingRight: '0.5rem' }
    },
    cards: {
        base: { padding: '0.75rem', border: '1px solid var(--dev-card-border, #4b5563)', borderRadius: '0.25rem', cursor: 'pointer', backgroundColor: 'var(--dev-card-bg, #374151)' },
        selected: { padding: '0.75rem', border: '1px solid var(--dev-card-selected-border, #3b82f6)', borderRadius: '0.25rem', cursor: 'pointer', backgroundColor: 'var(--dev-card-selected-bg, #1e3a8a)' },
        header: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' },
        title: { fontWeight: 'bold', fontSize: '1rem', color: 'var(--dev-card-title, #93c5fd)', margin: 0 },
        subtitle: { fontSize: '0.75rem', color: 'var(--dev-text-muted, #9ca3af)', textTransform: 'capitalize' as const, margin: '0.25rem 0 0 0' },
        bossTag: { fontSize: '0.625rem', backgroundColor: 'var(--boss-tag-bg, #7f1d1d)', color: 'var(--boss-tag-text, #fca5a5)', padding: '0.25rem 0.5rem', borderRadius: '0.25rem', fontWeight: 'bold' }
    },
    forms: {
        inputGroup: { display: 'flex', flexDirection: 'column' as const, gap: '0.5rem', marginBottom: '1rem' },
        row: { display: 'flex', gap: '0.5rem' },
        input: { width: '100%', padding: '0.5rem', backgroundColor: 'var(--input-bg, #111827)', border: '1px solid var(--input-border, #4b5563)', borderRadius: '0.25rem', fontSize: '0.875rem', color: 'var(--input-text, #fff)', boxSizing: 'border-box' as const },
        select: { flexGrow: 1, padding: '0.5rem', backgroundColor: 'var(--input-bg, #111827)', border: '1px solid var(--input-border, #4b5563)', borderRadius: '0.25rem', fontSize: '0.875rem', color: 'var(--input-text, #fff)', boxSizing: 'border-box' as const },
        label: { display: 'block', fontSize: '0.75rem', color: 'var(--dev-text-muted, #9ca3af)', marginBottom: '0.25rem' },
        smallLabel: { display: 'block', fontSize: '0.625rem', textTransform: 'uppercase' as const, color: 'var(--dev-text-muted, #9ca3af)', marginBottom: '0.25rem' },
        checkboxContainer: { display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '1rem', backgroundColor: 'var(--checkbox-bg, rgba(55, 65, 81, 0.5))', border: '1px solid var(--input-border, #4b5563)', borderRadius: '0.375rem', marginBottom: '1.5rem', cursor: 'pointer' },
        sectionTitle: { fontSize: '1.125rem', fontWeight: 'bold', color: 'var(--dev-text-heading, #d1d5db)', borderBottom: '1px solid var(--dev-border, #374151)', paddingBottom: '0.25rem', marginBottom: '1rem' }
    },
    buttons: {
        primary: { backgroundColor: 'var(--btn-primary-bg, #2563eb)', color: 'var(--btn-primary-text, #fff)', padding: '0.5rem 0.75rem', borderRadius: '0.25rem', fontSize: '0.875rem', fontWeight: 600, border: 'none', cursor: 'pointer' },
        success: { backgroundColor: 'var(--btn-success-bg, #16a34a)', color: 'var(--btn-success-text, #fff)', padding: '0.5rem 1.5rem', borderRadius: '0.25rem', fontWeight: 'bold', border: 'none', cursor: 'pointer' },
        secondary: { backgroundColor: 'var(--btn-secondary-bg, #374151)', color: 'var(--btn-secondary-text, #fff)', padding: '0.25rem 0.5rem', borderRadius: '0.25rem', fontSize: '0.75rem', border: 'none', cursor: 'pointer' }
    },
    grids: {
        col2: { display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1.5rem' },
        col2Small: { display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1rem' },
        col3: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1.5rem' },
        col4: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.5rem' },
        col5: { display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.5rem' }
    },
    playablePanel: {
        container: { padding: '1rem', border: '1px solid var(--playable-panel-border, rgba(127, 29, 29, 0.5))', backgroundColor: 'var(--playable-panel-bg, rgba(69, 10, 10, 0.2))', borderRadius: '0.5rem' },
        title: { fontSize: '1.125rem', fontWeight: 'bold', color: 'var(--playable-panel-title-text, #fca5a5)', borderBottom: '1px solid var(--playable-panel-border, rgba(127, 29, 29, 0.5))', paddingBottom: '0.5rem', marginBottom: '1rem' },
        label: { display: 'block', fontSize: '0.75rem', color: 'var(--playable-panel-label-text, rgba(254, 202, 202, 0.7))', marginBottom: '0.25rem' },
        smallLabel: { display: 'block', fontSize: '0.625rem', textTransform: 'uppercase' as const, color: 'var(--playable-panel-label-text, rgba(254, 202, 202, 0.7))', marginBottom: '0.25rem' },
        input: { width: '100%', padding: '0.25rem', backgroundColor: 'var(--input-bg, #111827)', border: '1px solid var(--playable-panel-border, rgba(127, 29, 29, 0.5))', borderRadius: '0.25rem', fontSize: '0.875rem', color: 'var(--input-text, #fff)', textAlign: 'center' as const, boxSizing: 'border-box' as const }
    }
};

// --- Types & Interfaces ---

import { determineHPCap, type JsonEnemyVariant, type ShipType, type UnifiedJsonEnemyClass } from '@deephorizon/shared'
import type { SchemaConfig } from './types';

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


interface EnemySidebarProps {
    existingEntities: UnifiedJsonEnemyClass[];
    searchTerm: string;
    setSearchTerm: (value: string) => void;
    filterType: string;
    setFilterType: (value: string) => void;
    schema: SchemaConfig;
    handleCreateNew: () => void;
    selectedEntityIndex: number | null;
    handleSelectEntity: (index: number) => void;
}

function EnemySidebar({
    existingEntities,
    searchTerm,
    setSearchTerm,
    filterType,
    setFilterType,
    schema,
    handleCreateNew,
    selectedEntityIndex,
    handleSelectEntity,
}: EnemySidebarProps) {
    const filteredEntities = useMemo(() => {
        return existingEntities.filter(e => {
            const matchesSearch = e.shipClass.toLowerCase().includes(searchTerm.toLowerCase());
            const matchesType = filterType === "all" || e.shipType === filterType;
            return matchesSearch && matchesType;
        });
    }, [existingEntities, searchTerm, filterType]);

    return (
        <div style={styles.layout.sidebar}>
            <h2 style={{ margin: '0 0 1rem 0', fontSize: '1.25rem', color: 'var(--color-text)' }}>Enemy Database</h2>
            {/* Search & Filters */}
            <div style={styles.forms.inputGroup}>
                <input
                    type="text"
                    placeholder="Search class name..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    style={styles.forms.input}
                />
                <div style={styles.forms.row}>
                    <select
                        value={filterType}
                        onChange={(e) => setFilterType(e.target.value)}
                        style={styles.forms.select}
                    >
                        {/* Added "All Types" Option */}
                        <option value="all">All Types</option>
                        {schema.shipTypes.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                    <button onClick={handleCreateNew} style={styles.buttons.primary}>
                        + New
                    </button>
                </div>
            </div>
            {/* Cards List */}
            <div style={styles.layout.list}>
                {filteredEntities.map((entity, idx) => (
                    <div
                        key={idx}
                        onClick={() => handleSelectEntity(idx)}
                        style={selectedEntityIndex === idx ? styles.cards.selected : styles.cards.base}
                    >
                        <div style={styles.cards.header}>
                            <div>
                                <h3 style={styles.cards.title}>{entity.shipClass || "Unnamed Class"}</h3>
                                <p style={styles.cards.subtitle}>{entity.shipType || "Unknown"} | {entity.nationality}</p>
                            </div>
                            {Boolean(entity.playableStats) && <span style={styles.cards.bossTag}>BOSS</span>}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--dev-text-muted, #9ca3af)', marginTop: '0.5rem' }}>
                            {entity.variants.length} Variant(s)
                        </div>
                    </div>
                ))}
                {filteredEntities.length === 0 && (
                    <div style={{ textAlign: 'center', color: 'var(--dev-text-muted, #6b7280)', marginTop: '1rem', fontSize: '0.875rem' }}>
                        No enemies found.
                    </div>
                )}
            </div>
        </div>
    );
}

interface GeneralInfoSectionProps {
    formData: UnifiedJsonEnemyClass;
    schema: SchemaConfig;
    dispatch: React.Dispatch<any>;
}

function GeneralInfoSection({ formData, schema, dispatch }: GeneralInfoSectionProps) {
    return (
        <div>
            <h3 style={styles.forms.sectionTitle}>General Info</h3>
            <div style={styles.grids.col2Small}>
                <div>
                    <label style={styles.forms.label}>Ship Class Name<span style={{ color: 'var(--boss-tag-text, #ef4444)' }}>*</span></label>
                    <input
                        type="text"
                        value={formData.shipClass}
                        onChange={(e) => dispatch({ type: 'UPDATE_FIELD', field: 'shipClass', value: e.target.value })}
                        style={styles.forms.input}
                        required
                        placeholder="Abyssal XXX"
                    />
                </div>
                <div>
                    <label style={styles.forms.label}>Ship Type<span style={{ color: 'var(--boss-tag-text, #ef4444)' }}>*</span></label>
                    <select
                        value={formData.shipType}
                        onChange={(e) => dispatch({ type: 'UPDATE_FIELD', field: 'shipType', value: e.target.value })}
                        style={styles.forms.input}
                        required
                    >
                        <option value="">Select Type...</option>
                        {schema.shipTypes.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                </div>
                <div>
                    <label style={styles.forms.label}>Nationality</label>
                    <input type="text" value="Abyssal" readOnly style={{ ...styles.forms.input, color: 'var(--dev-text-muted, #9ca3af)', cursor: 'not-allowed' }} />
                </div>
                <div>
                    <label style={styles.forms.label}>Base EXP Worth</label>
                    <input
                        type="number"
                        value={formData.baseExpWorth}
                        onChange={(e) => dispatch({ type: 'UPDATE_FIELD', field: 'baseExpWorth', value: parseInt(e.target.value) || 0 })}
                        style={styles.forms.input}
                    />
                </div>
            </div>
        </div>
    );
}

interface HardpointFittingsSectionProps {
    formData: UnifiedJsonEnemyClass;
    schema: SchemaConfig;
    dispatch: React.Dispatch<any>;
    setActiveSlotIndex: (idx: number | null) => void;
    setEquipmentBrowserOpen: (isOpen: boolean) => void;
}

function HardpointFittingsSection({
    formData,
    schema,
    dispatch,
    setActiveSlotIndex,
    setEquipmentBrowserOpen
}: HardpointFittingsSectionProps) {
    return (
        <div style={{ marginTop: '2rem', padding: '1rem', backgroundColor: 'var(--input-bg, #111827)', border: '1px solid var(--dev-border, #374151)', borderRadius: '0.25rem' }}>
            <h3 style={{ fontSize: '1.125rem', fontWeight: 'bold', color: 'var(--dev-text-heading, #d1d5db)', borderBottom: '1px solid var(--dev-border, #374151)', paddingBottom: '0.5rem', marginBottom: '1rem' }}>
                Hardpoint Layout ({formData.slotCount} Slots)
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {[...Array(formData.slotCount || 0)].map((_, idx) => {
                    const current = formData.defaultEquipmentSlots.find(s => s.slotIndex === idx);
                    return (
                        <div key={idx} style={{ display: 'grid', gridTemplateColumns: '120px 1fr', alignItems: 'center', gap: '1rem' }}>
                            <span style={{ fontSize: '0.875rem', color: 'var(--dev-text-muted, #9ca3af)', fontWeight: 'bold' }}>Slot {idx + 1}:</span>
                            <select
                                value={current?.equipmentCode || ''}
                                onChange={(e) => {
                                    if (e.target.value === '__SEARCH__') {
                                        setActiveSlotIndex(idx);
                                        setEquipmentBrowserOpen(true);
                                    } else {
                                        dispatch({ type: 'UPDATE_SLOT', slotIndex: idx, equipmentCode: e.target.value });
                                    }
                                }}
                                style={{ padding: '0.5rem', backgroundColor: 'var(--dev-panel-bg, #1f2937)', border: '1px solid var(--input-border, #4b5563)', borderRadius: '0.25rem', color: 'var(--input-text, #fff)', width: '100%' }}
                            >
                                <option value="">-- Unassigned Empty Slot --</option>
                                <option value="__SEARCH__">🔍 Open Template Browser...</option>
                                {/* Standard Inline Options */}
                                {(schema.equipmentTemplates || [])
                                    .filter(template => template.code.includes('_aby_'))
                                    .map(template => (
                                        <option key={template.code} value={template.code}>
                                            {template.code} ({template.type})
                                        </option>
                                    ))}
                            </select>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

interface VariantEditorItemProps {
    variant: any;
    index: number;
    formData: UnifiedJsonEnemyClass;
    rootBaseStats: any;
    dispatch: React.Dispatch<any>;
}

function VariantEditorItem({ variant, index, formData, rootBaseStats, dispatch }: VariantEditorItemProps) {
    // Baseline for variants is the root enemy stats
    const variantStats = useMemo(() => ({
        hp: variant.hp ?? formData.hp,
        firepower: variant.firepower ?? formData.firepower,
        torpedo: variant.torpedo ?? formData.torpedo,
        aa: variant.aa ?? formData.aa,
        armor: variant.armor ?? formData.armor,
        evasion: variant.evasion ?? formData.evasion,
        asw: variant.asw ?? formData.asw,
        los: variant.los ?? formData.los,
        luck: variant.luck ?? formData.luck
    }), [variant, formData]);

    const baselineStats = useMemo(() => ({
        ...Object.fromEntries(
            SHIP_STAT_MATRIX.flatMap(stat => {
                const baseVal = variant[stat.baseKey] ?? formData[stat.baseKey] ?? 0;
                const capVal = variant.playableStats?.[stat.capKey as keyof typeof variant.playableStats]
                    ?? formData.playableStats?.[stat.capKey as keyof typeof formData.playableStats]
                    ?? baseVal;
                return [
                    [stat.baseKey, Math.max(0, Math.round(baseVal / 5))], // Scaled base stats
                    [stat.capKey, capVal]                               // Unscaled cap stats
                ];
            })),
        hp: variant.hp ?? formData.hp,
        maxBonusCapHP: variant.playableStats?.maxBonusCapHP ?? formData.playableStats?.maxBonusCapHP ?? determineHPCap(formData.shipType),
        
    }), [variant, formData]);
    console.log("Variant", variant.index,baselineStats)
    return (
        <div
            style={{
                padding: '1rem',
                backgroundColor: 'var(--input-bg, #111827)',
                border: '1px solid var(--dev-border, #374151)',
                borderRadius: '0.375rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '1rem'
            }}
        >
            {/* Variant Item Card Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.875rem', fontWeight: 'bold', color: 'var(--dev-text-muted, #9ca3af)' }}>
                    Variant #{index + 1}
                </span>
                {/* Prevent deleting if only 1 variant exists */}
                {formData.variants.length > 1 && (
                    <button
                        type="button"
                        onClick={() => dispatch({ type: 'REMOVE_VARIANT', variantIndex: index })}
                        style={{
                            background: 'transparent',
                            border: '1px solid var(--playable-panel-border, #7f1d1d)',
                            color: 'var(--boss-tag-text, #f87171)',
                            padding: '0.25rem 0.5rem',
                            borderRadius: '0.25rem',
                            fontSize: '0.75rem',
                            cursor: 'pointer'
                        }}
                    >
                        Delete Variant
                    </button>
                )}
            </div>

            {/* Variant Identifiers */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1rem' }}>
                <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--dev-text-muted, #9ca3af)', marginBottom: '0.25rem' }}>
                        Variant Code <span style={{ color: 'var(--boss-tag-text, #ef4444)' }}>*</span>
                    </label>
                    <input
                        type="text"
                        value={variant.code}
                        onChange={(e) => dispatch({ type: 'UPDATE_VARIANT_FIELD', variantIndex: index, field: 'code', value: e.target.value })}
                        style={{
                            width: '100%',
                            padding: '0.5rem',
                            backgroundColor: 'var(--dev-panel-bg, #1f2937)',
                            border: `1px solid ${!variant.code?.trim() ? 'var(--boss-tag-text, #ef4444)' : 'var(--input-border, #4b5563)'}`,
                            borderRadius: '0.25rem',
                            fontSize: '0.875rem',
                            color: 'var(--input-text, #fff)',
                            boxSizing: 'border-box'
                        }}
                        required
                    />
                </div>
                <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--dev-text-muted, #9ca3af)', marginBottom: '0.25rem' }}>
                        Name Override
                    </label>
                    <input
                        type="text"
                        value={variant.name || ''}
                        onChange={(e) => dispatch({ type: 'UPDATE_VARIANT_FIELD', variantIndex: index, field: 'name', value: e.target.value })}
                        style={{
                            width: '100%',
                            padding: '0.5rem',
                            backgroundColor: 'var(--dev-panel-bg, #1f2937)',
                            border: '1px solid var(--input-border, #4b5563)',
                            borderRadius: '0.25rem',
                            fontSize: '0.875rem',
                            color: 'var(--input-text, #fff)',
                            boxSizing: 'border-box'
                        }}
                    />
                </div>
            </div>

            {/* Description Field */}
            <div>
                <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--dev-text-muted, #9ca3af)', marginBottom: '0.25rem' }}>
                    Description
                </label>
                <input
                    type="text"
                    value={variant.description || ''}
                    onChange={(e) => dispatch({ type: 'UPDATE_VARIANT_FIELD', variantIndex: index, field: 'description', value: e.target.value })}
                    style={{
                        width: '100%',
                        padding: '0.5rem',
                        backgroundColor: 'var(--dev-panel-bg, #1f2937)',
                        border: '1px solid var(--input-border, #4b5563)',
                        borderRadius: '0.25rem',
                        fontSize: '0.875rem',
                        color: 'var(--input-text, #fff)',
                        boxSizing: 'border-box'
                    }}
                />
            </div>

            {/* Variant Stat Matrices & Panels */}
            <EnemyStatMatrix
                title="Variant Stats Override"
                stats={variantStats}
                baselineStats={rootBaseStats}
                showCapStats={false}
                onChange={(name, value) => dispatch({ type: 'UPDATE_STATS', scope: 'variant', variantIndex: index, updates: { [name]: value } })}
                onBatchChange={(updates) => dispatch({ type: 'UPDATE_STATS', scope: 'variant', variantIndex: index, updates })}
            />

            <PlayableConfigPanel
                title={`Variant "${variant.code || index + 1}" Playable Configuration`}
                playableStats={variant.playableStats}
                baselineStats={baselineStats}
                fuel={variant.totalFuel}
                ammo={variant.totalAmmo}
                weight={variant.weight}
                onToggle={(checked) => dispatch({ type: 'TOGGLE_VARIANT_PLAYABLE', variantIndex: index, checked })}
                onStatChange={(name, value) => dispatch({ type: 'UPDATE_STATS', scope: 'variantPlayable', variantIndex: index, updates: { [name]: value } })}
                onBatchStatChange={(updates) => dispatch({ type: 'UPDATE_STATS', scope: 'variantPlayable', variantIndex: index, updates })}
                onFieldChange={(field, value) => dispatch({ type: 'UPDATE_VARIANT_FIELD', variantIndex: index, field, value })}
            />
        </div>
    );
}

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
    | { type: 'REMOVE_VARIANT'; variantIndex: number } // <-- Add this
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
                playableStats: action.checked ? (defaultStats|| cur.playableStats) : undefined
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
        <div style={styles.layout.container}>
            {/* LEFT COLUMN: Explorer Sidebar */}
            <EnemySidebar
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
            <form onSubmit={handleSave} style={styles.layout.editor}>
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
                        <span className={'styles.enemyClassCreatorPanelStatus'}>{statusMsg}</span>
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
                <div style={styles.layout.header}>
                    <h2 style={{ margin: 0, fontSize: '1.5rem' }}>
                        {formData.shipClass ? `Editing: ${formData.shipClass}` : "Create New Enemy Class"}
                    </h2>
                    <button type="submit" style={styles.buttons.success}>
                        Save to Memory
                    </button>
                </div>

                <div style={styles.grids.col2}>
                    {/* Basic Info */}
                    <GeneralInfoSection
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
                    <h3 style={styles.forms.sectionTitle}>Operational Capabilities</h3>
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
                <HardpointFittingsSection
                    formData={formData}
                    schema={schema}
                    dispatch={dispatch}
                    setActiveSlotIndex={setActiveSlotIndex}
                    setEquipmentBrowserOpen={setEquipmentBrowserOpen}
                />

                {/* Root Playable Config */}
                <PlayableConfigPanel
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
            />
        </div>
    );
}


import { SHIP_STAT_MATRIX } from '@deephorizon/shared';

// --- Types & Constants ---
interface EnemyStatMatrixProps {
    stats: Record<string, number>;
    onChange: (name: string, value: number) => void;
    title?: string;
    baselineStats?: Record<string, number>;
    showCapStats?: boolean;
    allowHpCapEdit?: boolean;
    onBatchChange: (updates: Record<string, number>) => void;
}

interface IncrementalInputProps {
    value: number;
    onChange: (val: number) => void;
    baselineValue?: number;
}



// --- Subcomponents ---
function IncrementalInput({ value, onChange, baselineValue }: IncrementalInputProps) {
    const isUp = baselineValue !== undefined && value > baselineValue;
    const isDown = baselineValue !== undefined && value < baselineValue;

    let inputBg = 'var(--input-bg, #111827)';
    let borderStyle = '1px solid var(--input-border, #4b5563)';
    let colorStyle = 'var(--input-text, #ffffff)';

    if (isUp) {
        inputBg = 'var(--stat-up-bg, #22c55e)';
        borderStyle = '1px solid var(--stat-up-border, #15803d)';
        colorStyle = 'var(--stat-up-text, #ffffff)';
    } else if (isDown) {
        inputBg = 'var(--stat-down-bg, #ef4444)';
        borderStyle = '1px solid var(--stat-down-border, #991b1b)';
        colorStyle = 'var(--stat-down-text, #ffffff)';
    }

    return (
        <div style={{ display: 'inline-flex', alignItems: 'center', verticalAlign: 'middle' }}>
            {/* Decrease Button (Red) */}
            <button
                type="button"
                onClick={() => onChange(value - 1)}
                style={{
                    background: 'var(--stat-down-bg, #ef4444)',
                    borderColor: 'var(--stat-down-border, #991b1b)',
                    color: 'var(--btn-primary-text, #fff)',
                    border: '1px solid var(--stat-down-border, #991b1b)',
                    width: '22px',
                    height: '24px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    fontSize: '14px',
                    fontWeight: 'bold',
                    userSelect: 'none',
                    borderRadius: '4px 0 0 4px',
                    boxSizing: 'border-box'
                }}
            >
                −
            </button>

            {/* Input Field */}
            <input
                type="number"
                value={value}
                onChange={(e) => onChange(Number(e.target.value))}
                style={{
                    width: '40px',
                    background: inputBg,
                    color: colorStyle,
                    borderTop: borderStyle,
                    borderBottom: borderStyle,
                    borderLeft: 'none',
                    borderRight: 'none',
                    textAlign: 'center',
                    height: '24px',
                    boxSizing: 'border-box',
                    MozAppearance: 'textfield',
                    WebkitAppearance: 'none',
                    margin: 0,
                    transition: 'background-color 0.2s ease, color 0.2s ease'
                }}
            />

            {/* Increase Button (Green) */}
            <button
                type="button"
                onClick={() => onChange(value + 1)}
                style={{
                    background: 'var(--btn-success-bg, #22c55e)',
                    borderColor: 'var(--stat-up-border, #15803d)',
                    color: 'var(--btn-success-text, #fff)',
                    border: '1px solid var(--stat-up-border, #15803d)',
                    width: '22px',
                    height: '24px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    fontSize: '14px',
                    fontWeight: 'bold',
                    userSelect: 'none',
                    borderRadius: '0 4px 4px 0',
                    boxSizing: 'border-box'
                }}
            >
                +
            </button>
        </div>
    );
}

export function EnemyStatMatrix({ stats, onChange, onBatchChange, title = "Enemy Stats Matrix", baselineStats, showCapStats = false, allowHpCapEdit = false }: EnemyStatMatrixProps) {
    const [showCustomTray, setShowCustomTray] = useState(false);
    const [customBase, setCustomBase] = useState(0);
    const [customCap, setCustomCap] = useState(0);

    const adjustAllStats = (baseDelta: number, capDelta: number = 0) => {
        const updates: Record<string, number> = {};

        // HP minimum 1
        const hpVal = stats['hp'] ?? 0;
        if (hpVal !== 0) {
            const newVal = hpVal + baseDelta;
            updates['hp'] = newVal < 1 ? 1 : newVal;
        }

        // SHIP_STAT_MATRIX base keys can go to 0 (minimum 0)
        SHIP_STAT_MATRIX.map(s => s.baseKey).forEach(stat => {
            const currentValue = stats[stat] ?? 0;
            if (currentValue === 0) return;
            const newVal = currentValue + baseDelta;
            updates[stat] = newVal < 0 ? 0 : newVal;
        });

        if (showCapStats) {
            // maxBonusCapHP minimum 1 (HP-related)
            const capHpVal = stats['maxBonusCapHP'] ?? 0;
            if (capHpVal !== 0) {
                const newVal = capHpVal + capDelta;
                updates['maxBonusCapHP'] = newVal < 1 ? 1 : newVal;
            }

            // SHIP_STAT_MATRIX cap keys can go to 0 (minimum 0)
            SHIP_STAT_MATRIX.map(s => s.capKey).forEach(cap => {
                const currentValue = stats[cap] ?? 0;
                if (currentValue === 0) return;
                const newVal = currentValue + capDelta;
                updates[cap] = newVal < 0 ? 0 : newVal;
            });
        }

        // ✅ Single callback carrying all changed stats at once
        if (onBatchChange) {
            onBatchChange(updates);
        }
    };

    const equalizeCapsToBase = () => {
        const updates: Record<string, number> = {};


        // SHIP_STAT_MATRIX cap keys equalization to their current base values
        SHIP_STAT_MATRIX.forEach(s => {
            if (s.baseKey === 'hp' || s.capKey === 'maxBonusCapHP') return;

            const currentBaseVal = stats[s.baseKey];
            if (currentBaseVal !== undefined) {
                updates[s.capKey] = currentBaseVal;
            }
        });

        if (onBatchChange) {
            onBatchChange(updates);
        }
    };

    const resetToBaseline = () => {
        if (!baselineStats) return;
        const updates: Record<string, number> = {};

        // HP minimum 1
        const hpVal = baselineStats['hp'] ?? 1;
        updates['hp'] = hpVal < 1 ? 1 : hpVal;

        // SHIP_STAT_MATRIX base keys can go to 0
        SHIP_STAT_MATRIX.map(s => s.baseKey).forEach(stat => {
            if (stat === "hp") return;
            const val = baselineStats[stat] ?? 0;
            updates[stat] = val < 0 ? 0 : val;
        });

        if (showCapStats) {
            SHIP_STAT_MATRIX.forEach(s => {
                // EXPLICIT EXCEPTION: If the capKey is maxBonusCapHP, DO NOT fall back to s.baseKey (hp). 
                // Use its own baseline, otherwise default to 0.
                const val = s.capKey === 'maxBonusCapHP'
                    ? (baselineStats['maxBonusCapHP'] ?? 0)
                    : (baselineStats[s.capKey] ?? baselineStats[s.baseKey] ?? 0);

                updates[s.capKey] = val < 0 ? 0 : val;
            });
        }

        onBatchChange(updates);
    };

    // Computes colors for HP field directly based on baseline using theme variables
    const getHpStyle = (isCap = false) => {
        const baseStyle = {
            width: '40px',
            background: 'var(--input-bg, #111827)',
            color: 'var(--input-text, #ffffff)',
            borderTop: '1px solid var(--input-border, #4b5563)',
            borderBottom: '1px solid var(--input-border, #4b5563)',
            borderLeft: 'none',
            borderRight: 'none',
            textAlign: 'center' as const,
            height: '24px',
            boxSizing: 'border-box' as const,
            MozAppearance: 'textfield' as const
        };

        const statKey = isCap ? 'maxBonusCapHP' : 'hp';
        if (!baselineStats || baselineStats[statKey] === undefined) return baseStyle;

        const currentVal = stats[statKey] ?? 0;
        const baseVal = baselineStats[statKey] ?? 0;

        if (currentVal > baseVal) {
            return {
                ...baseStyle,
                background: 'var(--stat-up-bg, #22c55e)',
                borderTop: '1px solid var(--stat-up-border, #15803d)',
                borderBottom: '1px solid var(--stat-up-border, #15803d)',
                color: 'var(--stat-up-text, #ffffff)'
            };
        } else if (currentVal < baseVal) {
            return {
                ...baseStyle,
                background: 'var(--stat-down-bg, #ef4444)',
                borderTop: '1px solid var(--stat-down-border, #991b1b)',
                borderBottom: '1px solid var(--stat-down-border, #991b1b)',
                color: 'var(--stat-down-text, #ffffff)'
            };
        }
        return baseStyle;
    };

    const buttonStyle = {
        background: 'var(--btn-secondary-bg, #374151)',
        color: 'var(--btn-secondary-text, #ffffff)',
        border: '1px solid var(--dev-border, #4b5563)',
        padding: '4px 8px',
        fontSize: '11px',
        borderRadius: '3px',
        cursor: 'pointer',
        fontWeight: 'bold',
        whiteSpace: 'nowrap' as const
    };

    return (
        <div style={{ width: '100%', minWidth: '700px', color: 'var(--dev-text, #f3f4f6)' }}>
            <h4 style={{ margin: '25px 0 10px 0', color: 'var(--dev-card-title, #3182ce)', borderBottom: '1px solid var(--dev-border, #4b5563)', paddingBottom: '0.25rem' }}>
                {title}
            </h4>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px', gap: '15px', backgroundColor: 'var(--dev-panel-bg, #1f2937)', borderRadius: '4px', border: '1px solid var(--dev-border, #374151)' }}>
                <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '10%' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--dev-text, #f3f4f6)', whiteSpace: 'nowrap' }}>
                        HP Hull:
                        <input
                            type="number"
                            min="1"
                            value={stats.hp ?? 1}
                            onChange={(e) => onChange('hp', Math.max(1, Number(e.target.value)))}
                            style={getHpStyle()}
                        />
                    </label>
                    {allowHpCapEdit && (
                        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--dev-text, #f3f4f6)', whiteSpace: 'nowrap' }} title="Base HP Cap + Max Bonus Cap HP = True HP CAP">
                            Max Bonus Cap HP:
                            <IncrementalInput
                                value={stats.maxBonusCapHP ?? 0}
                                onChange={(val) => onChange('maxBonusCapHP', Math.max(0, val))}
                                baselineValue={baselineStats?.maxBonusCapHP}
                            />
                        </label>
                    )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', position: 'relative' }}>
                    <button
                        type="button"
                        style={buttonStyle}
                        onClick={equalizeCapsToBase}
                        title="Equalize all cap stats to current base values"
                    >
                        Equalize Caps
                    </button>
                    <span style={{ fontSize: '11px', color: 'var(--dev-text-muted, #9ca3af)', whiteSpace: 'nowrap' }}>Batch Adjust{showCapStats ? ' (Base/Cap)' : ''}:</span>
                    <button type="button" style={buttonStyle} onClick={() => adjustAllStats(2, 4)}>+2{showCapStats && '/+4'}</button>
                    <button type="button" style={buttonStyle} onClick={() => adjustAllStats(4, 8)}>+4{showCapStats && '/+8'}</button>

                    <button
                        type="button"
                        style={{
                            ...buttonStyle,
                            background: showCustomTray ? 'var(--dev-border, #4b5563)' : 'var(--btn-secondary-bg, #374151)',
                            borderColor: showCustomTray ? 'var(--dev-tab-active, #3182ce)' : 'var(--dev-border, #4b5563)'
                        }}
                        onClick={() => setShowCustomTray(!showCustomTray)}
                    >
                        {showCustomTray ? '✕ Close Custom' : '+X / +Y Custom'}
                    </button>

                    <button
                        type="button"
                        style={{
                            ...buttonStyle,
                            background: 'var(--stat-down-bg, #dc2626)',
                            borderColor: 'var(--stat-down-border, #991b1b)',
                            color: 'var(--stat-down-text, #ffffff)'
                        }}
                        onClick={resetToBaseline}
                        disabled={!baselineStats}
                        title={!baselineStats ? "No baseline dataset available" : "Reset all values to baseline stats"}
                    >
                        ↺ Reset
                    </button>

                    {showCustomTray && (
                        <div style={{
                            position: 'absolute', top: '110%', right: 0, background: 'var(--dev-panel-bg, #1f2937)',
                            border: '1px solid var(--dev-border, #4b5563)', padding: '8px', borderRadius: '4px',
                            display: 'flex', alignItems: 'center', gap: '8px', zIndex: 10,
                            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.25)'
                        }}>
                            <span style={{ fontSize: '11px', color: 'var(--dev-text, #f3f4f6)' }}>Base:</span>
                            <input
                                type="number"
                                value={customBase}
                                onChange={(e) => setCustomBase(Number(e.target.value))}
                                style={{ width: '35px', background: 'var(--input-bg, #111827)', color: 'var(--input-text, #f3f4f6)', border: '1px solid var(--input-border, #4b5563)', fontSize: '11px', padding: '2px', textAlign: 'center' }}
                            />
                            {showCapStats && (
                                <>
                                    <span style={{ fontSize: '11px', color: 'var(--dev-text, #f3f4f6)' }}>Cap:</span>
                                    <input
                                        type="number"
                                        value={customCap}
                                        onChange={(e) => setCustomCap(Number(e.target.value))}
                                        style={{ width: '35px', background: 'var(--input-bg, #111827)', color: 'var(--input-text, #f3f4f6)', border: '1px solid var(--input-border, #4b5563)', fontSize: '11px', padding: '2px', textAlign: 'center' }}
                                    />
                                </>
                            )}
                            <button
                                type="button"
                                style={{ background: 'var(--btn-success-bg, #38a169)', color: 'var(--btn-success-text, #fff)', padding: '2px 6px', border: 'none', borderRadius: '3px', cursor: 'pointer', fontSize: '11px', fontWeight: 'bold' }}
                                onClick={() => {
                                    adjustAllStats(customBase, customCap);
                                    setShowCustomTray(false);
                                }}
                            >
                                Apply
                            </button>
                        </div>
                    )}
                </div>
            </div>

            <div style={{ width: '100%', marginTop: '10px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: showCapStats ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)', gap: '10px' }}>
                    {SHIP_STAT_MATRIX.filter(stat => stat.baseKey !== 'hp')
                        .map(({ baseKey, capKey, label }) => (
                            <div key={baseKey} style={{
                                background: 'var(--dev-panel-bg, #1f2937)', border: '1px solid var(--dev-border, #4b5563)', padding: '10px',
                                borderRadius: '4px', display: 'flex', alignItems: 'center', justifyContent: 'space-between'
                            }}>
                                <span style={{ fontSize: '14px', color: 'var(--dev-text, #f3f4f6)' }}>{label}:</span>
                                <div style={{ overflowX: 'hidden', whiteSpace: 'nowrap' }}>
                                    <IncrementalInput
                                        value={stats[baseKey] ?? 0}
                                        onChange={(val) => onChange(baseKey, Math.max(0, val))}
                                        baselineValue={baselineStats ? baselineStats[baseKey] : undefined}
                                    />
                                    {showCapStats && (
                                        <>
                                            <span style={{ padding: '0 4px', color: 'var(--dev-text-muted, #9ca3af)', fontSize: '12px' }}>/ Cap:</span>
                                            <IncrementalInput
                                                value={stats[capKey] ?? 0}
                                                onChange={(val) => onChange(capKey, Math.max(1, val))}
                                                baselineValue={baselineStats ? baselineStats[capKey] : undefined}
                                            />
                                        </>
                                    )}
                                </div>
                            </div>
                        ))}
                </div>
            </div>
        </div>
    );
}

interface EquipmentTemplateBrowserProps {
    isOpen: boolean;
    onClose: () => void;
    onSelect: (code: string) => void;
    schema: any;
}

export function EquipmentTemplateBrowser({ isOpen, onClose, onSelect, schema }: EquipmentTemplateBrowserProps) {
    const [searchQuery, setSearchQuery] = useState('');

    if (!isOpen) return null;

    return (
        <div
            style={{
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: 'rgba(0,0,0,0.7)',
                zIndex: 9999,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
            }}
            onClick={onClose}
        >
            <div
                style={{
                    background: 'var(--dev-panel-bg, #1f2937)',
                    border: '1px solid var(--dev-border, #4b5563)',
                    borderRadius: '8px',
                    width: '600px',
                    maxWidth: '90vw',
                    maxHeight: '85vh',
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden'
                }}
                onClick={(e) => e.stopPropagation()}
            >
                <div
                    style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '1rem',
                        borderBottom: '1px solid var(--dev-border, #374151)',
                        backgroundColor: 'var(--dev-root-bg, #111827)'
                    }}
                >
                    <h4 style={{ margin: 0, color: 'var(--dev-text-heading, #f3f4f6)', fontSize: '1.125rem' }}>
                        🔍 Equipment Lookup Matrix
                    </h4>
                    <button
                        type="button"
                        onClick={onClose}
                        style={{
                            background: 'transparent',
                            border: 'none',
                            color: 'var(--dev-text-muted, #9ca3af)',
                            cursor: 'pointer',
                            fontSize: '1.25rem'
                        }}
                    >
                        ✕
                    </button>
                </div>

                <div style={{ padding: '1rem', borderBottom: '1px solid var(--dev-border, #374151)' }}>
                    <input
                        type="text"
                        placeholder="Filter across names, codes, or types..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        style={{
                            width: '100%',
                            padding: '0.75rem',
                            backgroundColor: 'var(--input-bg, #111827)',
                            border: '1px solid var(--input-border, #4b5563)',
                            borderRadius: '0.25rem',
                            color: 'var(--input-text, #ffffff)',
                            boxSizing: 'border-box'
                        }}
                    />
                </div>

                <div style={{ flex: 1, overflowY: 'auto', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {(schema?.equipmentTemplates || [])
                        .filter((item: any) => {
                            const matchString = `${item?.code || ''} ${item?.name || ''} ${item?.type || ''}`.toLowerCase();
                            return matchString.includes(searchQuery.toLowerCase());
                        })
                        .sort((a: any, b: any) => {
                            const aHasAby = a?.code?.includes('_aby_');
                            const bHasAby = b?.code?.includes('_aby_');
                            if (aHasAby && !bHasAby) return -1;
                            if (!aHasAby && bHasAby) return 1;
                            return 0;
                        })
                        .map((item: any) => (
                            <div
                                key={item.code}
                                style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    padding: '0.75rem',
                                    backgroundColor: 'var(--dev-card-bg, #374151)',
                                    borderRadius: '0.25rem',
                                    border: '1px solid var(--dev-card-border, #4b5563)'
                                }}
                            >
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.25rem' }}>
                                    <div style={{ fontWeight: 'bold', color: 'var(--dev-text, #f3f4f6)' }}>
                                        {item?.name || 'Unnamed Template'}
                                    </div>
                                    <div style={{ fontSize: '0.75rem', color: 'var(--dev-text-muted, #9ca3af)' }}>
                                        Code: <span style={{ color: 'var(--dev-card-title, #93c5fd)' }}>{item.code}</span>
                                    </div>
                                    <div style={{ fontSize: '0.75rem', color: 'var(--dev-text-muted, #9ca3af)' }}>
                                        Type: {item?.type || 'N/A'}
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => onSelect(item.code)}
                                    style={{
                                        backgroundColor: 'var(--btn-primary-bg, #2563eb)',
                                        color: 'var(--btn-primary-text, #ffffff)',
                                        border: 'none',
                                        padding: '0.5rem 1rem',
                                        borderRadius: '0.25rem',
                                        cursor: 'pointer',
                                        fontWeight: 'bold',
                                        flexShrink: 0
                                    }}
                                >
                                    Select
                                </button>
                            </div>
                        ))
                    }
                </div>
            </div>
        </div>
    );
}


interface EnemyOperationalCapabilitiesFormProps {
    values: {
        rarity: number;
        slotCount: number;
        aircraftCount: number;
        speed: string;
        range: string;
        totalFuel?: number;
        totalAmmo?: number;
        weight?: number;
    };
    schema: {
        speeds: string[];
        ranges: string[];
    };
    onChange: (name: string, value: any) => void;
}
export function EnemyOperationalCapabilitiesForm({ values, schema, onChange }: EnemyOperationalCapabilitiesFormProps) {
    const styles = {
        root: {
            display: 'grid',
            gridTemplateColumns: 'repeat(4, max-content)',
            gap: '20px 24px',
            marginTop: '15px',
        } as React.CSSProperties,
        label: {
            display: 'flex',
            flexDirection: 'column' as const,
            gap: '6px',
            color: 'var(--dev-text, inherit)',
            whiteSpace: 'nowrap' as const,
            minWidth: '180px',
        },
        input: {
            width: '100%',
            padding: '6px',
            backgroundColor: 'var(--input-bg, #111827)',
            color: 'var(--input-text, #ffffff)',
            border: '1px solid var(--input-border, #4b5563)',
            boxSizing: 'border-box' as const,
            borderRadius: '4px',
        },
        select: {
            width: '100%',
            padding: '6px',
            backgroundColor: 'var(--input-bg, #111827)',
            color: 'var(--input-text, #ffffff)',
            border: '1px solid var(--input-border, #4b5563)',
            boxSizing: 'border-box' as const,
            height: '31px',
            borderRadius: '4px',
        },
    };

    return (
        <div style={styles.root}>
            <label style={styles.label}>
                <span>Rarity Tier:</span>
                <select
                    value={values.rarity}
                    onChange={(e) => onChange('rarity', Number(e.target.value))}
                    style={styles.select}
                >
                    {[1, 2, 3, 4, 5, 6].map(v => <option key={v} value={v}>★ {v}</option>)}
                </select>
            </label>

            <label style={styles.label}>
                <span>Hardpoint Count:</span>
                <select
                    value={values.slotCount}
                    onChange={(e) => onChange('slotCount', Number(e.target.value))}
                    style={styles.select}
                >
                    {[1, 2, 3, 4, 5, 6].map(v => <option key={v} value={v}>{v} Fitting Slots</option>)}
                </select>
            </label>

            <label style={styles.label}>
                <span>Aircraft Count:</span>
                <input
                    type="number"
                    value={values.aircraftCount}
                    onChange={(e) => onChange('aircraftCount', Number(e.target.value))}
                    style={styles.input}
                />
            </label>

            <label style={styles.label}>
                <span>Speed Profile:</span>
                <select
                    value={values.speed}
                    onChange={(e) => onChange('speed', e.target.value)}
                    style={styles.select}
                >
                    {schema.speeds.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
            </label>

            <label style={styles.label}>
                <span>Fire Range Profile:</span>
                <select
                    value={values.range}
                    onChange={(e) => onChange('range', e.target.value)}
                    style={styles.select}
                >
                    {schema.ranges.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
            </label>

            {/* Conditionally rendered economic indicators for playable bosses */}
            {/* Not necessary as we have the total fuel/ammo/weight inside the PlayableConfigPanel component */}
            {/* {isPlayable && (
                <>
                    <label style={styles.label}>
                        <span>Total Fuel Capacity:</span>
                        <input
                            type="number"
                            value={values.totalFuel ?? 0}
                            onChange={(e) => onChange('totalFuel', Number(e.target.value))}
                            style={styles.input}
                        />
                    </label>

                    <label style={styles.label}>
                        <span>Total Ammo Capacity:</span>
                        <input
                            type="number"
                            value={values.totalAmmo ?? 0}
                            onChange={(e) => onChange('totalAmmo', Number(e.target.value))}
                            style={styles.input}
                        />
                    </label>

                    <label style={styles.label}>
                        <span>Weight / Displacement:</span>
                        <input
                            type="number"
                            value={values.weight ?? 0}
                            onChange={(e) => onChange('weight', Number(e.target.value))}
                            style={styles.input}
                        />
                    </label>
                </>
            )} */}
        </div>
    );
}

interface PlayableConfigPanelProps {
    title?: string;
    playableStats?: Record<string, number>;
    baselineStats: Record<string, number>;
    fuel?: number;
    ammo?: number;
    weight?: number;
    onToggle: (checked: boolean) => void;
    onStatChange: (name: string, value: number) => void;
    onBatchStatChange: (updates: Record<string, number>) => void; // Mandatory
    onFieldChange: (field: 'totalFuel' | 'totalAmmo' | 'weight', value: number) => void;
}

export function PlayableConfigPanel({
    title = "Captured / Playable Variant Configuration",
    playableStats,
    baselineStats,
    fuel,
    ammo,
    weight,
    onToggle,
    onStatChange,
    onBatchStatChange,
    onFieldChange,
}: PlayableConfigPanelProps) {
    const isPlayable = Boolean(playableStats);

    return (
        <div style={{ marginTop: '1.5rem' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', marginBottom: '1rem' }} title="This will generate playableStats array on the base class to be inherited by Variants">
                <input
                    type="checkbox"
                    checked={isPlayable}
                    onChange={(e) => onToggle(e.target.checked)}
                    style={{ width: '1.25rem', height: '1.25rem', accentColor: 'var(--playable-panel-title-text, #ef4444)' }}
                />
                <span style={{ fontWeight: 'bold', color: 'var(--playable-panel-title-text, #fca5a5)' }} >
                    Is Playable?
                </span>
            </label>

            {isPlayable && playableStats && (
                <div style={{ padding: '1rem', backgroundColor: 'var(--playable-panel-bg, #111827)', border: '1px solid var(--playable-panel-border, #374151)', borderRadius: '0.25rem' }}>
                    <h3 style={{ fontSize: '1.125rem', fontWeight: 'bold', color: 'var(--playable-panel-title-text, #fca5a5)', marginTop: 0, marginBottom: '1rem' }}>
                        {title}
                    </h3>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', marginBottom: '1rem' }}>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--playable-panel-label-text, #9ca3af)', marginBottom: '0.25rem' }}>Total Fuel</label>
                            <input
                                type="number"
                                value={fuel ?? 0}
                                onChange={(e) => onFieldChange('totalFuel', parseInt(e.target.value) || 0)}
                                style={{ width: '100%', padding: '0.5rem', backgroundColor: 'var(--input-bg, #1f2937)', border: '1px solid var(--input-border, #4b5563)', borderRadius: '0.25rem', color: 'var(--input-text, #ffffff)', boxSizing: 'border-box' }}
                            />
                        </div>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--playable-panel-label-text, #9ca3af)', marginBottom: '0.25rem' }}>Total Ammo</label>
                            <input
                                type="number"
                                value={ammo ?? 0}
                                onChange={(e) => onFieldChange('totalAmmo', parseInt(e.target.value) || 0)}
                                style={{ width: '100%', padding: '0.5rem', backgroundColor: 'var(--input-bg, #1f2937)', border: '1px solid var(--input-border, #4b5563)', borderRadius: '0.25rem', color: 'var(--input-text, #ffffff)', boxSizing: 'border-box' }}
                            />
                        </div>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--playable-panel-label-text, #9ca3af)', marginBottom: '0.25rem' }}>Weight</label>
                            <input
                                type="number"
                                value={weight ?? 0}
                                onChange={(e) => onFieldChange('weight', parseInt(e.target.value) || 0)}
                                style={{ width: '100%', padding: '0.5rem', backgroundColor: 'var(--input-bg, #1f2937)', border: '1px solid var(--input-border, #4b5563)', borderRadius: '0.25rem', color: 'var(--input-text, #ffffff)', boxSizing: 'border-box' }}
                            />
                        </div>
                    </div>

                    <EnemyStatMatrix
                        title="Playable Stats (vs Baseline)"
                        stats={playableStats}
                        showCapStats={true}
                        allowHpCapEdit={true}
                        baselineStats={baselineStats}
                        onChange={onStatChange}
                        onBatchChange={onBatchStatChange}
                    />
                </div>
            )}
        </div>
    );
}