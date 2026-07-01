
export interface JsonEvolutionCost {
    resourceType: string;
    amount: number;
}

interface JsonSlotAssignment {
    slotIndex: number;
    equipmentCode: string;
}

export interface CustomEvolution {
    tierIndex: number;
    toClassName?: string;
    toVariantName?: string;
    toSuffix?: string;
    toLaunchYear?: number;
    requiredShipLevel?: number;
    comment?: string; // Mapped from your structural JSON blueprint
    evolutionCosts?: JsonEvolutionCost[];
    statOverrides: Record<string, number>;
    defaultEquipmentSlots?: any[];
    allowedEquipmentTypes?: string[];
}

interface CustomEvolutionManagerProps {
    title?: string;
    buttonText?: string;
    customEvolutions: CustomEvolution[];
    schema: {
        resourceTypes: string[];
    };
    onChange: (updatedEvolutions: CustomEvolution[]) => void;
}

export function CustomEvolutionManager({
    title = "Cross Class Mutation Paths (Custom Evolution)",
    buttonText = "+ Append Fork Edge Step",
    customEvolutions,
    schema,
    onChange
}: CustomEvolutionManagerProps) {

    const handleUpdateField = (evoIdx: number, field: keyof CustomEvolution, value: any) => {
        const updated = [...customEvolutions];
        updated[evoIdx] = { ...updated[evoIdx], [field]: value };
        onChange(updated);
    };

    const handleAppendFork = () => {
        const newFork: CustomEvolution = {
            tierIndex: 2,
            statOverrides: {},
            evolutionCosts: [],
            requiredShipLevel: 1,
            comment: ""
        };
        onChange([...customEvolutions, newFork]);
    };

    const handleRemoveFork = (evoIdx: number) => {
        onChange(customEvolutions.filter((_, idx) => idx !== evoIdx));
    };

    return (
        <div style={{ marginTop: '12px', background: '#0f0f13', padding: '12px', borderRadius: '4px', borderLeft: '3px solid #b83280' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span style={{ fontSize: '12px', color: '#fbb6ce', fontWeight: 'bold' }}>{title}</span>
                <button
                    type="button"
                    onClick={handleAppendFork}
                    style={{ background: '#b83280', border: 'none', color: '#fff', padding: '2px 8px', fontSize: '11px', borderRadius: '2px', cursor: 'pointer', fontWeight: 'bold' }}
                >
                    {buttonText}
                </button>
            </div>

            {customEvolutions.map((evo, evoIdx) => {
                const selectedResources = (evo.evolutionCosts || []).map(c => c.resourceType);
                const availableResources = schema.resourceTypes.filter(res => !selectedResources.includes(res));

                return (
                    <div key={evoIdx} style={{ background: '#1a1a24', padding: '12px', borderRadius: '4px', border: '1px solid #4a5568', marginBottom: '10px' }}>

                        {/* Row 1: Target Coordinates */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr 2fr 1fr', gap: '8px', marginBottom: '10px' }}>
                            <label style={{ fontSize: '11px', color: '#cbd5e0' }}>To Tier:
                                <input type="number" value={evo.tierIndex} onChange={(e) => handleUpdateField(evoIdx, 'tierIndex', Number(e.target.value))} style={{ width: '100%', padding: '4px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568', marginTop: '2px' }} />
                            </label>
                            <label style={{ fontSize: '11px', color: '#cbd5e0' }}>Cross Class Layout:
                                <input type="text" placeholder="e.g. Furious_Carrier" value={evo.toClassName || ''} onChange={(e) => handleUpdateField(evoIdx, 'toClassName', e.target.value)} style={{ width: '100%', padding: '4px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568', marginTop: '2px' }} />
                            </label>
                            <label style={{ fontSize: '11px', color: '#cbd5e0' }}>Cross Sister Name:
                                <input type="text" placeholder="e.g. Courageous" value={evo.toVariantName || ''} onChange={(e) => handleUpdateField(evoIdx, 'toVariantName', e.target.value)} style={{ width: '100%', padding: '4px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568', marginTop: '2px' }} />
                            </label>
                            <label style={{ fontSize: '11px', color: '#cbd5e0' }}>Morph Suffix:
                                <input type="text" placeholder="Kai" value={evo.toSuffix || ''} onChange={(e) => handleUpdateField(evoIdx, 'toSuffix', e.target.value)} style={{ width: '100%', padding: '4px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568', marginTop: '2px' }} />
                            </label>
                        </div>

                        {/* Row 2: Level Requirements, Launch Year, & Delete Edge */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 3fr auto', gap: '8px', marginBottom: '10px', alignItems: 'end' }}>
                            <label style={{ fontSize: '11px', color: '#cbd5e0' }}>Required Level:
                                <input type="number" placeholder="50" value={evo.requiredShipLevel ?? ''} onChange={(e) => handleUpdateField(evoIdx, 'requiredShipLevel', e.target.value ? Number(e.target.value) : undefined)} style={{ width: '100%', padding: '4px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568', marginTop: '2px' }} />
                            </label>
                            <label style={{ fontSize: '11px', color: '#cbd5e0' }}>Launch Year Override:
                                <input type="number" placeholder="1925" value={evo.toLaunchYear ?? ''} onChange={(e) => handleUpdateField(evoIdx, 'toLaunchYear', e.target.value ? Number(e.target.value) : undefined)} style={{ width: '100%', padding: '4px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568', marginTop: '2px' }} />
                            </label>
                            <label style={{ fontSize: '11px', color: '#cbd5e0' }}>Developer Annotation / Comment:
                                <input type="text" placeholder="Historical transformation commentary..." value={evo.comment || ''} onChange={(e) => handleUpdateField(evoIdx, 'comment', e.target.value)} style={{ width: '100%', padding: '4px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568', marginTop: '2px' }} />
                            </label>
                            <button
                                type="button"
                                onClick={() => handleRemoveFork(evoIdx)}
                                style={{ padding: '5px 10px', background: '#e53e3e', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '11px', fontWeight: 'bold' }}
                            >
                                Delete Path
                            </button>
                        </div>

                        {/* Sub-Array Container: Currency Requirements */}
                        <div style={{ background: '#0f0f13', padding: '8px', borderRadius: '4px', border: '1px solid #2d3748' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                                <span style={{ fontSize: '11px', color: '#a0aec0', fontWeight: 'bold' }}>💰 Path Specific Requirements</span>
                                <button
                                    type="button"
                                    disabled={availableResources.length === 0}
                                    onClick={() => {
                                        const currentCosts = evo.evolutionCosts || [];
                                        handleUpdateField(evoIdx, 'evolutionCosts', [...currentCosts, { resourceType: availableResources[0] || '', amount: 0 }]);
                                    }}
                                    style={{ background: availableResources.length === 0 ? '#4a5568' : '#2c7a7b', border: 'none', color: '#fff', padding: '4px 12px', fontSize: '10px', borderRadius: '3px', cursor: availableResources.length === 0 ? 'not-allowed' : 'pointer' }}
                                >
                                    + Add Cost Requirement
                                </button>
                            </div>

                            {(evo.evolutionCosts || []).map((cost, cIdx) => (
                                <div key={`cost-${evoIdx}-${cost.resourceType || cIdx}`} style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '4px' }}>
                                    <select
                                        value={cost.resourceType}
                                        onChange={(e) => {
                                            const updatedCosts = [...(evo.evolutionCosts || [])];
                                            updatedCosts[cIdx].resourceType = e.target.value;
                                            handleUpdateField(evoIdx, 'evolutionCosts', updatedCosts);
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
                                            const updatedCosts = [...(evo.evolutionCosts || [])];
                                            updatedCosts[cIdx].amount = Number(e.target.value);
                                            handleUpdateField(evoIdx, 'evolutionCosts', updatedCosts);
                                        }}
                                        style={{ width: '80px', padding: '3px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568', fontSize: '11px' }}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const updatedCosts = (evo.evolutionCosts || []).filter((_, idx) => idx !== cIdx);
                                            handleUpdateField(evoIdx, 'evolutionCosts', updatedCosts);
                                        }}
                                        style={{ background: 'transparent', border: 'none', color: '#fc8181', cursor: 'pointer' }}
                                    >
                                        ✕
                                    </button>
                                </div>
                            ))}
                        </div>

                    </div>
                );
            })}
        </div>
    );
}