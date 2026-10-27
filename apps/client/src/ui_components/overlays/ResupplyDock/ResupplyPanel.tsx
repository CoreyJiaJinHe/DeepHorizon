import { calculateAirplaneResupplyCosts, type FleetConfig, type PlayerRoster, type PlayerRosterEntry, type ResupplyTypes } from "@deephorizon/shared";
import { useQueryClient, useQuery, useMutation } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useGameInventoryData } from "../../../context/InventoryDataContext";
import { fetchPlayerEquipmentRoster } from "../../../hooks/useEquipmentRoster";
import { HorizontalFleetSelectorWheel } from "../../shared_components/HorizontalFleetSelectorWheel";

import AmmoIcon from '@assets/icons/ammo.png';
import FuelIcon from '@assets/icons/fuel.png';
import { ResourceMeterBar } from "../../shared_components/ResourceMeterBar";
import { StarRating } from "../../shared_components/StarRatingComponent";

interface ResupplyDockProps {
    apiUrl: string;
}

const SLOT_COUNT = 6;

// --- Components for missing UI elements ---
const ShipResupplyCard: React.FC<{
    shipData: PlayerRosterEntry | null;
    isSelected: boolean;
    onSelect: () => void;
}> = ({ shipData, isSelected, onSelect }) => {
    const isOccupied = shipData != null;
    const [imageError, setImageError] = useState(false);
    // Check for whether current equals total (assume false if not provided)
    const isFullResupply = (isOccupied &&
        (shipData.currentAmmo ?? 0) >= (shipData.totalAmmo ?? 100) &&
        (shipData.currentFuel ?? 0) >= (shipData.totalFuel ?? 100))

    return (
        <div
            onClick={() => isOccupied && !isFullResupply && onSelect()}
            style={{
                height: '110px',
                width: '100%',
                marginBottom: '8px',
                display: 'flex',
                alignItems: 'center',
                borderRadius: '8px',
                overflow: 'hidden',
                boxSizing: 'border-box',
                cursor: isOccupied && !isFullResupply ? 'pointer' : 'default',
                opacity: isFullResupply ? 0.6 : 1,
                border: isSelected ? '2px solid #3b82f6' : '1px solid var(--border-color, #cbd5e1)',
                backgroundColor: 'var(--bg-surface, #ffffff)',
                padding: '8px',
                gap: '12px',
                transition: 'all 0.15s ease-in-out',
            }}
        >
            {isOccupied ? (
                <>
                    {/* Ship Thumbnail Image Container */}
                    <div
                        style={{
                            width: '300px',
                            height: '100%',
                            position: 'relative',
                            borderRadius: '6px',
                            overflow: 'hidden',
                            backgroundColor: 'var(--bg-main, white)',
                            border: '1px solid var(--modal-backdrop-bg, black)',
                            boxSizing: 'border-box',
                            flexShrink: 0,
                        }}
                    >
                        {shipData?.imageUrl && !imageError ? (
                            <>
                                <img
                                    key={shipData.imageUrl}
                                    src={shipData.imageUrl}
                                    alt={shipData.name ?? 'Ship'}
                                    onError={() => setImageError(true)}
                                    style={{
                                        position: 'absolute',
                                        top: 0,
                                        left: 0,
                                        width: '100%',
                                        height: '100%',
                                        objectFit: 'cover',
                                        objectPosition: 'top center',
                                    }}
                                />
                                {/* Bottom Gradient Overlay */}
                                <div
                                    style={{
                                        position: 'absolute',
                                        bottom: 0,
                                        left: 0,
                                        right: 0,
                                        height: '35%',
                                        background: 'linear-gradient(to top, var(--modal-dialog-text, rgba(15, 23, 42, 0.85)) 0%, transparent 100%)',
                                        pointerEvents: 'none',
                                    }}
                                />
                            </>
                        ) : (
                            /* Full-Bleed Fallback Placeholder (Replaces 'null') */
                            <div
                                style={{
                                    position: 'absolute',
                                    top: 0,
                                    left: 0,
                                    width: '100%',
                                    height: '100%',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    backgroundColor: 'rgba(15, 23, 42, 0.6)',
                                    backgroundImage: 'radial-gradient(var(--modal-dialog-text, rgba(255, 255, 255, 0.08)) 1px, transparent 1px)',
                                    backgroundSize: '12px 12px',
                                    color: 'var(--modal-dialog-text, #64748b)',
                                }}
                            >
                                <span style={{ fontSize: '1rem', fontWeight: '500', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                    No Art
                                </span>
                            </div>
                        )}
                    </div>

                    {/* Ship Info & Resource Layout */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flex: 1, height: '100%' }}>
                        {/* Left Side: Name/Level and Limit Break */}
                        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '4px' }}>
                            <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
                                <span style={{ fontWeight: 'bold', fontSize: '1rem', color: 'var(--color-text)' }}>{shipData.name}</span>
                                <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>Lv. {shipData.level}</span>
                            </div>
                            <div style={{ fontSize: '1rem', color: 'var(--color-text-muted)' }}>
                                <StarRating rating={5} />
                            </div>
                        </div>

                        {/* Right Side: Fuel and Ammo Representation */}
                        <div style={{ fontSize: '1rem', display: 'flex', flexDirection: 'row', 
                            width:'40%', height:'90%',
                            gap: '20px', color: 'var(--color-text)', alignItems: 'center'}}>
                            {/* Fuel Meter */}
                            <ResourceMeterBar
                                label="Fuel"
                                icon={<img src={FuelIcon} alt="Fuel" style={{width:'100%', height:'100%'}}/>}
                                current={shipData.currentFuel}
                                showValues={false}
                                total={shipData.totalFuel}
                                height={'100%'}
                            />
    
                            {/* Ammo Meter */}
                            <ResourceMeterBar
                                label="Ammo"
                                icon={<img src={AmmoIcon} alt="Ammo" style={{width:'100%', height:'100%'}}/>}
                                current={shipData.currentAmmo}
                                showValues={false}
                                total={shipData.totalAmmo}
                                height={'100%'}
                            />
                        </div>
                    </div>
                </>
            ) : (
                <div style={{
                    color: 'var(--color-text-muted)',
                    fontSize: '1rem',
                    fontStyle: 'italic',
                    border: '1px dashed var(--border-color)',
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: '6px',
                }}>
                    Empty Slot
                </div>
            )}
        </div>
    );
};

