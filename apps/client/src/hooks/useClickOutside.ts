import { useEffect, type RefObject } from 'react';

export function useClickOutside(
    ref: RefObject<HTMLElement | null>,
    callback: () => void
) {
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            // Check if the click happened outside the element tied to the ref
            if (ref.current && !ref.current.contains(event.target as Node)) {
                callback();
            }
        };

        // Bind the event listener
        document.addEventListener('mousedown', handleClickOutside);

        // Clean up the listener on unmount
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [ref, callback]);
}