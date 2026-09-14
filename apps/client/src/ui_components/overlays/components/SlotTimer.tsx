import { useState, useEffect } from "react";
import styles from './SlotTimer.module.css';

export const SlotTimer: React.FC<{ endsAt: string | number | null | undefined }> = ({ endsAt }) => {
    // 1. Pass target endsAt explicitly to avoid referencing out-of-scope variables
    const calculateTimeLeft = (targetEndsAt: string | number | null | undefined) => {
        if (!targetEndsAt) return '';
        const difference = +new Date(targetEndsAt) - +new Date();
        if (difference <= 0) return 'Complete';

        const hrs = Math.floor(difference / (1000 * 60 * 60));
        const mins = Math.floor((difference / 1000 / 60) % 60);
        const secs = Math.floor((difference / 1000) % 60);

        return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };

    // 2. Wrap in an inline arrow function so calculateTimeLeft receives the 'endsAt' prop on mount
    const [timeLeft, setTimeLeft] = useState(() => calculateTimeLeft(endsAt));

    // Safely format the local string, falling back to empty if endsAt is missing
    const localEndTimeString = endsAt ? new Date(endsAt).toLocaleString() : '';

    useEffect(() => {
        // If there's no endsAt, we don't need to run an interval
        
        if (!endsAt) return;

        // Recalculate immediately when endsAt prop updates
        setTimeLeft(calculateTimeLeft(endsAt));

        const interval = setInterval(() => {
            setTimeLeft(calculateTimeLeft(endsAt));
        }, 1000);

        return () => clearInterval(interval);
    }, [endsAt]);

    return (
        <div className={styles.slotTimerDisplay} title={`Est. Completion Time: ${localEndTimeString}`}>
            <span className={styles.slotTimerCountdown}>{timeLeft}</span>
        </div>
    );
};