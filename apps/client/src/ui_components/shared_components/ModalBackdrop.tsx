import React, { useEffect, useRef, type ReactNode,type CSSProperties } from 'react';

interface ModalBackdropProps {
    /** The actual modal contents/card to center within the backdrop. */
    children: ReactNode;
    /** Function to trigger when a dismissal event occurs (Click Outside or Escape). */
    onClose: () => void;
    /** Optional flag to enable/disable dismissal (e.g., during submission). Defaults to true. */
    dismissible?: boolean;
    /** Optional override styles for the backdrop (e.g., z-index, background color). */
    style?: CSSProperties;
}
/**
 * Renders a full-screen backdrop overlay with built-in escape key handling, 
 * click-outside dismissal, and callback stability.
 * 
 * Supports two primary usage patterns:
 * 1. Standard Modal: Enforces flex-centering (alignItems/justifyContent center) 
 *    to position modal dialog cards in the middle of the viewport.
 * 2. Side-Anchored Drawer: Can be repurposed for slide-out drawers IF a child 
 *    <div> with explicit fixed styling (e.g., position: 'fixed', top: '0', right: '0') 
 *    is present inside, which overrides the default flex-centering layout.
 * 
 * @example
 * // Standard Modal Usage:
 * <ModalBackdrop onClose={() => setIsOpen(false)}>
 *   <div className="modal-card">...</div>
 * </ModalBackdrop>
 * 
 * @example
 * // Drawer Usage (with inner fixed div):
 * <ModalBackdrop onClose={() => setActiveDrawer(null)}>
 *   <div style={{ position: 'fixed', top: '0', right: '0', height: '100%' }}>
 *     <ShipRosterTable />
 *   </div>
 * </ModalBackdrop>
 */
export const ModalBackdrop: React.FC<ModalBackdropProps> = ({
    children,
    onClose,
    dismissible = true,
    style,
}) => {
    // 1. Stabilize the onClose callback using a ref.
    // This allows window.addEventListener to bind once on mount and once on unmount,
    // even if state changes inside the parent component trigger re-renders.
    const onCloseRef = useRef(onClose);

    useEffect(() => {
        onCloseRef.current = onClose;
    }, [onClose]);

    // 2. Add Escape Key Listener (encapsulated useEscapeKey pattern)
    useEffect(() => {
        if (!dismissible) return;

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                onCloseRef.current();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        // Cleanup ensures no memory leaks or accumulation of listeners.
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [dismissible]);

    // 3. Centralized dismissal handler for click events
    const handleDismissClick = (e: React.MouseEvent<HTMLDivElement>) => {
        if (!dismissible) return;

        // Perform target checking to ensure click was ON the backdrop, not children.
        if (e.target === e.currentTarget) {
            onClose();
        }
    };

    return (
        <div
            className="ModalBackdrop"
            onClick={handleDismissClick}
            style={{
                position: 'fixed',
                inset: 0,
                zIndex: 2000,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: 'rgba(0, 0, 0, 0.65)',
                backdropFilter: 'blur(4px)',
                cursor: dismissible ? 'pointer' : 'default', // Visual hint for click-to-close
                ...style, // Allow overrides while maintaining basic required styles
            }}
        >
            {/* We stop event propagation on children so that clicks inside the modal card, 
                form elements, or sliders do not bubble up and trigger handleDismissClick. 
                Using stopPropagation is safe here because this div is purely for content 
                isolation within the backdrop container. */}
            {/* <div onClick={(e) => e.stopPropagation()} style={{ cursor: 'default' }}> */}
            <div>
                {children}
            </div>
        </div>
    );
};