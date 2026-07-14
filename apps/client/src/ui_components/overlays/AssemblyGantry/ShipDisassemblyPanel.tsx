import React, { useState, useEffect } from 'react';
import styles from './ShipDisassemblyPanel.module.css';




interface ShipDisassemblyProps{
    apiUrl: string;
    error: string | null;
    setError: React.Dispatch<React.SetStateAction<string | null>>;
    isLoading: boolean;
    setIsLoading: React.Dispatch<React.SetStateAction<boolean>>;
}

export const ShipDisassemblyPanel: React.FC<ShipDisassemblyProps> = ({
    apiUrl,
    error,
    setError,
    isLoading,
    setIsLoading
}) => {

    useEffect(() => {
            const fetchPlayerRoster = async () => {
                setError(null);
                try {
                    const response = await fetch(`${apiUrl}/api/player/roster`, {
                        method: 'GET',
                        credentials: 'include',
                    });
                    
                    if (!response.ok) {
                        throw new Error(`Failed to fetch slots: ${response.statusText}`);
                    }
    
                    const data = await response.json();
    
                    if (data.success && Array.isArray(data.slots)) {
                        // Store the full array of 10 slots

                    } else {
                        throw new Error("Invalid API response format");
                    }
                } catch (err) {
                    console.error("Error fetching shipyard slots:", err);
                } finally {

                }
            };
            fetchSlots();
        }, [apiUrl, setError]);

    return(
        <div>

        </div>
    )
    


}