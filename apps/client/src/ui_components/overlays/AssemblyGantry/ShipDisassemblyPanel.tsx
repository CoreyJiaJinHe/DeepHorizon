import React, { useState, useEffect } from 'react';
import styles from './ShipDisassemblyPanel.module.css';
import { type PlayerRoster, type PlayerRosterEntry } from '@deephorizon/shared'
import { Toggle } from '../components/ReusableToggleButton'
import { ShipRosterTable } from '../components/ShipRosterTable.tsx'
import { type BaseApiProps } from './types'

export const ShipDisassemblyPanel: React.FC<BaseApiProps> = ({
    apiUrl,
    error,
    setError,
    isLoading,
    setIsLoading
}) => {
    const [playerRoster, setPlayerRoster] = useState<PlayerRoster>([]);
    const [selectedShipIds, setSelectedShipIds] = useState<number[]>([]);
    const [stripEquipment, setStripEquipment] = useState<boolean>(true);


    useEffect(() => {
        const fetchPlayerShipRoster = async () => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await fetch(`${apiUrl}/api/player/get-ship-roster-light`, {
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
        fetchPlayerShipRoster();
    }, [apiUrl, setError]);

    // Handle Toggling selections with the strict 1-10 limit
    const handleSelectShip = (ship: PlayerRosterEntry) => {
        setSelectedShipIds(prev => {
            if (prev.includes(ship.playerShipId)) {
                return prev.filter(id => id !== ship.playerShipId);
            }
            if (prev.length >= 10) {
                alert("You can only select up to 10 ships for disassembly.");
                return prev;
            }
            return [...prev, ship.playerShipId];
        });
    };


    // Submit batch disassembly to backend
    const handleDisassembleBatch = async () => {
        if (selectedShipIds.length === 0) return;

        setIsLoading(true);
        setError(null);
        try {
            const response = await fetch(`${apiUrl}/api/player/disassemble-ships`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ playerShipIds: selectedShipIds, stripEquipment: stripEquipment }),
                credentials: 'include'
            });

            const data = await response.json();
            if (!response.ok || !data.success) {
                throw new Error(data.message || "Failed to disassemble ships.");
            }

            // Success! Remove the shredded ships from local state list and clear selections
            setPlayerRoster(prev => prev.filter(ship => !selectedShipIds.includes(ship.id)));
            setSelectedShipIds([]);
            alert(`Successfully scrapped ${selectedShipIds.length} ship(s) and received resources!`);
        } catch (err: any) {
            setError(err.message || "An error occurred during scrap execution.");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <>
            <div style={{
                display: 'grid',
                gridTemplateColumns: '1fr auto', // Sibling takes remaining space (1fr), right component auto-fits content width
                alignItems: 'stretch',           // Forces ALL grid children to match the height of the tallest item
                width: '100%',
                height: '100%', // Use 100% so it fits strictly inside its parent frame
                overflow: 'hidden',
            }}>
                <div className="disassembly-panel" style={{
                    paddingTop: '16px',
                    display: 'flex',
                    flexDirection: 'column',
                    height: '100%',
                    boxSizing: 'border-box'
                }}>
                    <h2 style={{ fontSize: '1.25rem', fontWeight: '700', padding: '0.5rem 0', color: 'var(--color-text, #0f172a)' }}>Disassembly Yard</h2>
                    {/* Reusable List Component */}
                    <ShipRosterTable
                        roster={playerRoster}
                        enableSelection={true}
                        selectedShipIds={selectedShipIds}
                        onShipClick={handleSelectShip}
                    />
                </div>
                <div style={{ minWidth: '350px', boxSizing: 'border-box', border: '1px solid var(--border-color, #ccc)', padding: '10px', display: 'flex', flexDirection: 'column', background: 'var(--bg-surface, transparent)' }}>
                    {/* Resources Header Row with Toggle Switch placed at the end */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0.5rem 0' }}>
                        <h2 style={{ fontSize: '1.25rem', fontWeight: '700', margin: 0, color: 'var(--color-text, #0f172a)' }}>Resources</h2>
                    </div>
                    {/* Footer Region (Label on top, div footer below) */}
                    <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column' }}>

                        {/* Label Sitting Right On Top Of Footer Div */}
                        <span style={{
                            fontSize: '0.875rem',
                            textAlign: 'start',
                            padding: '0 12px 6px 12px',
                            color: 'var(--color-text, #0f172a)'
                        }}>
                            {stripEquipment ? (
                                <>
                                    Equipment will <span style={{ color: 'var(--color-success, #2563eb)', fontWeight: 'bold' }}>not be</span> scrapped.
                                </>
                            ) : (
                                <>
                                    Equipment will <span style={{ color: 'var(--color-error, #dc2626)', fontWeight: 'bold' }}>be</span> scrapped.
                                </>
                            )}
                        </span>

                        {/* Footer Div containing Toggle Switch + Action Button */}
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '12px',
                            borderTop: '1px solid var(--border-color, #ccc)'
                        }}>
                            {/* Toggle Switch */}
                            <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', userSelect: 'none', color: 'var(--color-text, #0f172a)' }}>
                                <p style={{ margin: 0 }}>Equip</p>
                                <Toggle
                                    value={stripEquipment}
                                    onChange={setStripEquipment}
                                    onLabel='Store'
                                    offLabel='Scrap'
                                />
                            </label>

                            {/* Action Button */}
                            <button
                                onClick={handleDisassembleBatch}
                                disabled={selectedShipIds.length === 0 || isLoading}
                                style={{
                                    padding: '10px 20px',
                                    backgroundColor: selectedShipIds.length === 0 ? 'var(--border-color, #ccc)' : 'var(--color-error, #dc2626)',
                                    color: 'var(--bg-overlay, #ffffff)',
                                    border: 'none',
                                    borderRadius: '4px',
                                    cursor: selectedShipIds.length === 0 ? 'not-allowed' : 'pointer'
                                }}
                            >
                                Scrap Ships
                            </button>
                        </div>

                    </div>
                </div>
            </div>
        </>
    );
};