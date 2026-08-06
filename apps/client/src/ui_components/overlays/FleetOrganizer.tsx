import React, { useState, useEffect } from 'react';
import type { PlayerRoster } from '@deephorizon/shared';


interface FleetOrganizerProps {
    apiUrl: string;
    onBack: () => void;
}

export const FleetOrganizer: React.FC<FleetOrganizerProps> = ({ apiUrl, onBack }) => {
    const [playerRoster, setPlayerRoster] = useState<PlayerRoster>([]);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    
    console.log('[FleetOrganizer] Component rendered. Current apiUrl:', apiUrl);
    useEffect(() => {
        // Only run fetch when the overlay is actually active/visible
        console.log('[FleetOrganizer] useEffect triggered. Target API URL:', apiUrl);

        const fetchPlayerShipRoster = async () => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await fetch(`${apiUrl}/api/player/get-ship-roster-detailed`, {
                    method: 'GET',
                    credentials: 'include',
                });

                if (!response.ok) {
                    throw new Error(`Failed to fetch ships: ${response.statusText}`);
                }

                const data = await response.json();
                console.log(data)

                if (data.success) {
                    const rosterData = Array.isArray(data.data) ? data.data : (Array.isArray(data.roster) ? data.roster : []);
                    setPlayerRoster(rosterData);
                } else {
                    setPlayerRoster([]);
                    throw new Error("Invalid API response format");
                }
            } catch (err) {
                console.error("Error fetching roster data:", err);
                setError("Failed to load roster data.");
                setPlayerRoster([]);
            } finally {
                setIsLoading(false);
            }
        };
        console.log("I am attempting to retrieve.")
        fetchPlayerShipRoster();
    }, [apiUrl]); // Only depend on apiUrl

    if (isLoading) {
        return <div style={{ padding: '32px', textAlign: 'center', color: '#888' }}>Loading Fleets...</div>;
    }


    return (
        <div>
            <h2>Fleet Organizer</h2>
            <p>API URL: {String(apiUrl)}</p>
            <p>Roster Count: {playerRoster.length}</p>
        </div>
    );

}
