import React, { useState, useMemo, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { calculateRepairCosts, type PlayerRoster, type PlayerRosterEntry } from '@deephorizon/shared';
import { useGameInventoryData } from '../../../context/InventoryDataContext.tsx';
import { ShipRosterTable } from '../../shared_components/ShipRosterTable.tsx';
import {RepairBayShipCard} from './RepairBayShipCard.tsx'

import { ModalBackdrop } from '../../shared_components/ModalBackdrop.tsx';
import { InstantFinishRepairModal } from './InstantFinishRepairModal.tsx';
import { RepairPreviewModal } from './RepairBayPreviewModal.tsx';
import { usePlayerRosterMap } from '../../../hooks/usePlayerRosterMap.ts';
//import rareEarthsIcon from '@assets/icons/rare_earths.png';

const mockRepairSlots: RepairDockSlotData[] = [
    {
        dockIndex: 0,
        availability: 'available',
        playerShipId: null,
        shipName: null,
        shipType: null,
        shipCode: null,
        level: null,
        startedAt: null,
        endsAt: null,
        isComplete: false,
    },
    {
        dockIndex: 1,
        availability: 'repairing',
        playerShipId: 404,
        shipName: 'HMS Illustrious',
        shipType: 'aircraft_carrier',
        shipCode: 'CV-05',
        level: 115,
        startedAt: new Date().toISOString(),
        // 45 minutes in the future to test active timer display
        endsAt: new Date(Date.now() + 45 * 60 * 1000).toISOString(),
        isComplete: false,
        imageUrl: '', // Triggers "No Art" fallback box
        currentHp: 450,
        maxHp: 1250,
        limitBreakCount: 3,
    },
    {
        dockIndex: 2,
        availability: 'locked',
        playerShipId: null,
        shipName: null,
        shipType: null,
        shipCode: null,
        level: null,
        startedAt: null,
        endsAt: null,
        isComplete: false,
    },
];

interface RepairBayProps {
    apiUrl: string;
    onBack: () => void;
}

interface RepairDockSlotData {
    imageUrl?: string;
    dockIndex: number;
    availability: 'locked' | 'available' | 'repairing' | 'completed';
    playerShipId: number | null;
    shipName: string | null;
    shipType: string | null;
    shipCode: string | null;
    level: number | null;
    startedAt: string | null;
    endsAt: string | null;
    isComplete: boolean;
    currentHp?: number;
    maxHp?: number;
    limitBreakCount?: number;
}

export const RepairBay: React.FC<RepairBayProps> = ({ apiUrl, onBack }) => {
    const queryClient = useQueryClient();
    const { resources, inventory, fetchResources, fetchInventory } = useGameInventoryData();

    // Load fresh inventory and resource data once when entering Assembly Gantry
    useEffect(() => {
        fetchInventory();
        fetchResources();
    }, [apiUrl, fetchInventory, fetchResources]);


    // --- Local UI State ---
    const [selectedDockIndex, setSelectedDockIndex] = useState<number | null>(null);
    const [selectedShipForRepair, setSelectedShipForRepair] = useState<PlayerRosterEntry | null>(null);
    const [isInstantRepairToggled, setIsInstantRepairToggled] = useState<boolean>(false);
    const [selectedShipImageError, setSelectedShipImageError] = useState<boolean>(false);

    const [isInstantFinishModalOpen, setIsInstantFinishModalOpen] = useState<boolean>(false);
    const [isRosterModalOpen, setIsRosterModalOpen] = useState<boolean>(false);
    const [isRepairPreviewOpen, setIsRepairPreviewOpen] = useState<boolean>(false);
    // --- Mutations ---
    const repairShipMutation = useMutation({
        mutationFn: async ({ playerShipId, dockIndex, instantRepair }: { playerShipId: number; dockIndex: number; instantRepair: boolean }) => {
            const response = await fetch(`${apiUrl}/api/player/repair-ship`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ playerShipId, dockIndex, instantRepair }),
            });

            const data = await response.json();
            if (!response.ok || !data.success) {
                throw new Error(data?.message || 'Failed to initiate repair');
            }
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['playerRepairDocksData', apiUrl] });
            queryClient.invalidateQueries({ queryKey: ['playerRosterDetailed', apiUrl] });
            fetchResources();
            setIsRepairPreviewOpen(false);
            setSelectedShipForRepair(null);
            setSelectedDockIndex(null);
        },
    });

    const instantFinishMutation = useMutation({
        mutationFn: async ({ dockIndex }: { dockIndex: number }) => {
            const response = await fetch(`${apiUrl}/api/player/repair-instant-ship`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ dockIndex }),
            });

            const data = await response.json();
            if (!response.ok || !data.success) {
                throw new Error(data?.message || 'Failed to instantly finish repair');
            }
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['playerRepairDocksData', apiUrl] });
            queryClient.invalidateQueries({ queryKey: ['playerRosterDetailed', apiUrl] });
            fetchInventory();
            setIsInstantFinishModalOpen(false);
            setSelectedDockIndex(null);
        },
    });

    // Fetch Repair Docks Data (which now includes auto-claim reconciliation and slot layouts)
    const {
        data: repairSlotsData,
        isPending: isSlotsLoading,
        error: fetchError,
    } = useQuery({
        queryKey: ['playerRepairDocksData', apiUrl],
        queryFn: async () => {
            const response = await fetch(`${apiUrl}/api/player/repair-docks-slots`, {
                method: 'GET',
                credentials: 'include',
            });

            if (!response.ok) {
                throw new Error(`Failed to fetch repair docks: ${response.statusText}`);
            }

            const data = await response.json();
            if (data?.success) {
                return (data.slots || []) as RepairDockSlotData[];
            } else {
                throw new Error(data?.message || 'Invalid API response format');
            }
        },
        refetchInterval: 10000, // Periodic refresh for timers
    });

    // Fetch Player Roster Data for selecting ships on empty docks
    const {
        data: rosterData,
    } = useQuery({
        queryKey: ['playerRosterDetailed', apiUrl],
        queryFn: async () => {
            const response = await fetch(`${apiUrl}/api/player/get-ship-roster-detailed`, {
                method: 'GET',
                credentials: 'include',
            });

            if (!response.ok) {
                throw new Error(`Failed to fetch roster: ${response.statusText}`);
            }
            const data = await response.json();
            console.log("data", data)
            const safeRoster: PlayerRoster =
                Array.isArray(data.data) ? data.data :
                    Array.isArray(data.roster) ? data.roster :
                        Array.isArray(data.data?.roster) ? data.data.roster : [];

            return safeRoster
        },
    });

    const playerRoster = rosterData || [];
    // 1. Create O(1) lookup map of the player roster by playerShipId
    const rosterMap = usePlayerRosterMap(playerRoster);

    //const slots = mockRepairSlots || [];
    // 2. Enrich repair slots with live roster entry data (HP, Max HP formula, limit break count)
    const slots = mockRepairSlots
    useMemo(() => {
        const rawSlots = repairSlotsData || [];
        return rawSlots.map((slot) => {
            if (!slot.playerShipId) return slot;

            const rosterEntry = rosterMap.get(slot.playerShipId);
            if (!rosterEntry) return slot;

            // Calculate max HP matching backend formula: maxHp * (1 + 0.1 * limitBreakCount) + bonusCapHP
            const baseMax = rosterEntry.maxHp ?? 100;
            const lbCount = rosterEntry.limitBreakCount ?? 0;
            const bonusCap = rosterEntry.bonusCapHP ?? 0;
            const calculatedMaxHp = (baseMax * (1 + 0.1 * lbCount)) + bonusCap;

            return {
                ...slot,
                currentHp: rosterEntry.currentHp ?? baseMax,
                maxHp: calculatedMaxHp,
                limitBreakCount: lbCount,
                imageUrl: slot.imageUrl || rosterEntry.imageUrl //|| rosterEntry.shipTemplate?.imageUrl,
            };
        });
    }, [repairSlotsData, rosterMap]);

    // Slot click handler mapping interaction rules
    const handleSlotClick = (slot: RepairDockSlotData) => {
        if (slot.availability === 'locked') return;

        setSelectedDockIndex(slot.dockIndex);

        if (slot.availability === 'repairing' || slot.availability === 'completed') {
            setIsInstantFinishModalOpen(true);
        } else if (slot.availability === 'available') {
            setIsRosterModalOpen(true);
        }
    };



    // Triggered when a ship is selected inside ShipRosterTable
    const handleShipClick = (ship: PlayerRosterEntry) => {
        setSelectedShipForRepair(ship);
        setIsRepairPreviewOpen(true); // Open sliding right overlay preview
    };

    const closeAllPanels = () => {
        setIsRosterModalOpen(false);
        setIsRepairPreviewOpen(false);
        setIsInstantFinishModalOpen(false);
    };

    
    const missingHp = selectedShipForRepair ? Math.max(0, selectedShipForRepair.maxHp - selectedShipForRepair.currentHp) : 0;
    const repairCosts = selectedShipForRepair
        ? calculateRepairCosts(selectedShipForRepair.level, missingHp, selectedShipForRepair.tier ?? 1, selectedShipForRepair.shipType)
        : {};


    // Validate if player has sufficient resources & tokens
    const hasSufficientResources = useMemo(() => {
        if (!selectedShipForRepair) return false;
        if (missingHp <= 0) return false;
        // Check standard resource costs against resources
        for (const [resKey, requiredAmount] of Object.entries(repairCosts)) {
            const available = (resources as Record<string, number>)?.[resKey] ?? 0;
            if (available < (requiredAmount as number)) {
                return false;
            }
        }

        // If instant repair is toggled, ensure player has at least 1 instant_repair token
        if (isInstantRepairToggled) {
            const instantTokens = (resources as Record<string, number>)?.['instant_repair'] ?? 0;
            if (instantTokens < 1) {
                return false;
            }
        }

        return true;
    }, [resources, repairCosts, isInstantRepairToggled, selectedShipForRepair]);
    // Validate instant repair token for the instant-finish modal
    const hasInstantToken = useMemo(() => {
        const instantTokens = (resources as Record<string, number>)?.['instant_repair'] ?? 0;
        return instantTokens >= 1;
    }, [resources]);

    if (isSlotsLoading) {
        return <div style={{ padding: '32px', textAlign: 'center', color: '#888' }}>Loading Repair Bays...</div>;
    }

   return (
        <div className=""
        style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            width: '100%',
            height: '100%',
            minHeight: 0,
            overflow: 'hidden',
            boxSizing: 'border-box',
        }}>
            <h2
                style={{
                    fontSize: '1.25rem',
                    fontWeight: '700',
                    padding: '0.5rem 0',
                    flexShrink: '0',
                    color: 'var(--color-text)',
                }}
            >
                Repair Bay
            </h2>

            {/* Main content layout */}
            <div style={{
                padding: '16px',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
                width: '100%',
                flex: 1,
                overflowY: 'auto',
                boxSizing: 'border-box',
                position: 'relative',
            }}>
                {slots.map((slot) => (
                    <RepairBayShipCard
                        key={`repair-slot-${slot.dockIndex}`}
                        slot={slot}
                        onClick={() => handleSlotClick(slot)}
                    />
                ))}
            </div>

            {/* Instant Finish Modal */}
            {isInstantFinishModalOpen && (
                <ModalBackdrop onClose={() => setIsInstantFinishModalOpen(false)}>
            <InstantFinishRepairModal
                isOpen={isInstantFinishModalOpen}
                hasInstantToken={hasInstantToken}
                isPending={instantFinishMutation.isPending}
                onConfirm={() => {
                    if (selectedDockIndex !== null && hasInstantToken) {
                        instantFinishMutation.mutate({ dockIndex: selectedDockIndex });
                    }
                }}
                onClose={() => setIsInstantFinishModalOpen(false)}
            />
                </ModalBackdrop>
            )}

            {/* Right Sliding Drawer Panel: ShipRosterTable */}
            {isRosterModalOpen && (
                <ModalBackdrop onClose={closeAllPanels} style={{ justifyContent: 'flex-end' }}>
                <div
                    style={{
                        position: 'absolute',
                        top: 0,
                        right: 0,
                        bottom: 0,
                        backgroundColor: 'var(--bg-overlay)',
                        color: 'var(--color-text)',
                        borderLeft: '1px solid var(--border-color)',
                        zIndex: 10,
                        boxShadow: '-4px 0 20px rgba(0,0,0,0.2)',
                        display: 'flex',
                        flexDirection: 'column',
                        padding: '24px',
                        boxSizing: 'border-box',
                        overflowY: 'auto',
                    }}
                    onClick={(e) => e.stopPropagation()}
                >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                        <h3 style={{ margin: 0, fontSize: '1.2rem', color: 'var(--color-text)' }}>Select Ship to Repair</h3>
                    </div>

                    <div style={{ flex: 1, overflowY: 'auto' }}>
                        <ShipRosterTable
                            roster={rosterData || []}
                            onShipClick={handleShipClick}
                        />
                    </div>
                </div>
                </ModalBackdrop>
            )}

            {/* Sliding Right Overlay: Repair Preview & Configuration */}
            {isRepairPreviewOpen && selectedShipForRepair && (
                <ModalBackdrop onClose={() => setIsRepairPreviewOpen(false)} style={{ justifyContent: 'flex-end' }}>
                <RepairPreviewModal
                    isOpen={isRepairPreviewOpen}
                    selectedShipForRepair={selectedShipForRepair}
                    selectedShipImageError={selectedShipImageError}
                    setSelectedShipImageError={setSelectedShipImageError}
                    repairCosts={repairCosts}
                    isInstantRepairToggled={isInstantRepairToggled}
                    setIsInstantRepairToggled={setIsInstantRepairToggled}
                    hasSufficientResources={hasSufficientResources}
                    isPending={repairShipMutation.isPending}
                    onConfirm={() => {
                        if (selectedDockIndex !== null && selectedShipForRepair && hasSufficientResources) {
                            repairShipMutation.mutate({
                                playerShipId: selectedShipForRepair.playerShipId,
                                dockIndex: selectedDockIndex,
                                instantRepair: isInstantRepairToggled,
                            });
                        }
                    }}
                onClose={() => setIsRepairPreviewOpen(false)}
            />
                </ModalBackdrop>
            )}
        </div>
    );
};
