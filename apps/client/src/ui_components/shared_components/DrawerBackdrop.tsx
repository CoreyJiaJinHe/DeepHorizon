import React, { useEffect, useRef } from 'react';

export interface DrawerBackdropProps {
    children: React.ReactNode;
    onClose: () => void;
    dismissible?: boolean;
    side?: 'right' | 'left';
    style?: React.CSSProperties;
}
/**
 * @description Renders a full-screen backdrop overlay engineered specifically for side-anchored 
 * slide-out drawers or panels (e.g., rosters, navigation sidebars). Unlike ModalBackdrop, it uses 
 * flex-alignment (`flex-end` or `flex-start`) to pin panels directly to the edge of the screen 
 * while maintaining escape key dismissal and click-outside behavior.
 * 
 * @example
 * <DrawerBackdrop onClose={() => setActiveDrawer(null)} side="right">
 *   <div className="drawer-panel">
 *     <ShipRosterTable roster={playerRoster} />
 *   </div>
 * </DrawerBackdrop>
 */
export const DrawerBackdrop: React.FC<DrawerBackdropProps> = ({
    children,
    onClose,
    dismissible = true,
    side = 'right',
    style,
}) => {
    // 1. Stabilize onClose callback using a ref to prevent stale closures
    const onCloseRef = useRef(onClose);

    useEffect(() => {
        onCloseRef.current = onClose;
    }, [onClose]);

    // 2. Escape key dismissal listener
    useEffect(() => {
        if (!dismissible) return;

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                onCloseRef.current();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [dismissible]);

    // 3. Centralized click-outside backdrop dismissal
    const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
        if (!dismissible) return;

        // Ensure click was directly on the backdrop container, not the child panel
        if (e.target === e.currentTarget) {
            onClose();
        }
    };

    return (
        <div
            className="DrawerBackdrop"
            onClick={handleBackdropClick}
            style={{
                position: 'fixed',
                inset: 0,
                zIndex: 9999,
                display: 'flex',
                justifyContent: side === 'right' ? 'flex-end' : 'flex-start',
                alignItems: 'stretch',
                backgroundColor: 'rgba(0, 0, 0, 0.5)',
                cursor: dismissible ? 'pointer' : 'default',
                ...style,
            }}
        >
            {/* Child container stops propagation so interacting with the drawer doesn't trigger dismissal */}
            <div
                onClick={(e) => e.stopPropagation()}
                style={{
                    cursor: 'default',
                    height: '100%',
                    width: 'max-content',
                    display: 'flex',
                    flexDirection: 'column',
                    boxSizing: 'border-box',
                }}
            >
                {children}
            </div>
        </div>
    );
};