import React, { useEffect, useState } from 'react';
import styles from './ShipDisassemblyPanel.module.css';
import { type PlayerRoster, type PlayerRosterEntry } from '@deephorizon/shared';
import { Toggle } from '../../shared_components/ReusableToggleButton.tsx';
import { ShipRosterTable } from '../../shared_components/ShipRosterTable.tsx';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { BaseApiProps } from './types.ts';

export const ShipDisassemblyPanel: React.FC<BaseApiProps> = ({
    apiUrl,
    error,
    setError,
    isLoading,
    setIsLoading,
}) => {
    const queryClient = useQueryClient();
    const [selectedShipIds, setSelectedShipIds] = useState<number[]>([]);
    const [stripEquipment, setStripEquipment] = useState<boolean>(true);
    const [actionError, setActionError] = useState<string | null>(null);

    // ─── 1. FETCH ROSTER VIA USEQUERY ───────────────────────────────────────
    const {
        data: playerRoster = [],
        isPending: isRosterPending,
        isError: isRosterError,
        error: rosterError,
    } = useQuery<PlayerRoster>({
        queryKey: ['playerRoster', apiUrl],
        queryFn: async () => {
            const response = await fetch(`${apiUrl}/api/player/get-ship-roster-light`, {
                method: 'GET',
                credentials: 'include',
            });

            if (!response.ok) {
                throw new Error(`Failed to fetch ships: ${response.statusText}`);
            }

            const data = await response.json();

            if (!data.success) {
                throw new Error('Invalid API response format');
            }

            return Array.isArray(data.data)
                ? data.data
                : Array.isArray(data.roster)
                    ? data.roster
                    : [];
        },
    });

    // ─── 2. DISASSEMBLE MUTATION ───────────────────────────────────────────
    const disassembleMutation = useMutation({
        mutationFn: async (payload: { playerShipIds: number[]; stripEquipment: boolean }) => {
            const response = await fetch(`${apiUrl}/api/player/disassemble-ships`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
                credentials: 'include',
            });

            const data = await response.json();
            if (!response.ok || !data.success) {
                throw new Error(data.message || 'Failed to disassemble ships.');
            }

            return data;
        },
        onMutate: () => {
            setError(null);
        },
        onSuccess: (_, variables) => {
            // Signal the cache that roster is stale
            queryClient.invalidateQueries({ queryKey: ['playerRoster'] });

            setSelectedShipIds([]);
            setError(null);
            alert(`Successfully scrapped ${variables.playerShipIds.length} ship(s) and received resources!`);
        },
        onError: (err: Error) => {
            // Send mutation error straight to parent setter
            setError(err.message || 'An error occurred during scrap execution.');
        },
    });
    // ─── 3. SYNC TANSTACK STATE TO PARENT FRAME ─────────────────────────────
    // Report query fetch errors to the parent frame
    useEffect(() => {
        if (isRosterError && rosterError) {
            setError(rosterError.message || 'Failed to load roster data.');
        }
    }, [isRosterError, rosterError, setError]);

    // Report active status (query pending OR mutation pending) to parent loader
    useEffect(() => {
        setIsLoading(isRosterPending || disassembleMutation.isPending);
    }, [isRosterPending, disassembleMutation.isPending, setIsLoading]);

    // ─── HANDLERS ───────────────────────────────────────────────────────────
    // Handle Toggling selections with the strict 1-10 limit
    const handleSelectShip = (ship: PlayerRosterEntry) => {
        setSelectedShipIds((prev) => {
            if (prev.includes(ship.playerShipId)) {
                return prev.filter((id) => id !== ship.playerShipId);
            }
            if (prev.length >= 10) {
                alert('You can only select up to 10 ships for disassembly.');
                return prev;
            }
            return [...prev, ship.playerShipId];
        });
    };

    // Submit batch disassembly to backend
    const handleDisassembleBatch = () => {
        if (selectedShipIds.length === 0) return;
        setActionError(null);
        disassembleMutation.mutate({
            playerShipIds: selectedShipIds,
            stripEquipment,
        });
    };

    const isProcessing = isRosterPending || disassembleMutation.isPending;

    return (
        <div
            style={{
                display: 'grid',
                gridTemplateColumns: '1fr auto',
                alignItems: 'stretch',
                width: '100%',
                height: '100%',
                overflow: 'hidden',
            }}
        >
            <div
                className="disassembly-panel"
                style={{
                    paddingTop: '16px',
                    display: 'flex',
                    flexDirection: 'column',
                    height: '100%',
                    boxSizing: 'border-box',
                }}
            >
                <h2
                    style={{
                        fontSize: '1.25rem',
                        fontWeight: '700',
                        padding: '0.5rem 0',
                        color: 'var(--color-text, #0f172a)',
                    }}
                >
                    Disassembly Yard
                </h2>

                {/* Error Banners */}
                {/* {(isRosterError || actionError) && (
                    <div
                        style={{
                            padding: '8px 12px',
                            marginBottom: '8px',
                            backgroundColor: 'var(--bg-error, #fee2e2)',
                            color: 'var(--color-error, #dc2626)',
                            borderRadius: '4px',
                            fontSize: '0.875rem',
                        }}
                    >
                        {actionError || rosterError?.message || 'Failed to load roster data.'}
                    </div>
                )} */}

                {/* Reusable List Component */}
                <ShipRosterTable
                    roster={playerRoster}
                    enableSelection={true}
                    selectedShipIds={selectedShipIds}
                    onShipClick={handleSelectShip}
                />
            </div>

            <div
                style={{
                    minWidth: '350px',
                    boxSizing: 'border-box',
                    border: '1px solid var(--border-color, #ccc)',
                    padding: '10px',
                    display: 'flex',
                    flexDirection: 'column',
                    background: 'var(--bg-surface, transparent)',
                }}
            >
                {/* Resources Header Row */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0.5rem 0' }}>
                    <h2 style={{ fontSize: '1.25rem', fontWeight: '700', margin: 0, color: 'var(--color-text, #0f172a)' }}>
                        Resources
                    </h2>
                </div>

                {/* Footer Region */}
                <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column' }}>
                    {/* Label */}
                    <span
                        style={{
                            fontSize: '0.875rem',
                            textAlign: 'start',
                            padding: '0 12px 6px 12px',
                            color: 'var(--color-text, #0f172a)',
                        }}
                    >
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
                    <div
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '12px',
                            borderTop: '1px solid var(--border-color, #ccc)',
                        }}
                    >
                        {/* Toggle Switch */}
                        <label
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                cursor: 'pointer',
                                userSelect: 'none',
                                color: 'var(--color-text, #0f172a)',
                            }}
                        >
                            <p style={{ margin: 0 }}>Equip</p>
                            <Toggle
                                value={stripEquipment}
                                onChange={setStripEquipment}
                                onLabel="Store"
                                offLabel="Scrap"
                            />
                        </label>

                        {/* Action Button */}
                        <button
                            onClick={handleDisassembleBatch}
                            disabled={selectedShipIds.length === 0 || isProcessing}
                            style={{
                                padding: '10px 20px',
                                backgroundColor:
                                    selectedShipIds.length === 0 || isProcessing
                                        ? 'var(--border-color, #ccc)'
                                        : 'var(--color-error, #dc2626)',
                                color: 'var(--bg-overlay, #ffffff)',
                                border: 'none',
                                borderRadius: '4px',
                                cursor: selectedShipIds.length === 0 || isProcessing ? 'not-allowed' : 'pointer',
                            }}
                        >
                            {disassembleMutation.isPending ? 'Scrapping...' : 'Scrap Ships'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};