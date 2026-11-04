import  { type PlayerRosterEntry, isAircraftEquipment } from "@deephorizon/shared";
import { useEffect, useState } from "react";
import { ModalBackdrop } from "../../shared_components/ModalBackdrop";

interface ShipPlaneAllocationModalProps {
    shipData: PlayerRosterEntry,
    isSubmitting?: boolean,
    closeModal: any,
    onSave: (updatedAllocations: Record<number, number>) => void;
}

export const ShipPlaneAllocationModal: React.FC<ShipPlaneAllocationModalProps> = ({
    shipData,
    isSubmitting,
    closeModal,
    onSave,
}) => {
    // Single source of truth for total available aircraft capacity
    const totalCapacity = shipData.maxAircraftCount ?? 0;
    // Bound the unlocked slot count to a maximum of 6 slots
    const unlockedCount = Math.min(shipData.slotCount ?? 0, 6);

    // Local state tracking slotIndex -> planesAllocated mapping
    const [allocations, setAllocations] = useState<Record<number, number>>(() => {
        const initialMap: Record<number, number> = {};
        for (let i = 0; i < unlockedCount; i++) {
            // Coalesce undefined to null so types match FlattenedEquipmentSlot | null
            const slot = shipData.equipment?.find((s) => s.slotIndex === i) ?? null;
            initialMap[i] = slot?.planesAllocated ?? 0;
        }
        return initialMap;
    });

    // Toggle state indicating whether auto-balance mode is active
    const [isAutoBalanced, setIsAutoBalanced] = useState<boolean>(false);
    // Cached snapshot of manual allocations prior to enabling auto-balance
    const [manualSnapshot, setManualSnapshot] = useState<Record<number, number>>(allocations);

    // Compute total allocated planes across all slots and calculate remaining headroom
    const currentTotalAllocated = Object.values(allocations).reduce((sum, val) => sum + val, 0);
    const unassignedCapacity = totalCapacity - currentTotalAllocated;

    // Dynamically enforce total capacity limit when shifting sliders
    const handleAllocationChange = (changedSlotIndex: number, rawValue: number) => {
        // Disengage auto-balance toggle if the user makes a manual tweak
        if (isAutoBalanced) {
            setIsAutoBalanced(false);
        }

        const targetVal = Math.max(0, Math.floor(rawValue));
        const currentVal = allocations[changedSlotIndex] ?? 0;

        if (targetVal === currentVal) return;

        const updated = { ...allocations };

        if (targetVal > currentVal) {
            // Increasing slot allocation
            let needed = targetVal - currentVal;

            // 1. Consume unassigned capacity first
            const takeFromUnassigned = Math.min(needed, unassignedCapacity);
            needed -= takeFromUnassigned;

            // 2. If unassigned capacity is insufficient, draw from other slots starting from the bottom
            if (needed > 0) {
                for (let i = unlockedCount - 1; i >= 0; i--) {
                    if (i === changedSlotIndex) continue;
                    const availableInOther = updated[i] ?? 0;
                    const canTake = Math.min(needed, availableInOther);

                    updated[i] -= canTake;
                    needed -= canTake;

                    if (needed === 0) break;
                }
            }

            // Cap the target slot to whatever capacity was successfully freed up
            updated[changedSlotIndex] = targetVal - needed;
        } else {
            // Decreasing allocation safely reclaims unassigned capacity
            updated[changedSlotIndex] = targetVal;
        }

        setAllocations(updated);
    };

    // Calculate equal plane distribution across equipment slots
    const computeBalancedAllocations = (): Record<number, number> => {
        const aircraftSlots: number[] = [];

        // Identify slots currently holding aircraft equipment
        for (let i = 0; i < unlockedCount; i++) {
            const slot = shipData.equipment?.find((s) => s.slotIndex === i) ?? null;
            if (isAircraftEquipment(slot)) {
                aircraftSlots.push(i);
            }
        }

        const newAllocations: Record<number, number> = {};
        // Fall back to all unlocked slots if no actual aircraft are equipped
        const targetSlots = aircraftSlots.length > 0 
            ? aircraftSlots 
            : Array.from({ length: unlockedCount }, (_, i) => i);

        const perSlot = Math.floor(totalCapacity / targetSlots.length);
        let remainder = totalCapacity % targetSlots.length;

        for (let i = 0; i < unlockedCount; i++) {
            if (targetSlots.includes(i)) {
                newAllocations[i] = perSlot + (remainder > 0 ? 1 : 0);
                if (remainder > 0) remainder--;
            } else {
                newAllocations[i] = 0;
            }
        }

        return newAllocations;
    };

    // Toggle auto-balance on and off while preserving manual setup
    const handleToggleAutoBalance = () => {
        if (isAutoBalanced) {
            // Turning OFF: Restore custom allocations snapshot
            setAllocations(manualSnapshot);
            setIsAutoBalanced(false);
        } else {
            // Turning ON: Snapshot manual allocations, then calculate balanced distribution
            setManualSnapshot(allocations);
            setAllocations(computeBalancedAllocations());
            setIsAutoBalanced(true);
        }
    };

    return (
        <ModalBackdrop
            onClose={closeModal}
            // Central source of truth: dismissal is blocked while submitting form.
            dismissible={!isSubmitting}
            // Standardizing backdrop appearance via base refit context style tokens.
            style={{ zIndex: 1000 }} // Refit context z-index token override.
        >
            <div style={{
                width: '480px',
                backgroundColor: 'var(--bg-overlay, #1e293b)',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                borderRadius: '8px',
                padding: '24px',
                color: 'var(--color-text, #f8fafc)',
                boxShadow: '0 10px 25px rgba(0, 0, 0, 0.5)',
                display: 'flex',
                flexDirection: 'column',
                gap: '16px',
            }}>
                {/* Modal Header & Auto-Balance Toggle Button */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3 style={{ margin: 0, fontSize: '1.2rem' }}>Aircraft Allocation</h3>
                    
                    <button
                        type="button"
                        onClick={handleToggleAutoBalance}
                        style={{
                            padding: '6px 12px',
                            fontSize: '0.8rem',
                            fontWeight: 600,
                            borderRadius: '20px',
                            border: isAutoBalanced 
                                ? '1px solid #38bdf8' 
                                : '1px solid rgba(255, 255, 255, 0.2)',
                            backgroundColor: isAutoBalanced 
                                ? '#0284c7' 
                                : 'rgba(255, 255, 255, 0.06)',
                            color: isAutoBalanced ? '#ffffff' : '#94a3b8',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            transition: 'all 0.15s ease-in-out',
                        }}
                    >
                        <span style={{
                            width: '8px',
                            height: '8px',
                            borderRadius: '50%',
                            backgroundColor: isAutoBalanced ? '#4ade80' : '#64748b',
                            display: 'inline-block',
                        }} />
                        {isAutoBalanced ? 'Auto-Balanced ON' : 'Auto-Balance Aircraft'}
                    </button>
                </div>

                {/* Capacity & Unassigned Readout Header */}
                <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: '8px 12px',
                    borderRadius: '6px',
                    backgroundColor: 'rgba(0, 0, 0, 0.25)',
                    fontSize: '0.9rem',
                }}>
                    <span>Total Hangar Capacity: <strong>{totalCapacity}</strong></span>
                    <span style={{ color: unassignedCapacity === 0 ? '#4ade80' : 'inherit' }}>
                        Unassigned: <strong>{unassignedCapacity}</strong>
                    </span>
                </div>

                {/* Unlocked Equipment Slots Allocation List */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '320px', overflowY: 'auto' }}>
                    {Array.from({ length: unlockedCount }).map((_, index) => {
                        const slot = shipData.equipment?.find((s) => s.slotIndex === index) ?? null;
                        const isPlane = isAircraftEquipment(slot);
                        const assignedValue = allocations[index] ?? 0;

                        return (
                            <div
                                key={index}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '12px',
                                    padding: '8px 12px',
                                    borderRadius: '6px',
                                    backgroundColor: 'rgba(255, 255, 255, 0.04)',
                                    border: isPlane
                                        ? '1px solid rgba(56, 189, 248, 0.3)'
                                        : '1px solid rgba(255, 255, 255, 0.08)',
                                }}
                            >
                                {/* Slot Identifier and Equipped Template Name */}
                                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                    <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>Slot {index + 1}</span>
                                    <span style={{
                                        fontSize: '0.85rem',
                                        whiteSpace: 'nowrap',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        color: slot?.template ? 'inherit' : '#64748b',
                                    }}>
                                        {slot?.template?.name ?? 'Empty Slot'}
                                    </span>
                                </div>

                                {/* Slider and Numeric Allocation Inputs */}
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <input
                                        type="range"
                                        min={0}
                                        max={totalCapacity}
                                        value={assignedValue}
                                        onChange={(e) => handleAllocationChange(index, Number(e.target.value))}
                                        style={{ width: '90px', cursor: 'pointer' }}
                                    />
                                    <input
                                        type="number"
                                        min={0}
                                        max={totalCapacity}
                                        value={assignedValue}
                                        onChange={(e) => handleAllocationChange(index, Number(e.target.value))}
                                        style={{
                                            width: '50px',
                                            padding: '4px',
                                            borderRadius: '4px',
                                            border: '1px solid rgba(255, 255, 255, 0.2)',
                                            backgroundColor: 'rgba(0, 0, 0, 0.3)',
                                            color: '#ffffff',
                                            textAlign: 'center',
                                            fontSize: '0.85rem',
                                        }}
                                    />
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Modal Footer Controls */}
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
                    <button
                        onClick={() => onSave(allocations)}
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
                        {isSubmitting ? 'Expanding...' : 'Save Allocation'}
                    </button>
                </div>
            </div>
        </ModalBackdrop>
    );
};