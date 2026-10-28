import type { PlayerRosterEntry } from "@deephorizon/shared";
import { HealthBar } from "../../shared_components/HealthBarComponent";
import { StarRating } from "../../shared_components/StarRatingComponent";

import SteelIcon from '@assets/icons/steel.png';
import FuelIcon from '@assets/icons/fuel.png';


interface RepairPreviewModalProps {
    isOpen: boolean;
    selectedShipForRepair: PlayerRosterEntry | null;
    selectedShipImageError: boolean;
    setSelectedShipImageError: (error: boolean) => void;
    repairCosts: Partial<Record<string, number>>;
    isInstantRepairToggled: boolean;
    setIsInstantRepairToggled: (toggled: boolean) => void;
    hasSufficientResources: boolean;
    isPending: boolean;
    onConfirm: () => void;
    onClose: () => void;
}

export const RepairPreviewModal: React.FC<RepairPreviewModalProps> = ({
    isOpen,
    selectedShipForRepair,
    selectedShipImageError,
    setSelectedShipImageError,
    repairCosts,
    isInstantRepairToggled,
    setIsInstantRepairToggled,
    hasSufficientResources,
    isPending,
    onConfirm,
    onClose,
}) => {
    if (!isOpen || !selectedShipForRepair) return null;

    return (
        <div style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: 'var(--modal-backdrop-bg)',
            display: 'flex',
            justifyContent: 'flex-end',
            zIndex: 110,
        }} onClick={onClose}>
            <div
                style={{
                    position: 'absolute',
                    top: 0,
                    right: 0,
                    bottom: 0,
                    width: '420px',
                    backgroundColor: 'var(--bg-overlay)',
                    color: 'var(--color-text)',
                    borderLeft: '1px solid var(--border-color)',
                    padding: '24px',
                    boxShadow: '-4px 0 16px rgba(0,0,0,0.3)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '20px',
                    boxSizing: 'border-box',
                    zIndex: 110,
                    animation: 'slideInRight 0.2s ease-out',
                    overflowY: 'auto',
                }}
                onClick={(e) => e.stopPropagation()}
            >
                <h3 style={{ margin: 0, color: 'var(--color-text)' }}>Confirm Repair Order</h3>

                {/* Selected Ship Compact Summary */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)', padding: '12px', borderRadius: '8px', marginBottom: '16px' }}>
                    {/* Name (Left) and Level (Right) above the image */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                        <span style={{ fontWeight: 'bold', fontSize: '1rem', color: 'var(--color-text)' }}>{selectedShipForRepair.name}</span>
                        <span style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>Lv. {selectedShipForRepair.level}</span>
                    </div>

                    {/* Thumbnail Image Container */}
                    <div
                        style={{
                            width: '100%',
                            height: '95px',
                            position: 'relative',
                            borderRadius: '6px',
                            overflow: 'hidden',
                            backgroundColor: 'var(--input-bg)',
                            border: '1px solid var(--border-color)',
                            boxSizing: 'border-box',
                            flexShrink: 0,
                            alignSelf: 'center',
                        }}
                    >
                        {selectedShipForRepair?.imageUrl && !selectedShipImageError ? (
                            <>
                                <img
                                    key={selectedShipForRepair.imageUrl}
                                    src={selectedShipForRepair.imageUrl}
                                    alt={selectedShipForRepair.name ?? 'Ship'}
                                    onError={() => setSelectedShipImageError(true)}
                                    style={{
                                        position: 'absolute',
                                        top: 0,
                                        left: 0,
                                        width: '100%',
                                        height: '100%',
                                        objectFit: 'cover',
                                        objectPosition: 'top center',
                                    }}
                                />
                                {/* Bottom Gradient Overlay */}
                                <div
                                    style={{
                                        position: 'absolute',
                                        bottom: 0,
                                        left: 0,
                                        right: 0,
                                        height: '35%',
                                        background: 'linear-gradient(to top, rgba(15, 23, 42, 0.85) 0%, transparent 100%)',
                                        pointerEvents: 'none',
                                    }}
                                />
                            </>
                        ) : (
                            /* Full-Bleed Fallback Placeholder */
                            <div
                                style={{
                                    position: 'absolute',
                                    top: 0,
                                    left: 0,
                                    width: '100%',
                                    height: '100%',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    backgroundColor: 'var(--input-bg)',
                                    backgroundImage: 'radial-gradient(var(--border-color) 1px, transparent 1px)',
                                    backgroundSize: '12px 12px',
                                    color: 'var(--color-text-muted)',
                                }}
                            >
                                <span style={{ fontSize: '0.65rem', fontWeight: '500', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                    No Art
                                </span>
                            </div>
                        )}
                    </div>

                    {/* Star Rating Centered Beneath the Image */}
                    <div style={{ display: 'flex', justifyContent: 'center', width: '100%' }}>
                        <StarRating rating={selectedShipForRepair.limitBreakCount} />
                    </div>

                    {/* HealthBar Spanning Full Width at Bottom */}
                    <div style={{ width: '100%', marginTop: '4px' }}>
                        <HealthBar currentHp={selectedShipForRepair.currentHp} maxHp={selectedShipForRepair.maxHp} />
                    </div>
                </div>

                {/* Repair Costs & Duration Breakdown */}
                <div style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)', padding: '16px', borderRadius: '8px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <h4 style={{ margin: '0 0 4px 0', fontSize: '0.95rem', color: 'var(--color-text-muted)' }}>Repair Requirements</h4>
                    
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', color: 'var(--color-text)' }}>
                        <span style={{ fontWeight: 'bold' }}>Duration:</span>
                        <span>{/* Insert duration value here */}</span>
                    </div>

                    <div style={{ marginTop: '4px', fontWeight: 'bold', fontSize: '0.9rem', color: 'var(--color-text)', textAlign: 'left', width: '100%' }}>Resource Costs:</div>
                    {Object.entries(repairCosts).map(([resKey, amount]) => {
                        const iconSrc = resKey === 'steel' 
                            ? SteelIcon 
                            : resKey === 'fuel' 
                            ? FuelIcon 
                            // : resKey === 'rare_earths' 
                            // ? rareEarthsIcon 
                            : null;

                        return (
                            <div key={resKey} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.9rem', color: 'var(--color-text)' }}>
                                <span style={{ display: 'flex', alignItems: 'center', gap: '6px', textTransform: 'capitalize' }}>
                                    {iconSrc && (
                                        <span style={{ display: 'inline-flex', alignItems: 'center', width: '16px', height: '16px' }}>
                                            <img src={iconSrc} alt={resKey} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                                        </span>
                                    )}
                                    {resKey.replace('_', ' ')}:
                                </span>
                                <span>{(amount as number).toLocaleString()}</span>
                            </div>
                        );
                    })}
                </div>

                {/* Instant Repair Toggle Switch */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)', padding: '12px 16px', borderRadius: '8px' }}>
                    <span style={{ color: 'var(--color-text)' }}>Instant Repair </span>
                    <input
                        type="checkbox"
                        checked={isInstantRepairToggled}
                        onChange={(e) => setIsInstantRepairToggled(e.target.checked)}
                        style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                    />
                </div>

                {/* Action Buttons */}
                <div style={{ display: 'flex', gap: '12px', marginTop: 'auto' }}>
                    <button
                        disabled={!hasSufficientResources || isPending}
                        style={{ 
                            flex: 1, 
                            padding: '12px', 
                            backgroundColor: hasSufficientResources ? 'var(--accent-color)' : 'var(--color-text-muted)', 
                            color: 'var(--btn-primary-text)', 
                            border: 'none', 
                            borderRadius: '6px', 
                            fontWeight: 'bold', 
                            cursor: hasSufficientResources ? 'pointer' : 'not-allowed' 
                        }}
                        onClick={onConfirm}
                    >
                        {isPending ? 'Processing...' : 'Initiate Repair'}
                    </button>
                    <button
                        style={{ padding: '12px 16px', backgroundColor: 'transparent', color: 'var(--color-text)', border: '1px solid var(--border-color)', borderRadius: '6px', cursor: 'pointer' }}
                        onClick={onClose}
                    >
                        Cancel
                    </button>
                </div>
            </div>
        </div>
    );
};