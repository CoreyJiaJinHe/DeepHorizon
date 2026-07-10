import React, { useState } from 'react';
import { VariantCard } from './VariantCard';
import { type Variant } from "../types";
import styles from './VariantManager.module.css';
interface VariantManagerProps {
    variants: Variant[];
    shipData: any;
    schema: {
        resourceTypes: string[];
        equipmentTypes: string[];
        equipmentTemplates: { code: string; type: string }[];
        speeds: string[];
        ranges: string[];
    };
    setVariants: (updater: (prevVariants: Variant[]) => Variant[]) => void;
    handleVariantChange: (vIdx: number, field: keyof Variant, value: any) => void;
    handleRemoveVariant: (vIdx: number) => void;
    toggleVariantDisabledTier: (vIdx: number, tierIndex: number) => void;
    toggleVariantOverrideType: (vIdx: number, type: 'stats' | 'allowedEquipmentTypes' | 'equipment' | 'variantEvolutions' | 'customEvolutions') => void;
}

export function VariantManager({
    variants,
    shipData,
    schema,
    setVariants,
    handleVariantChange,
    handleRemoveVariant,
    toggleVariantDisabledTier,
    toggleVariantOverrideType,
}: VariantManagerProps) {
    // Local UI state for the bulk manager popup/panel
    const [isBulkMode, setIsBulkMode] = useState(false);
    const [bulkText, setBulkText] = useState('');

    const handleBulkSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        // Split by lines and parse "Name, Year" or just "Name"
        const lines = bulkText.split('\n');
        const newVariants: Variant[] = [];

        lines.forEach(line => {
            const trimmed = line.trim();
            if (!trimmed) return; // Skip empty lines

            // Split by the last comma to separate name and launch year safely
            const lastCommaIndex = trimmed.lastIndexOf(',');
            let name = trimmed;
            let launchYear = shipData.launchYear; // Default fallback

            if (lastCommaIndex !== -1) {
                const possibleName = trimmed.substring(0, lastCommaIndex).trim();
                const possibleYear = parseInt(trimmed.substring(lastCommaIndex + 1).trim(), 10);

                if (possibleName) {
                    name = possibleName;
                }
                if (!isNaN(possibleYear)) {
                    launchYear = possibleYear;
                }
            }

            // Push a skeleton variant matching your standard payload
            newVariants.push({
                name,
                launchYear,
                // Add other default Variant properties if your type requires them
            } as Variant);
        });

        if (newVariants.length > 0) {
            setVariants((prev) => [...prev, ...newVariants]);
        }

        // Reset and close
        setBulkText('');
        setIsBulkMode(false);
    };

    return (
        <div className={styles.variantManagerRoot}>

            {/* Header Toolbar */}
            <div className={styles.variantManagerHeaderToolbar}>
                <h4 className={styles.variantManagerTitle}>Sister Vessel Variants Layer Architecture</h4>
                <div className={styles.variantManagerActionGroup}>
                    <button
                        type="button"
                        onClick={() => setIsBulkMode(true)}
                        className={styles.variantManagerBulkAddBtn}
                    >
                        ⚡ Bulk Add
                    </button>
                    <button
                        type="button"
                        onClick={() => setVariants((prev) => [...prev, { name: '', launchYear: shipData.launchYear } as Variant])}
                        className={styles.variantManagerAddBtn}
                    >
                        + Add Sister Variant
                    </button>
                </div>
            </div>
            {/* Global Fixed Modal Backdrop */}
            {isBulkMode && (
                <div
                    className={styles.variantManagerModalBackdrop}
                    onClick={() => { setIsBulkMode(false); setBulkText(''); }} // Closes if clicking backdrop
                >
                    {/* The Fixed-Size Modal Card */}
                    <div
                        className={styles.variantManagerModalCard}
                        onClick={(e) => e.stopPropagation()} // Prevents closing when clicking inside
                    >
                        <h5 className={styles.variantManagerModalTitle}>Bulk Add Variants</h5>
                        <p className={styles.variantManagerModalDescription}>
                            Enter one variant per line format: <strong>Name, Launch Year</strong> (e.g. <code>HMS Hood, 1941</code>). Omitted years default to <code>{shipData.launchYear}</code>.
                        </p>

                        <textarea
                            value={bulkText}
                            onChange={(e) => setBulkText(e.target.value)}
                            placeholder={`Ex:\nAlpha, 1943\nBeta, 1945\nGamma`}
                            className={styles.variantManagerModalTextarea}
                            autoFocus
                        />

                        <div className={styles.variantManagerModalButtonGroup}>
                            <button
                                type="button"
                                onClick={() => { setIsBulkMode(false); setBulkText(''); }}
                                className={styles.variantManagerModalCancelBtn}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleBulkSubmit}
                                className={styles.variantManagerModalImportBtn}
                            >
                                Import Variants
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Existing Cards Loop */}
            {variants.map((v, vIdx) => (
                <VariantCard
                    key={`sister-variant-${vIdx}`}
                    variant={v}
                    vIdx={vIdx}
                    shipData={shipData}
                    schema={schema}
                    onUpdateVariant={(updatedFields: Partial<Variant>) => {
                        (Object.keys(updatedFields) as Array<keyof Variant>).forEach((field) => {
                            const val = updatedFields[field];
                            handleVariantChange(vIdx, field, val);
                        });
                    }}
                    onRemoveVariant={() => handleRemoveVariant(vIdx)}
                    onToggleDisabledTier={(tierIndex) => toggleVariantDisabledTier(vIdx, tierIndex)}
                    onToggleOverrideType={(type) => toggleVariantOverrideType(vIdx, type)}
                />
            ))}
        </div>
    );
}