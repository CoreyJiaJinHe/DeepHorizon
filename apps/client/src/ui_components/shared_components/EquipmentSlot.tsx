import type { FlattenedEquipmentSlot } from "@deephorizon/shared";

export interface EquipmentSlotProps {
    equipmentData: FlattenedEquipmentSlot | null;
    isClickable: boolean;
    isSlotUsable: boolean; // <--- Determines if this slot index is usable by the ship
    showPlaneAllocation: boolean;
    onSlotClick: any;
    modifyPlaneAllocationCallback?: () => void; 
}

export const EquipmentSlot: React.FC<EquipmentSlotProps> = ({
    equipmentData,
    isSlotUsable = true,
    isClickable = false,
    showPlaneAllocation = false,
    onSlotClick,
    modifyPlaneAllocationCallback
}) => {
    // 1. Locked / Unusable Slot State (Exceeds ship's usable slot capacity)
    if (!isSlotUsable) {
        return (
            <div style={{
                display: 'flex',
                alignItems: 'center',
                height: '24px',
                width: '100%',
                padding: '0 8px',
                boxSizing: 'border-box',
                borderRadius: '4px',
                backgroundColor: 'rgba(0, 0, 0, 0.15)',
                opacity: 0.4,
                cursor: 'not-allowed',
            }}>
                <span style={{ color: '#94a3b8', fontStyle: 'italic', fontSize: '0.8rem' }}>Locked</span>
            </div>
        );
    }

    // State 2: Open / Empty Unlocked Slot
    if (!equipmentData || !equipmentData.template) {
        return (
            <div 
                onClick={isClickable ? onSlotClick : undefined}
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    height: '24px',
                    width: '100%',
                    padding: '0 8px',
                    boxSizing: 'border-box',
                    gap: '8px',
                    borderRadius: '4px',
                    backgroundColor: 'rgba(255, 255, 255, 0.03)',
                    border: '1px dashed rgba(255, 255, 255, 0.15)',
                    cursor: isClickable ? 'pointer' : 'default',
                }}
            >
                {/* Reserved plane allocation space */}
                <span style={{ 
                    fontSize: '0.85rem', 
                    minWidth: '20px', 
                    textAlign: 'right',
                    visibility: 'hidden' 
                }} />

                <div className={'IconContainer'} style={{ width: '18px', height: '18px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <div style={{ width: '12px', height: '12px', backgroundColor: 'transparent', borderRadius: '2px' }} />
                </div>
                <span style={{ color: '#64748b', fontSize: '0.85rem' }}>Empty Slot</span>
            </div>
        );
    }
    const truncateThreshold = 30;

    // 3. Filled State Calculations
    const rawName = equipmentData.template.name ?? '';
    const truncatedName = rawName.length > truncateThreshold ? `${rawName.substring(0, truncateThreshold)}...` : rawName;
    const upgradeLevel = equipmentData.upgradeLevel;
    const showUpgrade = upgradeLevel != null && upgradeLevel !== 1;
    const isInteractivePlaneSlot = showPlaneAllocation && Boolean(modifyPlaneAllocationCallback);
    const isItemLocked = equipmentData.isLocked ?? false;

    return (
        <div 
            onClick={isClickable ? onSlotClick : undefined}
            style={{
                display: 'flex',
                alignItems: 'center',
                height: '24px',
                width: '100%',
                padding: '0 8px',
                boxSizing: 'border-box',
                gap: '8px',
                borderRadius: '4px',
                backgroundColor: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                cursor: isClickable ? 'pointer' : 'default',
            }}
        >
            {/* Plane Allocation Placeholder (Always renders to preserve column alignment) */}
            <span 
                onClick={(e) => {
                    console.log("Attempting aircraft allocation callback", isInteractivePlaneSlot)
                    if (isInteractivePlaneSlot) {
                        e.stopPropagation();
                        modifyPlaneAllocationCallback!();
                    }
                }}
                style={{ 
                    fontSize: '0.85rem', 
                    minWidth: '20px', 
                    textAlign: 'right',
                    color: isInteractivePlaneSlot ? 'var(--color-airplane-highlight, lightblue)' : '#cbd5e1', 
                    fontWeight: 500,
                    cursor: isInteractivePlaneSlot ? 'pointer' : 'inherit',
                    textDecoration: isInteractivePlaneSlot ? 'underline' : 'none',
                    visibility: showPlaneAllocation ? 'visible' : 'hidden'
                }}
            >
                {equipmentData.planesAllocated ?? 0}
            </span>

            {/* Img / Icon Slot */}
            <div className={'IconContainer'} style={{ width: '18px', height: '18px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                {equipmentData ? (
                    <img src={"test.png"} alt="Equipment" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                ) : (
                    <div style={{ width: '12px', height: '12px', backgroundColor: '#cbd5e1', borderRadius: '2px' }} />
                )}
            </div>

            {/* Equipment Name (Truncated to 20 chars) */}
            <span title={rawName} style={{ fontSize: '0.9rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {truncatedName}
            </span>

            {/* Upgrade Level Star */}
            {showUpgrade && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '2px', fontSize: '0.8rem', color: '#eab308', flexShrink: 0 }}>
                    {upgradeLevel > 1 && (
                                    <span style={{ marginLeft: '0.4rem', color: 'currentColor', fontWeight: 'bold' }}>
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/>
                    </svg></span>
                    )}
                </div>
            )}

            {/* Item Lock SVG */}
            {isItemLocked && (
                <div title="Item Locked" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8', flexShrink: 0, marginLeft: showUpgrade ? '4px' : 'auto' }}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z"/>
                    </svg>
                </div>
            )}
        </div>
    );
};