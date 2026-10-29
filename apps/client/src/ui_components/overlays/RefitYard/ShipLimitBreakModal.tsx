
import { getLimitBreakRule, type PlayerRosterEntry } from '@deephorizon/shared'; // Adjust path as needed
import { useMemo, useState } from 'react';
import { useGameInventoryData } from '../../../context/InventoryDataContext';
import { ModalBackdrop } from '../../shared_components/ModalBackdrop';
import { StarRating } from '../../shared_components/StarRatingComponent';

interface ShipLimitBreakModalProps {
    shipData: PlayerRosterEntry,
    sacrificeShip: PlayerRosterEntry | null; // Passed from root selectedSacrificeShip
    isSubmitting: boolean;
    canLimitBreak: boolean,
    closeModal: () => void;
    onClearSacrifice: () => void;
    onOpenRoster: () => void; // Call this to trigger: setActiveDrawer('roster')
    onSave: () => void;
}
export const ShipLimitBreakModal: React.FC<ShipLimitBreakModalProps> = ({
    shipData,
    sacrificeShip,
    isSubmitting,
    canLimitBreak,
    closeModal,
    onClearSacrifice,
    onOpenRoster,
    onSave
}) => {
    const { resources, inventory } = useGameInventoryData();
    const [isHovered, setIsHovered] = useState<Boolean | null>(false);
    const limitBreakCosts = getLimitBreakRule(
        shipData.shipType,
        shipData.limitBreakCount + 1);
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
        if (!limitBreakCosts) return false;

        return Object.entries(limitBreakCosts.costs).every(([resource, amount]) => {
            const currentAmount = getAvailableAmount(resource);
            return currentAmount >= (amount ?? 0);
        });
    }, [limitBreakCosts, resources, inventory]);

    return (
        <ModalBackdrop
            onClose={closeModal}
            // Central source of truth: dismissal is blocked while submitting form.
            dismissible={!isSubmitting}
            // Standardizing backdrop appearance via base refit context style tokens.
            style={{ zIndex: 13 }} // Refit context z-index token override.
        >
            <div className={'styles.ShipLimitBreakModalContainer'}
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
                <h3 style={{ margin: 0, fontSize: '1.15rem' }}>Limit Break</h3>

                {!canLimitBreak ? (
                    <div style={{ color: '#94a3b8', fontSize: '0.9rem', textAlign: 'center', padding: '12px 0' }}>
                        This ship cannot undergo a limit break at this time.
                    </div>
                ) : (
                    <>
                        <div style={{ fontSize: '0.9rem', lineHeight: '1.4' }}>
                            Perform a Limit Break for <strong>{shipData.name}</strong>?

                            <div>
                                This will raise the maximum level cap for the unit by 10, and raise the maximum stats of the unit by 10%.
                                This effect is additive.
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
                            {Object.entries(limitBreakCosts.costs).map(([resource, amount], idx) => {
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

                {/* Fodder Ship Selection Slot */}
                <div
                    onMouseEnter={() => setIsHovered(true)}
                    onMouseLeave={() => setIsHovered(false)}
                    style={{ width: '100%', height: '100px', position: 'relative' }}
                >
                    {sacrificeShip ? (
                        <div
                            style={{
                                position: 'relative',
                                width: '100%',
                                height: '100%',
                            }}
                        >
                            <FodderShipCard
                                shipData={sacrificeShip}
                                isSelected={false}
                            />
                            {isHovered && (
                                <div
                                    style={{
                                        position: 'absolute',
                                        top: 0,
                                        left: 0,
                                        width: '100%',
                                        height: '100%',
                                        backgroundColor: 'rgba(15, 23, 42, 0.75)',
                                        borderRadius: '8px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        zIndex: 5,
                                        pointerEvents: 'none',
                                        transition: 'all 0.15s ease',
                                    }}
                                >
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            if (!isSubmitting) onClearSacrifice();
                                        }}
                                        style={{
                                            backgroundColor: '#ef4444',
                                            color: '#ffffff',
                                            border: 'none',
                                            borderRadius: '6px',
                                            padding: '6px 18px',
                                            fontSize: '0.8rem',
                                            fontWeight: '700',
                                            letterSpacing: '0.05em',
                                            textTransform: 'uppercase',
                                            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.4)',
                                            cursor: isSubmitting ? 'not-allowed' : 'pointer',
                                            pointerEvents: 'auto',
                                            opacity: isSubmitting ? 0.6 : 1,
                                        }}
                                    >
                                        REMOVE
                                    </button>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div
                            onClick={() => !isSubmitting && onOpenRoster()}
                            style={{
                                width: '100%',
                                height: '100%',
                                boxSizing: 'border-box',
                                border: '1px dashed rgba(255, 255, 255, 0.2)',
                                borderRadius: '8px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '8px',
                                backgroundColor: 'rgba(30, 41, 59, 0.3)',
                                color: '#94a3b8',
                                cursor: isSubmitting ? 'not-allowed' : 'pointer',
                                opacity: isSubmitting ? 0.6 : 1,
                            }}
                        >
                            <span style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>+</span>
                            <span style={{ fontSize: '0.85rem', fontWeight: '500' }}>
                                Select Fodder Ship
                            </span>
                        </div>
                    )}
                </div>

                {/* Actions (Confirm on left, Cancel on right) */}
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', marginTop: '8px' }}>
                    {canLimitBreak ? (
                        <button
                            onClick={onSave}
                            disabled={isSubmitting || !hasEnoughResources || !sacrificeShip}
                            style={{
                                padding: '6px 14px',
                                borderRadius: '4px',
                                border: 'none',
                                backgroundColor: (hasEnoughResources && sacrificeShip) ? '#3b82f6' : '#64748b',
                                color: '#ffffff',
                                fontWeight: 'bold',
                                cursor: (hasEnoughResources && sacrificeShip && !isSubmitting) ? 'pointer' : 'not-allowed',
                                opacity: isSubmitting || !hasEnoughResources || !sacrificeShip ? 0.6 : 1
                            }}
                        >
                            {isSubmitting
                                ? 'Performing Limit Break'
                                : !sacrificeShip
                                    ? 'Select Fodder Ship'
                                    : !hasEnoughResources
                                        ? 'Insufficient Resources'
                                        : 'Confirm Limit Break'}
                        </button>
                    ) : <div />}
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
                </div>
            </div>
        </ModalBackdrop>
    );
};


export interface FodderShipCardProps {
    shipData: PlayerRosterEntry
    onClick?: () => void;
    isSelected?: boolean;
}

export const FodderShipCard: React.FC<FodderShipCardProps> = ({
    shipData,
    onClick,
    isSelected = false,
}) => {
    const [imageError, setImageError] = useState(false);

    if (!shipData) return null;
    console.log("FodderShipCard", shipData)


    return (
        <div
            onClick={onClick}
            style={{
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'center',
                boxSizing: 'border-box',
                width: '100%',
                height: '90px',
                padding: '8px',
                gap: '10px',
                border: isSelected ? '2px solid #3b82f6' : '1px solid #cbd5e1',
                borderRadius: '8px',
                backgroundColor: isSelected ? 'rgba(59, 130, 246, 0.12)' : 'rgba(241, 245, 249, 0.6)',
                cursor: onClick ? 'pointer' : 'default',
                transition: 'all 0.15s ease',
                userSelect: 'none',
            }}
        >
            {/* ================= LEFT: Image Container ================= */}
            <div
                style={{
                    width: '72px',
                    height: '100%',
                    flexShrink: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: '6px',
                    overflow: 'hidden',
                    backgroundColor: 'rgba(203, 213, 225, 0.4)',
                }}
            >
                {shipData.imageUrl && !imageError ? (
                    <img
                        src={shipData.imageUrl}
                        alt={shipData.name}
                        onError={() => setImageError(true)}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                ) : (
                    <span style={{ fontSize: '0.7rem', color: '#64748b' }}>No Image</span>
                )}
            </div>

            {/* ================= RIGHT: Ship Details & Modernization Yield ================= */}
            <div
                style={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    height: '100%',
                    minWidth: 0,
                }}
            >
                {/* Header Row: Name & Level */}
                <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '6px' }}>
                    <span
                        style={{
                            fontWeight: '600',
                            fontSize: '0.8rem',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                            minWidth: 0,
                        }}
                        title={shipData.name}
                    >
                        {shipData.name}
                    </span>
                    <span
                        style={{
                            fontSize: '0.75rem',
                            fontWeight: '600',
                            color: '#64748b',
                            flexShrink: 0,
                            whiteSpace: 'nowrap',
                        }}
                    >
                        Lvl {shipData.level}
                    </span>
                </div>

                {/* Star Rating */}
                <div style={{ display: 'flex', alignItems: 'center' }}>
                    <StarRating rating={shipData.limitBreakCount} size={10} />
                </div>
            </div>
        </div>
    );
};
