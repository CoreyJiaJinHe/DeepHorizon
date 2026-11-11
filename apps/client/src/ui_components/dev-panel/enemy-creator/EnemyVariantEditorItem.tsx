import { type UnifiedJsonEnemyClass, SHIP_STAT_MATRIX, determineHPCap } from "@deephorizon/shared";
import { useMemo } from "react";
import { EnemyStatMatrix, PlayableConfigPanel } from "./EnemyCreatorPanel";

interface VariantEditorItemProps {
    variant: any;
    index: number;
    formData: UnifiedJsonEnemyClass;
    rootBaseStats: any;
    dispatch: React.Dispatch<any>;
}

export function VariantEditorItem({ variant, index, formData, rootBaseStats, dispatch }: VariantEditorItemProps) {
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
    console.log("Variant", variant.index, baselineStats)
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