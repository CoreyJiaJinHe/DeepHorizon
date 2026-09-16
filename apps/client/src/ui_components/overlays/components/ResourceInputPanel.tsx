import React, { useState, useEffect } from 'react';

import { type CoreResources } from "@deephorizon/shared"

import styles from './ResourceInputPanel.module.css';
import { useGameInventoryData } from '../../../context/InventoryDataContext';

const RESOURCE_LABELS: Record<CoreResources, string> = {
    fuel: 'Fuel',
    ammo: 'Ammo',
    steel: 'Steel',
    bauxite: 'Bauxite',
    rare_earths: 'Rare Earths'
};

// --- Sub-components (Sub-modules/Panels) ---
export interface ResourceInputState {
    fuel: number;
    ammo: number;
    steel: number;
    bauxite: number;
    rare_earths?: number;
}

// Discriminator 1: Construction Mode (with optional Fast Build toggle)
type FastBuildPanelProps = {
    mode: 'fastBuild';
    allowFastBuild?: boolean;
    onSubmit: (resources: ResourceInputState, fastBuild: boolean) => Promise<void>;
};

// Discriminator 2: Batch/Crafting Mode (with Count input)
type CountPanelProps = {
    mode: 'count';
    minCount?: number; // default: 1
    maxCount?: number; // default: 10
    onSubmit: (resources: ResourceInputState, count: number) => Promise<void>;
};

export type ResourceInputPanelProps = (FastBuildPanelProps | CountPanelProps) & {
    isOpen: boolean;
    onClose: () => void;
    showRareEarths: boolean;
    title?: string;
    submitLabel?: string;
    submittingLabel?: string;
    // Simple flat min/max props with defaults matching your original component
    minResourceLimit?: number;       // default: 10
    maxResourceLimit?: number;       // default: 1000
    minRareEarthsLimit?: number;     // default: 0
    maxRareEarthsLimit?: number;     // default: 1000
};

