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
    onSubmit: (resources: ResourceInputState, fastBuild: boolean) => Promise<void>;
}
export const ResourceInputPanel: React.FC<ResourceInputPanelProps> = ({
    isOpen,
    onClose,
    showRareEarths,
    allowFastBuild = false,
    onSubmit,
}) => {
    const [resources, setResources] = useState<ResourceInputState>({
        fuel: 10,
        ammo: 10,
        steel: 10,
        bauxite: 10,
        rare_earths: 0,
    });
    const [fastBuild, setFastBuild] = useState(false);

    const [isSubmitting, setIsSubmitting] = useState(false);

    const getMinLimit = (key: CoreResources) => (key === 'rare_earths' ? 0 : 10);

    const handleAdjust = (key: CoreResources, amount: number) => {
        const minLimit = getMinLimit(key);
        setResources((prev) => ({
            ...prev,
            [key]: Math.min(1000, Math.max(minLimit, prev[key] + amount)),
        }));
    };

    const handleDirectChange = (key: CoreResources, val: string) => {
        const minLimit = getMinLimit(key);
        const parsed = parseInt(val, 10);
        setResources((prev) => ({
            ...prev,
            [key]: isNaN(parsed) ? minLimit : Math.min(1000, Math.max(minLimit, parsed)),
        }));
    };

    const handleSetMax = (key: CoreResources) => {
        setResources((prev) => ({ ...prev, [key]: 1000 }));
    };

    const handleReset = (key: CoreResources) => {
        setResources((prev) => ({ ...prev, [key]: getMinLimit(key) }));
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
                    min={getMinLimit(key)}
                    max="1000"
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
            <div className={styles.panelHeader}>
                <h3>Initiate Construction Matrix</h3>
                <button className={styles.closeBtn} onClick={onClose}>&times;</button>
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

            <div className={styles.resourceInputPanelFooterActions}>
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
                {/* 3. Action Trigger button remains locked right at the bottom edge */}
                <button
                    type="button"
                    className={styles.constructSubmitBtn}
                    onClick={handleSubmit}
                    disabled={isSubmitting}
                >
                    {isSubmitting ? "Laying Down Hull..." : "Begin Construction"}
                </button>
            </div>

        </div>
    );
};
