import { useState, useCallback, type RefObject } from 'react';
import type { RosterEquipment } from '@deephorizon/shared'; 

export interface TooltipState {
    equipment: RosterEquipment;
    top: number;
    left: number;
    openDownwards: boolean;
}

export const useEquipmentTooltip = (containerRef: RefObject<HTMLElement | null>) => {
    const [activeTooltip, setActiveTooltip] = useState<TooltipState | null>(null);

    const handleShowTooltip = useCallback(
        (equipment: RosterEquipment, cellRect: DOMRect, preferredOpenDownwards: boolean) => {
            if (!containerRef.current) return;

            const containerRect = containerRef.current.getBoundingClientRect();
            const ESTIMATED_TOOLTIP_HEIGHT = 180;

            const relativeLeft = cellRect.left - containerRect.left;
            const spaceAbove = cellRect.top - containerRect.top;

            const shouldOpenDownwards = preferredOpenDownwards || spaceAbove < ESTIMATED_TOOLTIP_HEIGHT;

            const relativeTop = shouldOpenDownwards
                ? cellRect.bottom - containerRect.top
                : cellRect.top - containerRect.top;

            setActiveTooltip({
                equipment,
                top: relativeTop,
                left: relativeLeft,
                openDownwards: shouldOpenDownwards,
            });
        },
        [containerRef]
    );

    const handleHideTooltip = useCallback(() => {
        setActiveTooltip(null);
    }, []);

    return {
        activeTooltip,
        handleShowTooltip,
        handleHideTooltip,
    };
};