import { type CustomEvolutionDefinition, type JsonEvolutionCost } from "@deephorizon/shared"
import styles from './CustomEvolutionManager.module.css';

interface CustomEvolutionManagerProps {
    title?: string;
    buttonText?: string;
    customEvolutions: CustomEvolutionDefinition[];
    schema: {
        resourceTypes: string[];
    };
    onChange: (updatedEvolutions: CustomEvolutionDefinition[]) => void;
}

export function CustomEvolutionManager({
    title = "Cross Class Mutation Paths (Custom Evolution)",
    buttonText = "+ Append Fork Edge Step",
    customEvolutions,
    schema,
    onChange
}: CustomEvolutionManagerProps) {

    const handleUpdateField = (evoIdx: number, field: keyof CustomEvolutionDefinition, value: any) => {
        const updated = [...customEvolutions];
        updated[evoIdx] = { ...updated[evoIdx], [field]: value };
        onChange(updated);
    };

    const handleAppendFork = () => {
        const newFork: CustomEvolutionDefinition = {
            tierIndex: 2,
            statOverrides: {},
            evolutionCosts: {} as JsonEvolutionCost,
            requiredShipLevel: 1,
            comment: ""
        };
        onChange([...customEvolutions, newFork]);
    };

    const handleRemoveFork = (evoIdx: number) => {
        onChange(customEvolutions.filter((_, idx) => idx !== evoIdx));
    };

    return (
        <div className={styles.customEvolutionManagerRoot}>
            <div className={styles.customEvolutionManagerHeader}>
                <span className={styles.customEvolutionManagerTitle}>{title}</span>
                <button
                    type="button"
                    onClick={handleAppendFork}
                    className={styles.customEvolutionManagerAppendButton}
                >
                    {buttonText}
                </button>
            </div>

            {customEvolutions.map((evo, evoIdx) => {
                const costsObj = (evo.evolutionCosts || {}) as Record<string, number>;
                const selectedResources = Object.keys(costsObj);
                const availableResources = schema.resourceTypes.filter(res => !selectedResources.includes(res));
                const isCostDisabled = availableResources.length === 0;

                return (
                    <div key={evoIdx} className={styles.customEvolutionManagerCard}>

                        {/* Row 1: Target Coordinates */}
                        <div className={styles.customEvolutionManagerCoordinateGrid}>
                            <label className={styles.customEvolutionManagerLabel}>To Tier:
                                <input type="number" value={evo.tierIndex} onChange={(e) => handleUpdateField(evoIdx, 'tierIndex', Number(e.target.value))} className={styles.customEvolutionManagerInput} />
                            </label>
                            <label className={styles.customEvolutionManagerLabel}>Cross Class Layout:
                                <input type="text" placeholder="e.g. Furious_Carrier" value={evo.toClassName || ''} onChange={(e) => handleUpdateField(evoIdx, 'toClassName', e.target.value)} className={styles.customEvolutionManagerInput} />
                            </label>
                            <label className={styles.customEvolutionManagerLabel}>Cross Sister Name:
                                <input type="text" placeholder="e.g. Courageous" value={evo.toVariantName || ''} onChange={(e) => handleUpdateField(evoIdx, 'toVariantName', e.target.value)} className={styles.customEvolutionManagerInput} />
                            </label>
                            <label className={styles.customEvolutionManagerLabel}>Morph Suffix:
                                <input type="text" placeholder="Kai" value={evo.toSuffix || ''} onChange={(e) => handleUpdateField(evoIdx, 'toSuffix', e.target.value)} className={styles.customEvolutionManagerInput} />
                            </label>
                        </div>

                        {/* Row 2: Level Requirements, Launch Year, & Delete Edge */}
                        <div className={styles.customEvolutionManagerRequirementGrid}>
                            <label className={styles.customEvolutionManagerLabel}>Required Level:
                                <input type="number" placeholder="50" value={evo.requiredShipLevel ?? ''} onChange={(e) => handleUpdateField(evoIdx, 'requiredShipLevel', e.target.value ? Number(e.target.value) : undefined)} className={styles.customEvolutionManagerInput} />
                            </label>
                            <label className={styles.customEvolutionManagerLabel}>Launch Year Override:
                                <input type="number" placeholder="1925" value={evo.toLaunchYear ?? ''} onChange={(e) => handleUpdateField(evoIdx, 'toLaunchYear', e.target.value ? Number(e.target.value) : undefined)} className={styles.customEvolutionManagerInput} />
                            </label>
                            <label className={styles.customEvolutionManagerLabel}>Developer Annotation / Comment:
                                <input type="text" placeholder="Historical transformation commentary..." value={evo.comment || ''} onChange={(e) => handleUpdateField(evoIdx, 'comment', e.target.value)} className={styles.customEvolutionManagerInput} />
                            </label>
                            <button
                                type="button"
                                onClick={() => handleRemoveFork(evoIdx)}
                                className={styles.customEvolutionManagerDeleteButton}
                            >
                                Delete Path
                            </button>
                        </div>

                        {/* Sub-Array Container: Currency Requirements */}
                        <div className={styles.customEvolutionManagerCostContainer}>
                            <div className={styles.customEvolutionManagerCostHeader}>
                                <span className={styles.customEvolutionManagerCostTitle}>💰 Path Specific Requirements</span>
                                <button
                                    type="button"
                                    disabled={isCostDisabled}
                                    onClick={() => {
                                        const nextResource = availableResources[0];
                                        if (!nextResource) return;
                                        const updatedCosts: JsonEvolutionCost = { ...costsObj, [nextResource]: 0 } as unknown as JsonEvolutionCost;
                                        handleUpdateField(evoIdx, 'evolutionCosts', updatedCosts);
                                    }}
                                    className={`${styles.customEvolutionManagerAddCostButton} ${isCostDisabled ? styles.customEvolutionManagerAddCostButtonDisabled : styles.customEvolutionManagerAddCostButtonAvailable}`}
                                >
                                    + Add Cost Requirement
                                </button>
                            </div>

                            {Object.entries(costsObj).map(([resourceType, amount]) => (
                                <div key={`cost-${evoIdx}-${resourceType}`} className={styles.customEvolutionManagerCostRow}>
                                    <select
                                        value={resourceType}
                                        onChange={(e) => {
                                            const newResourceType = e.target.value;
                                            const updatedCosts = { ...costsObj };
                                            const currentAmount = updatedCosts[resourceType] ?? 0;
                                            delete updatedCosts[resourceType];
                                            updatedCosts[newResourceType] = currentAmount;
                                            handleUpdateField(evoIdx, 'evolutionCosts', updatedCosts as unknown as JsonEvolutionCost);
                                        }}
                                        className={styles.customEvolutionManagerSelect}
                                    >
                                        {schema.resourceTypes.filter(r => r === resourceType || !selectedResources.includes(r)).map(res => (
                                            <option key={res} value={res}>{res}</option>
                                        ))}
                                    </select>
                                    <input
                                        type="number"
                                        value={amount}
                                        onChange={(e) => {
                                            const updatedCosts: JsonEvolutionCost = {
                                                ...costsObj,
                                                [resourceType]: Number(e.target.value)
                                            } as unknown as JsonEvolutionCost;
                                            handleUpdateField(evoIdx, 'evolutionCosts', updatedCosts);
                                        }}
                                        className={styles.customEvolutionManagerAmountInput}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const updatedCosts = { ...costsObj };
                                            delete updatedCosts[resourceType];
                                            handleUpdateField(evoIdx, 'evolutionCosts', updatedCosts as unknown as JsonEvolutionCost);
                                        }}
                                        className={styles.customEvolutionManagerRemoveCostButton}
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