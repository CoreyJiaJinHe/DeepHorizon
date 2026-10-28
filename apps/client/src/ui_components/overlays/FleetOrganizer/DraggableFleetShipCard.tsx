
import type { PlayerRosterEntry } from '@deephorizon/shared/index';
import { useRef } from 'react';
import { useDrop, useDrag, DndProvider } from 'react-dnd';
import { FleetOrganizerShipCard } from './FleetOrganizerShipCard';

// export const ItemTypes = {
//     FLEET_SHIP_SLOT: 'FLEET_SHIP_SLOT',
// };

interface DragItem {
    slotIndex: number;
    shipData: PlayerRosterEntry | null;
}

interface DraggableFleetShipCardProps {
    slotIndex: number;
    shipData: PlayerRosterEntry | null;
    isFirstEmptySlot: boolean;
    InfoFunctionCallback: () => void;
    onSwapClick: () => void;
    onSwapSlots: (fromSlotIndex: number, toSlotIndex: number) => void;
    onRemoveShip: (slotIndex: number) => void;
}

export const DraggableFleetShipCard: React.FC<DraggableFleetShipCardProps> = ({
    slotIndex,
    shipData,
    isFirstEmptySlot,
    InfoFunctionCallback,
    onSwapClick,
    onSwapSlots,
    onRemoveShip,
}) => {
    const ref = useRef<HTMLDivElement>(null);
    const isOccupied = Boolean(shipData && shipData.playerShipId);

    // 1. Drop Hook
    const [{ isOver }, drop] = useDrop<DragItem, { handled: boolean }, { isOver: boolean }>({
        accept: "FLEET_SHIP_SLOT",
        drop: (draggedItem) => {
            const sourceIndex = draggedItem.slotIndex;
            const targetIndex = slotIndex;

            if (sourceIndex !== targetIndex) {
                onSwapSlots(sourceIndex, targetIndex);
            }

            return { handled: true };
        },
        collect: (monitor) => ({
            isOver: monitor.isOver(),
        }),
    });

    // 2. Drag Hook (Only valid when slot is occupied)
    const [{ isDragging }, drag] = useDrag({
        type: "FLEET_SHIP_SLOT",
        item: (): DragItem => ({
            slotIndex,
            shipData,
        }),
        canDrag: () => isOccupied,
        end: (item, monitor) => {
            const dropResult = monitor.getDropResult<{ handled: boolean }>();

            // Dropped outside any valid drop target -> Trigger unequip/removal
            if (!monitor.didDrop() || !dropResult?.handled) {
                onRemoveShip(item.slotIndex);
            }
        },
        collect: (monitor) => ({
            isDragging: monitor.isDragging(),
        }),
    });

    // Attach drag and drop ref listeners
    drag(drop(ref));
    // Only connect drag handler if the slot actually contains a ship
    if (isOccupied) {
        drag(ref);
    }


    return (
        <div
            ref={ref}
            style={{
                // Critical flex and grid overrides to keep empty and filled slots uniform
                display: 'flex',
                flexDirection: 'column',
                width: '100%',
                height: '100%',
                minWidth: 0,
                minHeight: 0,

                opacity: isDragging ? 0.35 : 1,
                outline: isOver ? '2px dashed #3b82f6' : 'none',
                borderRadius: '6px',
                boxSizing: 'border-box',
                transition: 'opacity 0.15s ease, outline 0.15s ease',
                cursor: isOccupied ? 'grab' : 'default',
            }}
        >
            <FleetOrganizerShipCard
                shipData={shipData}
                slotIndex={slotIndex}
                isFirstEmptySlot={isFirstEmptySlot}
                InfoFunctionCallback={InfoFunctionCallback}
                onSwapClick={onSwapClick}
            />
        </div>
    );
};