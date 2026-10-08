
import { useDrag, useDrop } from 'react-dnd';
import { EquipmentSlot } from './EquipmentSlot';
import { useRef } from 'react';

// Unique item type identifier for React DnD
export const ItemTypes = {
    EQUIPMENT_SLOT: 'EQUIPMENT_SLOT',
};

interface DragItem {
    slotIndex: number;
    equipmentData: any;
}

interface DraggableEquipmentSlotProps {
    index: number;
    equipmentData: any;
    isSlotUsable: boolean;
    isClickable: boolean;
    showPlaneAllocation: boolean;
    onSlotClick: (index: number) => void;
    onSwapSlots: (fromIndex: number, toIndex: number) => void;
    onUnequipSlot: (slotIndex: number) => void;
    onModifyPlaneAllocation?: () => void;
}

export const DraggableEquipmentSlot: React.FC<DraggableEquipmentSlotProps> = ({
    index,
    equipmentData,
    isSlotUsable,
    isClickable,
    showPlaneAllocation,
    onSlotClick,
    onSwapSlots,
    onUnequipSlot,
    onModifyPlaneAllocation
}) => {
    const ref = useRef<HTMLDivElement>(null);

    // Check for a property that ONLY exists if an item is actually equipped.
    const isOccupied = Boolean(equipmentData && equipmentData.equipmentId);

    // 1. Drop Hook
    const [{ isOver }, drop] = useDrop<DragItem, { handled: boolean }, { isOver: boolean }>({
        accept: ItemTypes.EQUIPMENT_SLOT,
        canDrop: () => isSlotUsable, 
        drop: (draggedItem) => {
            const sourceIndex = draggedItem.slotIndex;
            const targetIndex = index;

            if (sourceIndex === targetIndex) {
                return { handled: true };
            }

            // Now correctly checks if the TARGET actually has an item inside the object
            if (isOccupied) {
                onSwapSlots(sourceIndex, targetIndex);
            }

            return { handled: true };
        },
        collect: (monitor) => ({
            isOver: monitor.isOver(),
        }),
    });

    // 2. Drag Hook
    const [{ isDragging }, drag] = useDrag({
        type: ItemTypes.EQUIPMENT_SLOT,
        item: (): DragItem => ({
            slotIndex: index,
            equipmentData,
        }),
        // Now correctly prevents dragging if the slot object doesn't contain an item
        canDrag: () => isSlotUsable && isOccupied,
        end: (item, monitor) => {
            const dropResult = monitor.getDropResult<{ handled: boolean }>();

            if (!monitor.didDrop() || !dropResult?.handled) {
                onUnequipSlot(item.slotIndex);
            }
        },
        collect: (monitor) => ({
            isDragging: monitor.isDragging(),
        }),
    });

    // Connect drag and drop handlers to the outer container
    drag(drop(ref));

    return (
        <div
            ref={ref}
            style={{
                opacity: isDragging ? 0.35 : 1,
                outline: isOver ? '2px dashed var(--accent-color, #3b82f6)' : 'none',
                borderRadius: '4px',
                transition: 'opacity 0.15s ease, outline 0.15s ease',
                cursor: isSlotUsable && equipmentData ? 'grab' : 'default',
            }}
        >
            <EquipmentSlot
                equipmentData={equipmentData}
                isSlotUsable={isSlotUsable}
                isClickable={isClickable}
                showPlaneAllocation={showPlaneAllocation}
                onSlotClick={() => onSlotClick(index)}
                modifyPlaneAllocationCallback={onModifyPlaneAllocation}
            />
        </div>
    );
};
