import { VariantCard } from './VariantCard';
import {type Variant} from "../types"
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
    handleVariantChange: (vIdx: number, field: keyof Variant, value: any) => void; // Fixed
    handleRemoveVariant: (vIdx: number) => void;
    toggleVariantDisabledTier: (vIdx: number, tierIndex: number) => void;
    toggleVariantOverrideType: (vIdx: number, type: 'stats' | 'allowedEquipmentTypes' | 'equipment' | 'variantEvolutions' | 'customEvolutions') => void;
    // handleCustomEvolutionChange: (vIdx: number, evoIdx: number, field: keyof CustomEvolution, value: any) => void; // Fixed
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
    // handleCustomEvolutionChange
}: VariantManagerProps) {
    return (
        <div style={{ background: '#161622', padding: '20px', borderRadius: '6px', border: '1px solid #2d3748' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '15px', alignItems: 'center' }}>
                <h4 style={{ margin: 0, color: '#fc8181' }}>Sister Vessel Variants Layer Architecture</h4>
                <button
                    type="button"
                    onClick={() => setVariants((prev) => [...prev, { name: '', launchYear: shipData.launchYear }])}
                    style={{ background: '#3182ce', color: '#fff', border: 'none', padding: '6px 16px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}
                >
                    + Add Sister Variant
                </button>
            </div>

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
                        // TypeScript now perfectly matches 'val' to its specific 'field' type!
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