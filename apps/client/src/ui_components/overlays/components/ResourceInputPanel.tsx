import React, { useState, useEffect } from 'react';

import { type CoreResources } from "@deephorizon/shared"

import styles from './ResourceInputPanel.module.css';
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
    rare_earths: number;
}

interface ResourceInputPanelProps {
    isOpen: boolean;
    onClose: () => void;
    showRareEarths: boolean;
    allowFastBuild?: boolean; // New prop to control toggle visibility contextually
    title?: string;
    submitLabel?: string;
    submittingLabel?: string;
    // Simple flat min/max props with defaults matching your original component
    minResourceLimit?: number;       // default: 10
    maxResourceLimit?: number;       // default: 1000
    minRareEarthsLimit?: number;     // default: 0
    maxRareEarthsLimit?: number;     // default: 1000
    onSubmit: (resources: ResourceInputState, fastBuild: boolean) => Promise<void>;
}
export const ResourceInputPanel: React.FC<ResourceInputPanelProps> = ({
    isOpen,
    onClose,
    showRareEarths,
    allowFastBuild = false,
    title = "Initiate Construction Materials",
    submitLabel = "Begin Construction",
    submittingLabel = "Laying Down Hull...",
    minResourceLimit = 10,
    maxResourceLimit = 1000,
    minRareEarthsLimit = 0,
    maxRareEarthsLimit = 1000,
    onSubmit,
}) => {
    const [resources, setResources] = useState<ResourceInputState>({
        fuel: minResourceLimit,
        ammo: minResourceLimit,
        steel: minResourceLimit,
        bauxite: minResourceLimit,
        rare_earths: minRareEarthsLimit,
    });
    const [fastBuild, setFastBuild] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Get min/max based on whether it's rare earths or standard resources
    const getMin = (key: CoreResources) => (key === 'rare_earths' ? minRareEarthsLimit : minResourceLimit);
    const getMax = (key: CoreResources) => (key === 'rare_earths' ? maxRareEarthsLimit : maxResourceLimit);


    const handleAdjust = (key: CoreResources, amount: number) => {
        const minLimit = getMin(key);
        const maxLimit = getMax(key);
        setResources((prev) => ({
            ...prev,
            [key]: Math.min(maxLimit, Math.max(minLimit, prev[key] + amount)),
        }));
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

    const handleSubmit = async () => {
        setIsSubmitting(true);
        try {
            await onSubmit(resources, fastBuild);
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

            <div className={styles.resourceInputPanelFooterActions} style={{ justifyContent: allowFastBuild ? 'space-between' : 'center' }}>
                {allowFastBuild && (
                    <label className={styles.fastBuildToggleWrapper}>
                        <input
                            type="checkbox"
                            checked={fastBuild}
                            onChange={(e) => setFastBuild(e.target.checked)}
                        />
                        <span className={styles.fastBuildToggleLabel}>Fast Build</span>
                    </label>
                )}
                <button
                    type="button"
                    className={styles.resourceInputPanelSubmitBtn}
                    onClick={handleSubmit}
                    disabled={isSubmitting}
                >
                    {isSubmitting ? submittingLabel : submitLabel}
                </button>
            </div>

        </div>
    );
};
