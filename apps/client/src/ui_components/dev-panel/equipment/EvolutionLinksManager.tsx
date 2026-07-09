import React, { useState, useEffect } from 'react';
import { type EvolutionLink, type EquipmentData } from './types'
import styles from './EvolutionLinksManager.module.css';
interface EvolutionLinksManagerProps {
    evolutionLinks: EvolutionLink[];
    availableItems: EquipmentData[];
    onUpdateLinks: (links: EvolutionLink[]) => void;
}

export function EvolutionLinksManager({ evolutionLinks, availableItems, onUpdateLinks }: EvolutionLinksManagerProps) {
    // Correctly types custom inputs tracking as nested boolean maps to resolve standard index signature constraints
    const [customInputs, setCustomInputs] = useState<Record<number, Record<string, boolean>>>({});

    const handleAddLink = () => {
        onUpdateLinks([...evolutionLinks, { from: '', to: '' }]);
    };

    const handleUpdateField = (index: number, direction: 'from' | 'to', value: string) => {
        const nextLinks = [...evolutionLinks];
        nextLinks[index] = { ...nextLinks[index], [direction]: value };
        onUpdateLinks(nextLinks);
    };

    const handleToggleCustom = (index: number, direction: 'from' | 'to', enableCustom: boolean) => {
        setCustomInputs(prev => ({
            ...prev,
            [index]: {
                ...(prev[index] || {}),
                [`${direction}_custom`]: enableCustom
            }
        }));
        if (!enableCustom) {
            handleUpdateField(index, direction, '');
        }
    };
    return (
        <div className={styles.evolutionLinksManagerRoot}>
            <div className={styles.evolutionLinksManagerHeader}>
                <span className={styles.evolutionLinksManagerTitle}>
                    🔗 Evolution Links
                </span>
                <button
                    type="button"
                    onClick={handleAddLink}
                    className={styles.evolutionLinksManagerAddBtn}
                ><b>
                        + Add Link</b>
                </button>
            </div>

            <div className={styles.evolutionLinksManagerContainer}>
                {evolutionLinks.map((link, idx) => {
                    const isFromCustom = !!customInputs[idx]?.[`from_custom`];
                    const isToCustom = !!customInputs[idx]?.[`to_custom`];

                    return (
                        <div key={idx} className={styles.evolutionLinksManagerCard}>
                            <div className={styles.evolutionLinksManagerRowGroup}>

                                {/* FROM SELECTOR */}
                                <div className={styles.evolutionLinksManagerFormRow}>
                                    <span className={styles.evolutionLinksManagerLabel}>From:</span>
                                    {isFromCustom ? (
                                        <input
                                            type="text"
                                            placeholder="Custom item code..."
                                            value={link.from}
                                            onChange={(e) => handleUpdateField(idx, 'from', e.target.value)}
                                            className={styles.evolutionLinksManagerInput}
                                        />
                                    ) : (
                                        <select
                                            value={link.from}
                                            onChange={(e) => handleUpdateField(idx, 'from', e.target.value)}
                                            className={styles.evolutionLinksManagerSelect}
                                        >
                                            <option value="">-- Local Variant --</option>
                                            {availableItems.map((item) => (
                                                <option key={item.code} value={item.code}>
                                                    {item.code || 'unnamed'}
                                                </option>
                                            ))}
                                        </select>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => handleToggleCustom(idx, 'from', !isFromCustom)}
                                        className={styles.evolutionLinksManagerToggleBtn}
                                    >
                                        {isFromCustom ? 'Dropdown' : 'Custom'}
                                    </button>
                                </div>

                                {/* TO SELECTOR */}
                                <div className={styles.evolutionLinksManagerFormRow}>
                                    <span className={styles.evolutionLinksManagerLabel}>To:</span>
                                    {isToCustom ? (
                                        <input
                                            type="text"
                                            placeholder="Custom item code..."
                                            value={link.to}
                                            onChange={(e) => handleUpdateField(idx, 'to', e.target.value)}
                                            className={styles.evolutionLinksManagerInput}
                                        />
                                    ) : (
                                        <select
                                            value={link.to}
                                            onChange={(e) => handleUpdateField(idx, 'to', e.target.value)}
                                            className={styles.evolutionLinksManagerSelect}
                                        >
                                            <option value="">-- Local Variant --</option>
                                            {availableItems.map((item) => (
                                                <option key={item.code} value={item.code}>
                                                    {item.code || 'unnamed'}
                                                </option>
                                            ))}
                                        </select>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => handleToggleCustom(idx, 'to', !isToCustom)}
                                        className={styles.evolutionLinksManagerToggleBtn}
                                    >
                                        {isToCustom ? 'Dropdown' : 'Custom'}
                                    </button>
                                </div>

                                {/* REMOVE ACTION */}
                                <div className={styles.evolutionLinksManagerActionRow}>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            onUpdateLinks(evolutionLinks.filter((_, i) => i !== idx))
                                        }
                                        className={styles.evolutionLinksManagerRemoveBtn}
                                    >
                                        <b>Remove</b>
                                    </button>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};