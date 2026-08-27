
import type {CraftResultItem} from './types'

interface FinishedEquipmentConstructModalProps {
    results: CraftResultItem[];
    onClose: () => void;
}

import React from 'react';
import styles from './EquipmentConstructFinishModal.module.css';

export const EquipmentConstructFinishModal: React.FC<FinishedEquipmentConstructModalProps> = ({
    results,
    onClose,
}) => {
    return (
        /* Backdrop Overlay */
        <div
            onClick={onClose}
            className={styles.equipmentConstructFinishModalBackdrop}
        >
            {/* Modal Dialog Content */}
            <div
                onClick={(e) => e.stopPropagation()}
                className={styles.equipmentConstructFinishModalDialog}
            >
                <h2 className={styles.equipmentConstructFinishModalTitle}>
                    Crafting Results ({results.length})
                </h2>

                {/* Scrollable Results List */}
                <div className={styles.equipmentConstructFinishModalResultsList}>
                    {results && results.length > 0 ? (
                        results.map((item, idx) => {
                            const isSuccess = item.outcome === 'SUCCESS';
                            const isFailure = item.outcome === 'FAILURE';

                            const cardOutcomeClass = isSuccess
                                ? styles.equipmentConstructFinishModalResultCardSuccess
                                : isFailure
                                ? styles.equipmentConstructFinishModalResultCardFailure
                                : styles.equipmentConstructFinishModalResultCardTotalFailure;

                            return (
                                <div
                                    key={idx}
                                    className={`${styles.equipmentConstructFinishModalResultCard} ${cardOutcomeClass}`}
                                >
                                    {isSuccess && (
                                        <div>
                                            <h4 className={styles.equipmentConstructFinishModalSuccessHeading}>
                                                {results.length > 1 ? `#${idx + 1}: ` : ''}
                                                {item.name ?? item.equipmentTemplateCode}
                                            </h4>
                                            {item.description && (
                                                <p className={styles.equipmentConstructFinishModalDescription}>
                                                    {item.description}
                                                </p>
                                            )}
                                            <div className={styles.equipmentConstructFinishModalMetaText}>
                                                <span>Rarity: {item.rarity ?? 'N/A'}</span>
                                                {item.type && (
                                                    <span className={styles.equipmentConstructFinishModalMetaTypeTag}>
                                                        Type: {item.type}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    )}

                                    {isFailure && (
                                        <div>
                                            <h4 className={styles.equipmentConstructFinishModalFailureHeading}>
                                                {results.length > 1 ? `Attempt #${idx + 1}: ` : ''}Craft Failed
                                            </h4>
                                            <p className={styles.equipmentConstructFinishModalRefundText}>
                                                Development material refunded.
                                            </p>
                                        </div>
                                    )}

                                    {!isSuccess && !isFailure && (
                                        <div>
                                            <h4 className={styles.equipmentConstructFinishModalTotalFailureHeading}>
                                                {results.length > 1 ? `Attempt #${idx + 1}: ` : ''}Total Failure
                                            </h4>
                                            <p className={styles.equipmentConstructFinishModalRefundText}>
                                                All resources lost.
                                            </p>
                                        </div>
                                    )}
                                </div>
                            );
                        })
                    ) : (
                        <div className={styles.equipmentConstructFinishModalDescription}>
                            No crafting results to display.
                        </div>
                    )}
                </div>

                {/* Footer Action Button */}
                <button
                    onClick={onClose}
                    className={styles.equipmentConstructFinishModalCloseButton}
                >
                    Close
                </button>
            </div>
        </div>
    );
};