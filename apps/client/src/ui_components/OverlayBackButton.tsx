import React from 'react';
import styles from './OverlayBackButton.module.css';

interface OverlayBackButtonProps {
    onClick: () => void;
    label?: string;
}

export const OverlayBackButton: React.FC<OverlayBackButtonProps> = ({ 
    onClick, 
    label = "BACK" 
}) => {
    return (
        <button className={styles.tacticalBackBtn} onClick={onClick}>
            {label}
        </button>
    );
};