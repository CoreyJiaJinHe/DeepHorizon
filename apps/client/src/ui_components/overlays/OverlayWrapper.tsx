import React from 'react';
import { OverlayBackButton } from './OverlayBackButton'; // Reusable component
import styles from './OverlayWrapper.module.css'; // Renamed isolated stylesheet

interface OverlayWrapperProps {
    isOpen: boolean;
    headerText: string;
    onClose: () => void;
    showBackButton?: boolean; // Optional flag to toggle button visibility
    children?: React.ReactNode;
    className?: string; // ADDED: Enable external styling additions
}

export const OverlayWrapper: React.FC<OverlayWrapperProps> = ({
    isOpen,
    headerText,
    onClose,
    showBackButton = true, // Defaults to true for standard sub-menus
    children,
    className = '', // ADDED: Default to an empty string if nothing is passed
}) => {
    // Prevent rendering anything if the viewport is explicitly flagged shut
    // if (!isOpen) return null;

    return (
        <div
            className={`${styles.overlayCanvasModule} ${
                isOpen ? styles.overlayCanvasModuleOpen : ''
            } ${className}`.trim()}> {/* Merges external classes cleanly */}
            <div className={styles.overlayWrapper}>
                {/* Header Header Identity Block */}
                {/* <h1 className={styles.overlayHeader}>{headerText}</h1>
                <hr className={styles.overlayDivider} /> */}
                
                {/* Transparent slot injectors — Sub-views manage their own internal containers natively */}
                {children ? children : (
                    <div className={styles.overlayContent}>
                        <p>
                            System operational assets deploy natively within this responsive hardware block.
                        </p>
                    </div>
                )}
                
                {/* Contextual exit control anchor — Suppressed if handled by Sortie/Home hub */}
                {showBackButton && <OverlayBackButton onClick={onClose} />}
            </div>
        </div>
    );
};