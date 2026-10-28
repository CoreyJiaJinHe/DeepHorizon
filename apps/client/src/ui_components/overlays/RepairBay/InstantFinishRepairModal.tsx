
interface InstantFinishRepairModalProps {
    isOpen: boolean;
    hasInstantToken: boolean;
    isPending: boolean;
    onConfirm: () => void;
    onClose: () => void;
}

export const InstantFinishRepairModal: React.FC<InstantFinishRepairModalProps> = ({
    isOpen,
    hasInstantToken,
    isPending,
    onConfirm,
    onClose,
}) => {
    if (!isOpen) return null;

    return (
        <div style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: 'var(--modal-backdrop-bg)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100,
        }} onClick={onClose}>
            <div style={{
                backgroundColor: 'var(--modal-dialog-bg)',
                color: 'var(--modal-dialog-text)',
                border: '1px solid var(--modal-dialog-border)',
                borderRadius: '8px',
                padding: '24px',
                width: '400px',
                boxShadow: '0 4px 12px var(--modal-dialog-shadow)',
                boxSizing: 'border-box',
            }} onClick={(e) => e.stopPropagation()}>
                <h3 style={{ margin: '0 0 12px 0', fontSize: '1.1rem' }}>Instant Finish Repair</h3>
                <p style={{ color: 'var(--modal-text-muted)', margin: '0 0 16px 0', fontSize: '0.9rem' }}>
                    Do you want to immediately finish this repair at the cost of one instant repair material?</p>
                <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                    <button
                        disabled={!hasInstantToken || isPending}
                        style={{
                            backgroundColor: hasInstantToken ? 'var(--modal-btn-bg)' : 'var(--modal-text-subtle)',
                            color: 'var(--modal-btn-text)',
                            border: 'none',
                            borderRadius: '6px',
                            padding: '8px 16px',
                            fontWeight: 'bold',
                            cursor: hasInstantToken ? 'pointer' : 'not-allowed',
                        }}
                        onClick={onConfirm}
                    >{isPending ? 'Processing...' : 'Confirm'}</button>
                    <button style={{
                        backgroundColor: 'transparent',
                        color: 'var(--modal-dialog-text)',
                        border: '1px solid var(--modal-dialog-border)',
                        borderRadius: '6px',
                        padding: '8px 16px',
                        cursor: 'pointer',
                    }} onClick={onClose}>Cancel</button>
                </div>
            </div>
        </div>
    );
};
