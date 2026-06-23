import React from 'react';
import styles from './DefaultOverlay.module.css'; // Importing the isolated styles

interface DefaultOverlayProps {
    isOpen: boolean;
    headerText: string;
    onClose: () => void;
    children?: React.ReactNode;
}

export const DefaultOverlay: React.FC<DefaultOverlayProps> = ({
    isOpen,
    headerText,
    onClose,
    children,
}) => {
    return (
        <div
            className={`${styles.overlayCanvasModule} ${
                isOpen ? styles.overlayCanvasModuleOpen : ''
            }`}
        >
            <div className={styles.defaultOverlay}>
                <h1 className={styles.overlayHeader}>{headerText}</h1>
                <hr style={{ borderColor: 'var(--border-color)', margin: '20px 0' }} />
                
                {children ? (
                    <div className={styles.overlayContent}>{children}</div>
                ) : (
                    <p className={styles.overlayContent}>
                        System operational assets deploy natively within this responsive hardware block.
                    </p>
                )}
                
                <button onClick={onClose} className={styles.overlayButton}>
                    Disconnect Module
                </button>
            </div>
        </div>
    );
};