import { useEffect } from 'react';

interface UseGameExitSyncProps {
    isPlaying: boolean;
    apiUrl: string;
}

export function useGameExitSync({ isPlaying, apiUrl }: UseGameExitSyncProps) {
    useEffect(() => {
        const handleBeforeUnload = () => {
            // If they aren't actively playing, don't ping the backend
            if (!isPlaying) return;

            // Keepalive forces the browser to finish this request even as the tab dies
            fetch(`${apiUrl}/api/player/exit`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({}),
                keepalive: true,
            }).catch(() => {
                // Silently discard errors since the page is destroying anyway
            });
        };

        window.addEventListener('beforeunload', handleBeforeUnload);

        return () => {
            window.removeEventListener('beforeunload', handleBeforeUnload);
        };
    }, [isPlaying, apiUrl]);
}