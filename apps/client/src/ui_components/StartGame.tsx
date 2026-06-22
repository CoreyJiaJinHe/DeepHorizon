import React from 'react';
import styles from './StartGame.module.css';

interface StartGameProps {
    onStart: () => void | Promise<void>;
}

export const StartGame: React.FC<StartGameProps> = ({ onStart }) => {
    return (
        <div className={styles.screenContainer}>
            <h1 className={styles.gameTitle}>Deep Horizon</h1>
            <button 
                type="button" 
                className={styles.giantStartBtn} 
                onClick={onStart}
            >
                Start Game
            </button>
        </div>
    );
};