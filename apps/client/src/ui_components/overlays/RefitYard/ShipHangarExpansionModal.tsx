
import { getHangarExpansionRule, type PlayerRosterEntry } from '@deephorizon/shared'; // Adjust path as needed
import { useMemo } from 'react';
import { useGameInventoryData } from '../../../context/InventoryDataContext';
import { ModalBackdrop } from '../../shared_components/ModalBackdrop';

interface ShipHangarExpansionModalProps {
    shipData: PlayerRosterEntry,
    isSubmitting?: boolean,
    closeModal: any,
    onSave: () => void;
}
export const ShipHangarExpansionModal: React.FC<ShipHangarExpansionModalProps> = ({
    shipData,
    isSubmitting,
    closeModal,
    onSave
}) => {
    const { resources, inventory } = useGameInventoryData();

    const expansionRule = getHangarExpansionRule(
        shipData.shipType,
        shipData.maxAirplaneCount ?? 0);
    const getAvailableAmount = (key: string): number => {
        if (key in resources) {
            return resources[key as keyof typeof resources] ?? 0;
        }
        // Check inventory items array/record if not present in core resources
        if (Array.isArray(inventory)) {
            const item = inventory.find((i) => i.itemCode === key || i.id === key);
            return item?.quantity ?? 0;
        }
        return (inventory as Record<string, number>)?.[key] ?? 0;
    };

    const hasEnoughResources = useMemo(() => {
        if (!expansionRule) return false;

        return Object.entries(expansionRule.costs).every(([resource, amount]) => {
            const currentAmount = getAvailableAmount(resource);
            return currentAmount >= (amount ?? 0);
        });
    }, [expansionRule, resources, inventory]);

    return (
        <ModalBackdrop
            onClose={closeModal}
            // Central source of truth: dismissal is blocked while submitting form.
            dismissible={!isSubmitting}
            // Standardizing backdrop appearance via base refit context style tokens.
            style={{ zIndex: 1000 }} // Refit context z-index token override.
        >
            <div className={'styles.ShipHangarExpansionModalContainer'}
                style={{
                    width: '400px',
                    backgroundColor: 'var(--bg-overlay, #1e293b)',
                    border: '1px solid rgba(255, 255, 255, 0.15)',
                    borderRadius: '8px',
                    padding: '20px',
                    color: 'var(--color-text, #f8fafc)',
                    boxShadow: '0 10px 25px rgba(0, 0, 0, 0.5)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '16px',
                }}>
                <h3 style={{ margin: 0, fontSize: '1.15rem' }}>Hangar Expansion</h3>

                {!expansionRule ? (
                    <div style={{ color: '#94a3b8', fontSize: '0.9rem', textAlign: 'center', padding: '12px 0' }}>
                        This ship cannot undergo hangar expansion as it has no base aircraft capacity.
                    </div>
                ) : (
                    <>
                        <div style={{ fontSize: '0.9rem', lineHeight: '1.4' }}>
                            Expand hangar capacity for <strong>{shipData.name}</strong>?
                            <div style={{ marginTop: '8px', color: 'var(--color-airplane-highlight, lightblue)' }}>
                                Airplane Capacity: {shipData.maxAirplaneCount} ➔ {shipData.maxAirplaneCount + expansionRule.planesGranted} (+{expansionRule.planesGranted})
                            </div>
                        </div>

                        {/* Resource Costs List */}
                        <div style={{
                            backgroundColor: 'rgba(0, 0, 0, 0.25)',
                            padding: '12px',
                            borderRadius: '6px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '6px',
                        }}>
                            <span style={{ fontSize: '0.8rem', opacity: 0.7, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                Required Resources
                            </span>
                            {Object.entries(expansionRule.costs).map(([resource, amount], idx) => {
                                const currentAmount = getAvailableAmount(resource);
                                const isDeficient = currentAmount < (amount ?? 0);

                                return (
                                    <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                                        <span style={{ textTransform: 'capitalize', color: isDeficient ? '#ef4444' : 'inherit' }}>
                                            {resource.replace(/_/g, ' ')}
                                        </span>
                                        <span style={{ fontWeight: 'bold', color: isDeficient ? '#ef4444' : 'inherit' }}>
                                            {currentAmount} / {amount}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    </>
                )}

                {/* Actions */}
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
                    <button
                        onClick={closeModal}
                        style={{
                            padding: '6px 14px',
                            borderRadius: '4px',
                            border: '1px solid rgba(255, 255, 255, 0.2)',
                            background: 'transparent',
                            color: 'inherit',
                            cursor: 'pointer',
                        }}
                    >
                        Cancel
                    </button>
                    {expansionRule && (
                        <button
                            onClick={onSave}
                            disabled={isSubmitting || !hasEnoughResources}
                            style={{
                                padding: '6px 14px',
                                borderRadius: '4px',
                                border: 'none',
                                backgroundColor: hasEnoughResources ? '#3b82f6' : '#64748b',
                                color: '#ffffff',
                                fontWeight: 'bold',
                                cursor: hasEnoughResources && !isSubmitting ? 'pointer' : 'not-allowed',
                                opacity: isSubmitting || !hasEnoughResources ? 0.6 : 1
                            }}
                        >
                            {/* CHANGE THIS CONDITIONAL TEXT: */}
                            {isSubmitting
                                ? 'Expanding...'
                                : !hasEnoughResources
                                    ? 'Insufficient Resources'
                                    : 'Confirm Expansion'}
                        </button>
                    )}
                </div>
            </div>
        </ModalBackdrop>
    );
};
