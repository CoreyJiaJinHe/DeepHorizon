import { useState, useEffect, useRef } from "react";
import styles from './SlotTimer.module.css';
interface SlotTimerProps {
    endsAt: string | number | null | undefined;
    fontSize?: string | number; // Custom font size (e.g., '1.25rem' or 20)
    fontWeight?: string | number; // Custom font weight (e.g., 'bold' or 700)
    onComplete?: () => void; // Optional callback when countdown reaches zero
}

export const SlotTimer: React.FC<SlotTimerProps> = ({ endsAt,
    fontSize,
    fontWeight = '600',
    onComplete
}) => {
    const hasTriggeredComplete = useRef(false);
    // 1. Pass target endsAt explicitly to avoid referencing out-of-scope variables
    const calculateTimeLeft = (targetEndsAt: string | number | null | undefined) => {
        if (!targetEndsAt) return '';
        const difference = +new Date(targetEndsAt) - +new Date();
         
        if (difference <= 0) {
            // Only fire onComplete if a callback was passed and it hasn't triggered yet for this timer run
            if (!hasTriggeredComplete.current && onComplete) {
                hasTriggeredComplete.current = true;
                onComplete();
            }
            return 'Complete';
        }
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
            <span 
                className={styles.slotTimerCountdown} 
                style={{ fontSize, fontWeight }}
            >
                {timeLeft}
            </span>
        </div>
    );
};