export const ResourceInputPanel: React.FC<ResourceInputPanelProps> = (props) => {
    const {
        isOpen,
        onClose,
        showRareEarths,
        title = "Initiate Construction Materials",
        submitLabel = "Begin Construction",
        submittingLabel = "Laying Down Hull...",
        minResourceLimit = 10,
        maxResourceLimit = 1000,
        minRareEarthsLimit = 0,
        maxRareEarthsLimit = 1000,
    } = props;
    
    const { resources: playerResources } = useGameInventoryData();

    const [resources, setResources] = useState<ResourceInputState>({
        fuel: minResourceLimit,
        ammo: minResourceLimit,
        steel: minResourceLimit,
        bauxite: minResourceLimit,
            ...(showRareEarths ? { rare_earths: minRareEarthsLimit } : {}),
    });
    
    // Explicit state isolated per mode
    const [fastBuild, setFastBuild] = useState(false);
    const [count, setCount] = useState<number>(props.mode === 'count' ? (props.minCount ?? 1) : 1);
    const [isSubmitting, setIsSubmitting] = useState(false);
    
    // ─── RESOURCE VALIDATION CHECK ─────────────────────────────────────────────
    // Calculate total required cost multiplier if using 'count' mode
    const multiplier = props.mode === 'count' ? count : 1;

    const hasInsufficientResources = Object.entries(resources).some(([key, val]) => {
        const resourceKey = key as CoreResources;

        // Skip rare_earths check if disabled
        if (resourceKey === 'rare_earths' && !showRareEarths) return false;

        const inputAmount = (val ?? 0) * multiplier;
        const availableAmount = playerResources[resourceKey] ?? 0;

        return inputAmount > availableAmount;
    });


    // Get min/max based on whether it's rare earths or standard resources
    const getMin = (key: CoreResources) => (key === 'rare_earths' ? minRareEarthsLimit : minResourceLimit);
    const getMax = (key: CoreResources) => (key === 'rare_earths' ? maxRareEarthsLimit : maxResourceLimit);

    const handleAdjust = (key: CoreResources, amount: number) => {
        const minLimit = getMin(key);
        const maxLimit = getMax(key);
        setResources((prev) => {
            const currentVal = prev[key] ?? minLimit;
            return {
                ...prev,
                [key]: Math.min(maxLimit, Math.max(minLimit, currentVal + amount)),
            };
        });
    };


    const handleDirectChange = (key: CoreResources, val: string) => {
        const minLimit = getMin(key);
        const maxLimit = getMax(key);
        const parsed = parseInt(val, 10);
        setResources((prev) => ({
            ...prev,
            [key]: isNaN(parsed) ? minLimit : Math.min(maxLimit, Math.max(minLimit, parsed)),
        }));
    };

    const handleSetMax = (key: CoreResources) => {
        setResources((prev) => ({ ...prev, [key]: getMax(key) }));
    };

    const handleReset = (key: CoreResources) => {
        setResources((prev) => ({ ...prev, [key]: getMin(key) }));
    };
    // 2. Submit: Omit rare_earths if showRareEarths is false OR if value is 0
    const handleSubmit = async () => {
        if (hasInsufficientResources) return;

        setIsSubmitting(true);
        try {
            // Strip rare_earths from payload if showRareEarths is disabled
            const payload: ResourceInputState = { ...resources };
            if (!showRareEarths || !payload.rare_earths || payload.rare_earths <= 0) {
                delete payload.rare_earths;
            }
            console.log(payload)
            if (props.mode === 'count') {
                // Directly passes count: number
                await props.onSubmit(payload, count);
            } else {
                // Directly passes fastBuild: boolean (maintains exact signature of your original component)
                await props.onSubmit(payload, fastBuild);
            }
            onClose();
        } catch (err) {
            console.error(err);
        } finally {
            setIsSubmitting(false);
        }
    };

    // Helper macro to maintain fully uniform control layouts across items
    const renderInputBox = (key: CoreResources, isFullWidth = false) => (
        <div key={key} className={isFullWidth ? styles.resourceInputPanelBoxFullWidth : styles.resourceInputPanelBox}>
            <label className={styles.resourceInputPanelLabel}>{RESOURCE_LABELS[key]}</label>

            <div className={styles.resourceInputPanelControls}>
                <div className={styles.resourceInputPanelControlGroupLeft}>
                    <button type="button" onClick={() => handleReset(key)}>Reset</button>
                    <button type="button" onClick={() => handleAdjust(key, -10)}>-10</button>
                    <button type="button" onClick={() => handleAdjust(key, -1)}>-1</button>
                </div>

                <input
                    type="number"
                    value={resources[key]}
                    onChange={(e) => handleDirectChange(key, e.target.value)}
                    className={styles.resourceInputPanelDirectInput}
                    min={getMin(key)}
                    max={getMax(key)}
                />

                <div className={styles.resourceInputPanelControlGroupRight}>
                    <button type="button" onClick={() => handleAdjust(key, 1)}>+1</button>
                    <button type="button" onClick={() => handleAdjust(key, 10)}>+10</button>
                    <button type="button" onClick={() => handleSetMax(key)}>Max</button>
                </div>
            </div>
        </div>
    );

    const hasFooterControl = (props.mode !== 'count' && props.allowFastBuild) || props.mode === 'count';

    return (
        <div className={`${styles.resourceInputPanelOverlay} ${isOpen ? styles.active : ''}`}>
            <div className={styles.resourceInputPanelHeader}>
                <h3>{title}</h3>
                <button className={styles.resourceInputPanelCloseBtn} onClick={onClose}>&times;</button>
            </div>

            {/* Symmetrical 2x2 Core Sub-grid block */}
            <div className={styles.panelBodyScrollFrame}>
                {/* 1. Symmetrical 2x2 Core Sub-grid */}
                <div className={styles.resourceInputPanelGrid}>
                    {renderInputBox('fuel')}
                    {renderInputBox('ammo')}
                    {renderInputBox('steel')}
                    {renderInputBox('bauxite')}
                    <div style={{ gridColumn: 'span 2', display: 'flex', justifyContent: 'center' }}>
                        {showRareEarths && renderInputBox('rare_earths')}
                    </div>
                </div>

                {/* 2. Rare Earths positioned explicitly between the grid and the button */}
            </div>

            <div className={styles.resourceInputPanelFooterActions} style={{ justifyContent: hasFooterControl ? 'space-between' : 'center' }}>
                {/* Mode A: Fast Build Toggle */}
                {props.mode !== 'count' && props.allowFastBuild && (
                    <label className={styles.fastBuildToggleWrapper}>
                        <input
                            type="checkbox"
                            checked={fastBuild}
                            onChange={(e) => setFastBuild(e.target.checked)}
                        />
                        <span className={styles.fastBuildToggleLabel}>Fast Build</span>
                    </label>
                )}

                {/* Mode B: Count Input */}
                {props.mode === 'count' && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <label style={{ fontSize: '14px', fontWeight: 600 }}>Count:</label>
                        <input
                            type="number"
                            value={count}
                            min={props.minCount ?? 1}
                            max={props.maxCount ?? 10}
                            onChange={(e) => {
                                const min = props.minCount ?? 1;
                                const max = props.maxCount ?? 10;
                                const parsed = parseInt(e.target.value, 10);
                                setCount(isNaN(parsed) ? min : Math.min(max, Math.max(min, parsed)));
                            }}
                            className={styles.resourceInputPanelDirectInput}
                            style={{ width: '60px' }}
                        />
                    </div>
                )}

                <button
                    type="button"
                    className={styles.resourceInputPanelSubmitBtn}
                    onClick={handleSubmit}
                    disabled={isSubmitting || hasInsufficientResources}
                >
                    {isSubmitting
                        ? submittingLabel
                        : hasInsufficientResources
                        ? 'Insufficient Resources'
                        : submitLabel}
                </button>
            </div>
        </div>
    );
};