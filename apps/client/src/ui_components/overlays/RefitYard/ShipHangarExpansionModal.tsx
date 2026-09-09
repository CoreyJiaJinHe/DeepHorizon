
import { getHangarExpansionRule, type PlayerRosterEntry } from '@deephorizon/shared'; // Adjust path as needed

interface ShipHangarExpansionModalProps {
    shipData: PlayerRosterEntry,
    isSubmitting?: boolean,
    onClose: any,
    onSave: () => void;
}
export const ShipHangarExpansionModal: React.FC<ShipHangarExpansionModalProps> = ({
    shipData,
    isSubmitting,
    onClose,
    onSave
}) => {
    const expansionRule = getHangarExpansionRule(
        shipData.shipType,
        shipData.maxAirplaneCount ?? 0);

    return (
        <div style={{
            position: 'fixed',
            inset: 0,
            zIndex: 2000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'rgba(0, 0, 0, 0.6)',
            backdropFilter: 'blur(4px)',
        }}>
            <div style={{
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
                            {Object.entries(expansionRule.costs).map(([resource, amount], idx) => (
                                <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                                    <span style={{ textTransform: 'capitalize' }}>{resource.replace(/_/g, ' ')}</span>
                                    <span style={{ fontWeight: 'bold' }}>x{amount}</span>
                                </div>
                            ))}
                        </div>
                    </>
                )}

                {/* Actions */}
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
                    <button
                        onClick={onClose}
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
                            disabled={isSubmitting}
                            style={{
                                padding: '6px 14px',
                                borderRadius: '4px',
                                border: 'none',
                                backgroundColor: '#3b82f6',
                                color: '#ffffff',
                                fontWeight: 'bold',
                                cursor: 'pointer',
                                opacity: isSubmitting ? 0.6 : 1 
                            }}
                        >
                            {isSubmitting ? 'Expanding...' : 'Confirm Expansion'}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};
