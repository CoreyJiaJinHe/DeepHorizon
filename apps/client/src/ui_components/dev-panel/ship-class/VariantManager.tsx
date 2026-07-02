import React, { useState } from 'react';
import { VariantCard } from './VariantCard';
import { type Variant } from "../types";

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
        <div style={{ background: '#161622', padding: '20px', borderRadius: '6px', border: '1px solid #2d3748', position: 'relative' }}>
            
            {/* Header Toolbar */}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '15px', alignItems: 'center' }}>
                <h4 style={{ margin: 0, color: '#fc8181' }}>Sister Vessel Variants Layer Architecture</h4>
                <div style={{ display: 'flex', gap: '10px' }}>
                    <button
                        type="button"
                        onClick={() => setIsBulkMode(true)}
                        style={{ background: '#4a5568', color: '#fff', border: 'none', padding: '6px 16px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}
                    >
                        ⚡ Bulk Add
                    </button>
                    <button
                        type="button"
                        onClick={() => setVariants((prev) => [...prev, { name: '', launchYear: shipData.launchYear } as Variant])}
                        style={{ background: '#3182ce', color: '#fff', border: 'none', padding: '6px 16px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}
                    >
                        + Add Sister Variant
                    </button>
                </div>
            </div>
{/* Global Fixed Modal Backdrop */}
            {isBulkMode && (
                <div 
                    style={{
                        position: 'fixed',
                        top: 0, left: 0, right: 0, bottom: 0,
                        backgroundColor: 'rgba(0, 0, 0, 0.65)',
                        backdropFilter: 'blur(4px)',
                        zIndex: 9999,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '20px',
                        boxSizing: 'border-box' // Fixes layout scaling
                    }}
                    onClick={() => { setIsBulkMode(false); setBulkText(''); }} // Closes if clicking backdrop
                >
                    {/* The Fixed-Size Modal Card */}
                    <div 
                        style={{
                            background: '#161622',
                            border: '1px solid #4a5568',
                            borderRadius: '8px',
                            width: '100%',
                            maxWidth: '550px',
                            height: '450px',
                            display: 'flex',
                            flexDirection: 'column',
                            padding: '24px',
                            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.5)',
                            boxSizing: 'border-box' // Added here for safety
                        }}
                        onClick={(e) => e.stopPropagation()} // Prevents closing when clicking inside
                    >
                        <h5 style={{ margin: '0 0 10px 0', color: '#fff', fontSize: '18px' }}>Bulk Add Variants</h5>
                        <p style={{ color: '#a0aec0', fontSize: '13px', margin: '0 0 15px 0', lineHeight: '1.4' }}>
                            Enter one variant per line format: <strong>Name, Launch Year</strong> (e.g. <code>HMS Hood, 1941</code>). Omitted years default to <code>{shipData.launchYear}</code>.
                        </p>
                        
                        <textarea
                            value={bulkText}
                            onChange={(e) => setBulkText(e.target.value)}
                            placeholder={`Ex:\nAlpha, 1943\nBeta, 1945\nGamma`}
                            style={{
                                flex: 1,
                                width: '100%',
                                background: '#1a202c',
                                color: '#fff',
                                border: '1px solid #4a5568',
                                borderRadius: '4px',
                                padding: '12px',
                                fontFamily: 'monospace',
                                resize: 'none',
                                marginBottom: '20px',
                                outline: 'none',
                                boxSizing: 'border-box' // <-- THIS FIXES THE OVERFLOW
                            }}
                            autoFocus
                        />

                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
                            <button
                                type="button"
                                onClick={() => { setIsBulkMode(false); setBulkText(''); }}
                                style={{ background: 'transparent', color: '#a0aec0', border: '1px solid #4a5568', padding: '8px 20px', borderRadius: '4px', cursor: 'pointer', fontWeight: '500' }}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleBulkSubmit}
                                style={{ background: '#48bb78', color: '#fff', border: 'none', padding: '8px 20px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}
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