import React, { useState } from 'react';
import styles from './FodderBlueprintTemplateBrowser.module.css';
import type { EvolutionFodderCostRequirement } from '@deephorizon/shared';

interface FodderBlueprintTemplateBrowserProps {
    isOpen: boolean;
    onClose: () => void;
    onSelect: (code: string) => void;
    schema: any;
    currentFodderCosts: EvolutionFodderCostRequirement[];
}

export function FodderBlueprintTemplateBrowser({
    isOpen,
    onClose,
    onSelect,
    schema,
    currentFodderCosts
}: FodderBlueprintTemplateBrowserProps) {
    const [searchQuery, setSearchQuery] = useState('');

    if (!isOpen) return null;

    return (
        <div className={styles.modalOverlay} onClick={onClose}>
            <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
                
                <div className={styles.modalHeader}>
                    <h4 className={styles.modalTitle}>🔍 Blueprint Lookup Matrix</h4>
                    <button type="button" onClick={onClose} className={styles.closeButton}>✕</button>
                </div>

                <input 
                    type="text" 
                    placeholder="Filter across names, identifiers, or categories..." 
                    value={searchQuery} 
                    onChange={(e) => setSearchQuery(e.target.value)} 
                    className={styles.modalSearchInput} 
                />

                <div className={styles.templateMatrixList}>
                    {(schema?.equipmentTemplates || [])
                        .filter((item: any) => {
                            const matchString = `${item?.code || ''} ${item?.name || ''} ${item?.type || ''}`.toLowerCase();
                            const alreadyChosen = currentFodderCosts.hasOwnProperty(item?.code);
                            return !alreadyChosen && matchString.includes(searchQuery.toLowerCase());
                        })
                        .map((item: any) => (
                            <div key={item.code} className={styles.matrixRow}>
                                <div className={styles.rowMeta}>
                                    <div className={styles.templateName}>{item?.name || 'Unnamed Template'}</div>
                                    <div className={styles.templateCodeMeta}>
                                        Code: <span className={styles.highlightCode}>{item.code}</span> | Type: {item?.type || 'N/A'}
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => onSelect(item.code)}
                                    className={styles.selectButton}
                                >
                                    Select
                                </button>
                            </div>
                        ))
                    }
                </div>
            </div>
        </div>
    );
}