export const ResupplyDock: React.FC<ResupplyDockProps> = ({ apiUrl }) => {
    const queryClient = useQueryClient();
    const {
        resources,
        fetchResources,
        isRareEarthsUnlocked,
    } = useGameInventoryData();

    // --- Local UI State ---
    const [currentFleetIndex, setCurrentFleetIndex] = useState<number>(0);
    const [selectedShipIds, setSelectedShipIds] = useState<number[]>([]);
    const [showAlternateRosterView, setShowAlternateRosterView] = useState<boolean>(false);
    console.log("rareEarths Flag", isRareEarthsUnlocked)
    // Fetch Fleets and Player Roster Data via TanStack Query
    const {
        data: fleetsData,
        isPending: isFleetsLoading,
        isFetching: isFleetsFetching,
    } = useQuery({
        queryKey: ['playerFleetsData', apiUrl],
        queryFn: async () => {
            const response = await fetch(`${apiUrl}/api/player/get-player-allowed-fleets`, {
                method: 'GET',
                credentials: 'include',
            });

            if (!response.ok) {
                throw new Error(`Failed to fetch ships: ${response.statusText}`);
            }

            const data = await response.json();
            if (data?.success) {
                const safeFleets: FleetConfig[] = Array.isArray(data.data?.fleets)
                    ? data.data.fleets
                    : Array.isArray(data.fleets)
                        ? data.fleets
                        : [];

                const safeRoster: PlayerRoster = Array.isArray(data.data?.roster)
                    ? data.data.roster
                    : Array.isArray(data.roster)
                        ? data.roster
                        : [];

                return { fleets: safeFleets, roster: safeRoster };
            } else {
                throw new Error(data?.message || 'Invalid API response format');
            }
        },
    });

    // --- Derived State ---
    const fleets = fleetsData?.fleets || [];
    const playerRoster = fleetsData?.roster || [];
    const activeFleet = fleets[currentFleetIndex];

    const rosterMap = useMemo(() => {
        const map = new Map<number, PlayerRosterEntry>();
        playerRoster.forEach((ship) => {
            if (ship?.playerShipId) {
                map.set(ship.playerShipId, ship);
            }
        });
        return map;
    }, [playerRoster]);

    const normalizedSlots: (PlayerRosterEntry | null)[] = useMemo(() => {
        const rawSlots = activeFleet?.slots || [];
        return Array.from(
            { length: SLOT_COUNT },
            (_, i) => {
                const slotEntry = rawSlots[i];
                if (!slotEntry) return null;

                const shipId = typeof slotEntry === 'object' && 'playerShipId' in slotEntry
                    ? slotEntry.playerShipId
                    : (typeof slotEntry === 'number' ? slotEntry : null);

                if (shipId === null) return null;
                return rosterMap.get(shipId) || (slotEntry as PlayerRosterEntry);
            }
        );
    }, [activeFleet, rosterMap]);

    const { data: unlockedFleetCount = 1 } = useQuery({
        queryKey: ['playerFleetSlots', apiUrl],
        queryFn: async () => {
            const response = await fetch(`${apiUrl}/api/player/get-player-fleet-slots`, {
                method: 'GET',
                credentials: 'include',
            });

            if (!response.ok) {
                throw new Error(`Failed to fetch fleet slot data: ${response.statusText}`);
            }

            const data = await response.json();
            if (data?.success) {
                return data.data as number;
            } else {
                throw new Error(data?.message || 'Invalid API response format');
            }
        },
    });

    // Toggle Selection for individual ship cards
    const handleToggleSelectShip = (ship: PlayerRosterEntry) => {
        if (!ship.playerShipId) return;
        setSelectedShipIds((prev) =>
            prev.includes(ship.playerShipId!)
                ? prev.filter((id) => id !== ship.playerShipId)
                : [...prev, ship.playerShipId!]
        );
    };

    // Select All eligible ships (whose ammo/fuel are not full)
    const handleSelectAllToggle = () => {
        const eligibleShipIds = normalizedSlots
            .filter((ship): ship is PlayerRosterEntry => {
                if (!ship) return false;
                const isFull = (ship.currentAmmo ?? 0) >= (ship.totalAmmo ?? 100) &&
                    (ship.currentFuel ?? 0) >= (ship.totalFuel ?? 100);
                return !isFull;
            })
            .map((ship) => ship.playerShipId!)
            .filter((id): id is number => id !== undefined);

        const allSelected = eligibleShipIds.every((id) => selectedShipIds.includes(id));
        if (allSelected) {
            setSelectedShipIds([]);
        } else {
            setSelectedShipIds(eligibleShipIds);
        }
    };

    const handleSelectFleet = (fleetNum: number) => {
        const newFleetIndex = fleetNum - 1;

        // If fleetNum exceeds unlocked fleets, trigger alternate list view stub UI
        if (fleetNum > unlockedFleetCount) {
            setShowAlternateRosterView(true);
            return;
        }

        setShowAlternateRosterView(false);
        setCurrentFleetIndex(newFleetIndex);
        setSelectedShipIds([]); // Reset selections on fleet change
    };

    const resupplyMutation = useMutation({
        mutationFn: async (resupplyTypesInput: string | (ResupplyTypes[])) => {
            const resupplyType = Array.isArray(resupplyTypesInput) ? resupplyTypesInput : [resupplyTypesInput];

            const response = await fetch(`${apiUrl}/api/player/resupply`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({
                    targetPlayerShipIds: selectedShipIds,
                    resupplyType,
                }),
            });

            const data = await response.json();
            if (!response.ok || !data?.success) {
                throw new Error(data?.message || 'Failed to process resupply request');
            }

            return data;
        },
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['playerFleetsData'] }),
                fetchResources(),
            ]);
            setSelectedShipIds([]);
        },
    });

    // --- Derived Resource Preview Calculation ---
    const resourcePreview = useMemo(() => {
        let fuelCost = 0;
        let ammoCost = 0;
        let bauxiteCost = 0;
        let rareEarthsCost = 0;

        selectedShipIds.forEach((shipId) => {
            const ship = rosterMap.get(shipId);
            if (ship) {
                // Calculate missing fuel and ammo (max minus current)
                const missingFuel = Math.max(0, (ship.totalFuel ?? ship.totalFuel ?? 0) - (ship.currentFuel ?? 0));
                const missingAmmo = Math.max(0, (ship.totalAmmo ?? ship.totalAmmo ?? 0) - (ship.currentAmmo ?? 0));

                fuelCost += missingFuel;
                ammoCost += missingAmmo;

                const airCosts = calculateAirplaneResupplyCosts({maxAirplaneCount: ship.maxAirplaneCount, currentAirplaneCount: ship.currentAirplaneCount, shipType: ship.shipType});

                bauxiteCost += airCosts.bauxite;
                rareEarthsCost += airCosts.rareEarths;
            }
        });

        return {
            fuel: fuelCost,
            ammo: ammoCost,
            bauxite: bauxiteCost,
            rareEarths: rareEarthsCost,
        };
    }, [selectedShipIds, rosterMap]);


    const [hoveredAction, setHoveredAction] = useState<string | null>(null);
    const isLackingResources = (actionType: 'fuel' | 'ammo' | 'aircraft' | 'general') => {
        // If nothing is selected, we aren't lacking anything actionable
        if (selectedShipIds.length === 0) return false;

        if (actionType === 'fuel' && resourcePreview.fuel > (resources.fuel ?? 0)) return true;
        if (actionType === 'ammo' && resourcePreview.ammo > (resources.ammo ?? 0)) return true;
        if (actionType === 'aircraft') {
            if (resourcePreview.bauxite > (resources.bauxite ?? 0)) return true;
            if (resourcePreview.rareEarths > (resources.rare_earths ?? 0)) return true;
        }
        if (actionType === 'general') {
            if (resourcePreview.fuel > (resources.fuel ?? 0)) return true;
            if (resourcePreview.ammo > (resources.ammo ?? 0)) return true;
        }
        return false;
    };

    const getMissingDetails = (actionType: 'fuel' | 'ammo' | 'aircraft' | 'general') => {
        const missing: string[] = [];

        if (actionType === 'fuel' || actionType === 'general') {
            const diff = resourcePreview.fuel - (resources.fuel ?? 0);
            if (diff > 0) missing.push(`${diff.toLocaleString()} Fuel`);
        }
        if (actionType === 'ammo' || actionType === 'general') {
            const diff = resourcePreview.ammo - (resources.ammo ?? 0);
            if (diff > 0) missing.push(`${diff.toLocaleString()} Ammo`);
        }
        if (actionType === 'aircraft') {
            const bauxiteDiff = resourcePreview.bauxite - (resources.bauxite ?? 0);
            if (bauxiteDiff > 0) missing.push(`${bauxiteDiff.toLocaleString()} Bauxite`);

            const rareDiff = resourcePreview.rareEarths - (resources.rare_earths ?? 0);
            if (rareDiff > 0) missing.push(`${rareDiff.toLocaleString()} Rare Earths`);
        }

        return missing.join(', ');
    };
    // Check if at least one selected ship actually needs airplane replenishment
    const hasEligibleAircraftShips = useMemo(() => {
        if (selectedShipIds.length === 0) return false;

        return selectedShipIds.some((shipId) => {
            const ship = rosterMap.get(shipId);
            if (!ship) return false;

            const maxAir = ship.maxAirplaneCount ?? 0;
            const currentAir = ship.currentAirplaneCount ?? 0;

            // Eligible if max capacity exists and current is less than max
            return maxAir > 0 && currentAir < maxAir;
        });
    }, [selectedShipIds, rosterMap]);


    const currentHoverLacking = hoveredAction ? isLackingResources(hoveredAction as any) : false;

    if (isFleetsLoading) {
        return <div style={{ padding: '32px', textAlign: 'center', color: '#888' }}>Loading Resupply Dock...</div>;
    }

    return (
        <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            width: '100%',
            height: '100%',
            minHeight: 0,
            overflow: 'hidden',
            boxSizing: 'border-box',
        }}>
            {/* Main content 70-30 split layout */}
            <div style={{
                padding: '16px',
                display: 'flex',
                flexDirection: 'row',
                gap: '16px',
                width: '100%',
                flex: 1,
                minHeight: 0,
                overflow: 'hidden',
                boxSizing: 'border-box',
            }}>
                {/* Left Column (~70%): Fleet Selector Wheel, Select All button & 6 Ship Cards or Alternate Stub View */}
                <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    width: '70%',
                    flexShrink: 0,
                    gap: '12px',
                    height: '100%',
                    boxSizing: 'border-box',
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        {/* Hollow button to select all current eligible ship cards */}
                        <button
                            onClick={handleSelectAllToggle}
                            style={{
                                width: '28px',
                                height: '28px',
                                borderRadius: '4px',
                                border: '2px solid var(--color-text, #0f172a)',
                                backgroundColor: 'transparent',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                outline: 'none',
                            }}
                            title="Select All Eligible Ships"
                        />
                        <HorizontalFleetSelectorWheel
                            selectedFleet={showAlternateRosterView ? unlockedFleetCount + 1 : currentFleetIndex + 1}
                            unlockedCount={unlockedFleetCount}
                            allowAlternateView={true}
                            onSelectFleet={handleSelectFleet}
                        />
                    </div>

                    {showAlternateRosterView ? (
                        /* Alternate List View Stub UI (Resembles shipRosterTable placeholder) */
                        <div style={{
                            display: 'flex',
                            flexDirection: 'column',
                            flex: 1,
                            backgroundColor: 'var(--bg-surface, #ffffff)',
                            borderRadius: '8px',
                            border: '1px dashed var(--border-color, #cbd5e1)',
                            padding: '16px',
                            gap: '12px',
                            boxSizing: 'border-box',
                        }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ fontWeight: 'bold', fontSize: '0.95rem', color: 'var(--color-text)' }}>
                                    All Ships Roster View Stub
                                </span>
                                <button
                                    onClick={() => setShowAlternateRosterView(false)}
                                    style={{
                                        padding: '4px 10px',
                                        fontSize: '0.75rem',
                                        borderRadius: '4px',
                                        border: '1px solid var(--border-color)',
                                        backgroundColor: 'var(--input-bg)',
                                        cursor: 'pointer',
                                    }}
                                >
                                    Back to Active Fleets
                                </button>
                            </div>
                            <div style={{
                                flex: 1,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: 'var(--color-text-muted)',
                                fontStyle: 'italic',
                                fontSize: '0.85rem',
                                border: '1px solid var(--border-color)',
                                borderRadius: '6px',
                                backgroundColor: 'var(--input-bg, #f8fafc)',
                            }}>
                                [Placeholder Stub: shipRosterTable-like layout]
                            </div>
                        </div>
                    ) : (
                        /* Vertical slots container for the 6 ship cards */
                        <div style={{
                            display: 'flex',
                            flexDirection: 'column',
                            overflowY: 'auto',
                            flex: 1,
                            paddingRight: '4px',
                        }}>
                            {normalizedSlots.map((shipData, index) => {
                                const isSelected = shipData?.playerShipId ? selectedShipIds.includes(shipData.playerShipId) : false;
                                return (
                                    <ShipResupplyCard
                                        key={shipData?.playerShipId ?? `empty-slot-${index}`}
                                        shipData={shipData}
                                        isSelected={isSelected}
                                        onSelect={() => shipData && handleToggleSelectShip(shipData)}
                                    />
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Right Column (~30%): Resupply Resource Consumption Preview (2x2 Grid) */}
                {/* Right Column (~30%): Resupply Resource Consumption Preview (2x2 Grid) */}
                <div style={{
                    flex: 1,
                    minWidth: 0,
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    backgroundColor: 'var(--bg-surface, #f8fafc)',
                    border: '1px solid var(--border-color, #cbd5e1)',
                    borderRadius: '12px',
                    padding: '16px',
                    boxSizing: 'border-box',
                    gap: '16px',
                }}>
                    <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: '700', color: 'var(--color-text)' }}>
                        Resource Consumption Preview
                    </h3>
                    {/* Parent Wrapper for the 2x2 Grid + Overlay */}
                    <div style={{ position: 'relative', flex: 1, display: 'flex', flexDirection: 'column' }}>
                        {currentHoverLacking && (
                            <div style={{
                                position: 'absolute',
                                inset: 0,
                                backgroundColor: 'rgba(15, 23, 42, 0.75)',
                                backdropFilter: 'blur(2px)',
                                borderRadius: '8px',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                zIndex: 10,
                                color: '#fff',
                                fontWeight: 'bold',
                                fontSize: '1rem',
                                textAlign: 'center',
                                gap: '6px',
                            }}>
                                <span> Insufficient resources for this resupply action! </span>
                                <span style={{ fontSize: '1rem', fontWeight: 'normal', color: '#cbd5e1' }}>
                                    Missing: {getMissingDetails(hoveredAction as any)}
                                </span>
                            </div>
                        )}
                        {/* 2x2 Grid for Fuel, Ammo, Bauxite, Rare Earths */}
                        <div style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(2, 1fr)',
                            gridTemplateRows: 'repeat(2, 1fr)',
                            gap: '12px',
                            flex: 1,
                        }}>
                            {/* Fuel Shelf */}
                            <div style={{ backgroundColor: 'var(--input-bg)', padding: '12px', borderRadius: '8px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', position: 'relative', overflow: 'hidden' }}>
                                <div style={{ display: 'flex', flexDirection: 'column' }}>
                                    <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>Fuel</span>
                                    <span style={{ fontSize: '1.1rem', fontWeight: 'bold', color: 'var(--color-text)' }}>{resourcePreview.fuel.toLocaleString()}</span>
                                </div>
                                <div style={{ height: '24px', position: 'relative', display: 'flex', alignItems: 'flex-end', overflow: 'hidden' }}>
                                    {/* Stacking resource icons will render here when preview value > 0 */}
                                </div>
                            </div>

                            {/* Ammo Shelf */}
                            <div style={{ backgroundColor: 'var(--input-bg)', padding: '12px', borderRadius: '8px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', position: 'relative', overflow: 'hidden' }}>
                                <div style={{ display: 'flex', flexDirection: 'column' }}>
                                    <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>Ammo</span>
                                    <span style={{ fontSize: '1.1rem', fontWeight: 'bold', color: 'var(--color-text)' }}>{resourcePreview.ammo.toLocaleString()}</span>
                                </div>
                                <div style={{ height: '24px', position: 'relative', display: 'flex', alignItems: 'flex-end', overflow: 'hidden' }}>
                                    {/* Stacking resource icons will render here when preview value > 0 */}
                                </div>
                            </div>

                            {/* Bauxite Shelf */}
                            <div style={{ backgroundColor: 'var(--input-bg)', padding: '12px', borderRadius: '8px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', position: 'relative', overflow: 'hidden' }}>
                                <div style={{ display: 'flex', flexDirection: 'column' }}>
                                    <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>Bauxite</span>
                                    <span style={{ fontSize: '1.1rem', fontWeight: 'bold', color: 'var(--color-text)' }}>{resourcePreview.bauxite.toLocaleString()}</span>
                                </div>
                                <div style={{ height: '24px', position: 'relative', display: 'flex', alignItems: 'flex-end', overflow: 'hidden' }}>
                                    {/* Stacking resource icons will render here when preview value > 0 */}
                                </div>
                            </div>

                            {/* Rare Earths Shelf */}
                            {isRareEarthsUnlocked && (
                                <div style={{ backgroundColor: 'var(--input-bg)', padding: '12px', borderRadius: '8px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', position: 'relative', overflow: 'hidden' }}>
                                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                                        <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>Rare Earths</span>
                                        <span style={{ fontSize: '1.1rem', fontWeight: 'bold', color: 'var(--color-text)' }}>{resourcePreview.rareEarths.toLocaleString()}</span>
                                    </div>
                                    <div style={{ height: '24px', position: 'relative', display: 'flex', alignItems: 'flex-end', overflow: 'hidden' }}>
                                        {/* Stacking resource icons will render here when preview value > 0 */}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                    {/* Replenish Airplanes Button */}
                    <button
                        disabled={
                            selectedShipIds.length === 0 || 
                            !hasEligibleAircraftShips || 
                            resupplyMutation.isPending || 
                            isLackingResources('aircraft')
                        }
                        onMouseEnter={() => setHoveredAction('aircraft')}
                        onMouseLeave={() => setHoveredAction(null)}
                        onClick={() => resupplyMutation.mutate('aircraft')}
                        style={{
                            padding: '12px',
                            backgroundColor: (selectedShipIds.length > 0 && hasEligibleAircraftShips && !isLackingResources('aircraft')) 
                            ? 'var(--accent-color, #3b82f6)' 
                            : 'var(--color-text-muted)',
                            color: '#fff',
                            border: 'none',
                            borderRadius: '8px',
                            fontWeight: 'bold',
                            cursor: (selectedShipIds.length > 0 && hasEligibleAircraftShips && !isLackingResources('aircraft')) 
                                ? 'pointer' 
                                : 'not-allowed',
                            }}
                    >
                        {resupplyMutation.isPending ? 'Resupplying...' : 'Replenish Aircraft'}
                    </button>

                    {/* Conjoined Action Buttons */}
                    <div style={{ display: 'flex', width: '100%' }}>
                        {/* Left Button: Fuel Only */}
                        <button
                            disabled={selectedShipIds.length === 0 || resupplyMutation.isPending || isLackingResources('fuel')}
                            onMouseEnter={() => setHoveredAction('fuel')}
                            onMouseLeave={() => setHoveredAction(null)}
                            onClick={() => resupplyMutation.mutate('fuel')}
                            style={{
                                flex: '0 0 44px',
                                height: '44px',
                                backgroundColor: (selectedShipIds.length > 0 && !isLackingResources('fuel')) ? 'var(--accent-color, #3b82f6)' : 'var(--color-text-muted)',
                                color: 'var(--color-text)',
                                border: '1px solid var(--border-color)',
                                borderTopLeftRadius: '8px',
                                borderBottomLeftRadius: '8px',
                                borderRight: 'none',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: (selectedShipIds.length > 0 && !isLackingResources('fuel')) ? 'pointer' : 'not-allowed',
                            }}
                            title="Resupply Fuel Only"
                        >
                            <img src={FuelIcon} alt="Fuel" style={{ width: '64px' }} />
                        </button>

                        {/* Middle Button: General Resupply */}
                        <button
                            disabled={selectedShipIds.length === 0 || resupplyMutation.isPending || isLackingResources('general')}
                            onMouseEnter={() => setHoveredAction('general')}
                            onMouseLeave={() => setHoveredAction(null)}
                            onClick={() => resupplyMutation.mutate(['fuel', 'ammo', 'aircraft'])}
                            style={{
                                flex: 1,
                                height: '44px',
                                backgroundColor: (selectedShipIds.length > 0 && !isLackingResources('general')) ? 'var(--accent-color, #3b82f6)' : 'var(--color-text-muted)',
                                color: '#fff',
                                border: '1px solid var(--border-color)',
                                borderRadius: '0',
                                borderRight: 'none',
                                fontWeight: 'bold',
                                cursor: (selectedShipIds.length > 0 && !isLackingResources('general')) ? 'pointer' : 'not-allowed',
                            }}
                        >
                            {resupplyMutation.isPending ? 'Resupplying...' : 'Resupply'}
                        </button>

                        {/* Right Button: Ammo Only */}
                        <button
                            disabled={selectedShipIds.length === 0 || resupplyMutation.isPending || isLackingResources('ammo')}
                            onMouseEnter={() => setHoveredAction('ammo')}
                            onMouseLeave={() => setHoveredAction(null)}
                            onClick={() => resupplyMutation.mutate('ammo')}
                            style={{
                                flex: '0 0 44px',
                                height: '44px',
                                backgroundColor: (selectedShipIds.length > 0 && !isLackingResources('ammo')) ? 'var(--accent-color, #3b82f6)' : 'var(--color-text-muted)',
                                color: 'var(--color-text)',
                                border: '1px solid var(--border-color)',
                                borderTopRightRadius: '8px',
                                borderBottomRightRadius: '8px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: (selectedShipIds.length > 0 && !isLackingResources('ammo')) ? 'pointer' : 'not-allowed',
                            }}
                            title="Resupply Ammo Only"
                        >
                            <img src={AmmoIcon} alt="Ammo" style={{ width: '64px' }} />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};