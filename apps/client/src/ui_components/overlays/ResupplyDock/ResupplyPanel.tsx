import { calculateAircraftResupplyCosts, SHIP_TYPE_MAP, type PlayerRoster, type PlayerRosterEntry, type ResupplyTypes } from "@deephorizon/shared";
import { useQueryClient, useMutation } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useGameInventoryData } from "../../../context/InventoryDataContext";
import { HorizontalFleetSelectorWheel } from "../../shared_components/HorizontalFleetSelectorWheel";

import AmmoIcon from '@assets/icons/ammo.png';
import FuelIcon from '@assets/icons/fuel.png';
import { FlatResourceMeterBar, ResourceMeterBar } from "../../shared_components/ResourceMeterBar";
import { StarRating } from "../../shared_components/StarRatingComponent";
import { usePlayerFleets } from "../../../hooks/usePlayerFleets";
import { usePlayerFleetSlots } from "../../../hooks/usePlayerFleetSlots";
import { ShipImageContainer } from "../../shared_components/ShipImageContainer";
import { usePlayerRosterMap } from "../../../hooks/usePlayerRosterMap";
import { useNormalizedFleetSlots } from "../../../hooks/useNormalizedFleetSlots";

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
                border: isSelected
                    ? '2px solid #3b82f6'
                    : isOccupied
                        ? '1px solid var(--border-color, #cbd5e1)'
                        : '1px dashed var(--border-color, #cbd5e1)',
                backgroundColor: 'var(--bg-surface, #ffffff)',
                padding: '8px',
                gap: '12px',
                transition: 'all 0.15s ease-in-out',
            }}
        >
            {isOccupied ? (
                <>
                    {/* Ship Thumbnail Image Container */}
                    <ShipImageContainer
                        imageUrl={shipData?.imageUrl}
                        alt={shipData?.name ?? 'Ship'}
                        style={{
                            width: '300px',
                            height: '100%',
                            flexShrink: 0,
                        }}
                    />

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
                        <div style={{
                            fontSize: '1rem', display: 'flex', flexDirection: 'row',
                            width: '40%', height: '90%',
                            gap: '20px', color: 'var(--color-text)', alignItems: 'center'
                        }}>
                            {/* Fuel Meter */}
                            <ResourceMeterBar
                                label="Fuel"
                                icon={<img src={FuelIcon} alt="Fuel" style={{ width: '100%', height: '100%' }} />}
                                current={shipData.currentFuel}
                                showValues={false}
                                total={shipData.totalFuel}
                                height={'100%'}
                            />

                            {/* Ammo Meter */}
                            <ResourceMeterBar
                                label="Ammo"
                                icon={<img src={AmmoIcon} alt="Ammo" style={{ width: '100%', height: '100%' }} />}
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
    // Fetch Fleets and Player Roster Data via TanStack Query hook
    const {
        data: fleetsData,
        isPending: isFleetsLoading,
        isFetching: isFleetsFetching,
        error: fetchError,
    } = usePlayerFleets({ apiUrl });

    // --- Derived State ---
    const fleets = useMemo(
        () => (Array.isArray(fleetsData?.fleets) ? fleetsData.fleets : []),
        [fleetsData?.fleets]
    );
    const playerRoster = useMemo(
        () => (Array.isArray(fleetsData?.roster) ? fleetsData.roster : []),
        [fleetsData?.roster]
    );

    const safeFleetIndex = Math.min(currentFleetIndex, Math.max(0, fleets.length - 1));
    const activeFleet = fleets[safeFleetIndex];

    const rosterMap = usePlayerRosterMap(playerRoster);
    const normalizedSlots = useNormalizedFleetSlots(activeFleet, rosterMap);

    // Fetch Unlocked Fleet Slot Count via TanStack Query hook
    const { data: unlockedFleetCount = 1 } = usePlayerFleetSlots({ apiUrl });

    // --- Alternate Roster Derived Data ---
    // 1. Gather all ship IDs currently assigned across ALL fleets to exclude them
    const assignedShipIds = useMemo(() => {
        const ids = new Set<number>();
        fleets.forEach((fleet) => {
            fleet?.slots?.forEach((slot) => {
                if (slot?.playerShipId) {
                    ids.add(Number(slot.playerShipId));
                }
            });
        });
        return ids;
    }, [fleets]);

    // 2. Filter roster for alternate view (unassigned ships only)
    const alternateRoster = useMemo(() => {
        if (!Array.isArray(playerRoster)) return [];
        return playerRoster.filter((ship) => !assignedShipIds.has(ship.playerShipId));
    }, [playerRoster, assignedShipIds]);

    // 3. Automatically calculate disabled IDs for ships that are already fully supplied (fuel and ammo full)
    const disabledRosterShipIds = useMemo(() => {
        return alternateRoster
            .filter((ship) => {
                const isFuelFull = (ship.currentFuel ?? 0) >= (ship.totalFuel ?? 100);
                const isAmmoFull = (ship.currentAmmo ?? 0) >= (ship.totalAmmo ?? 100);
                return isFuelFull && isAmmoFull;
            })
            .map((ship) => ship.playerShipId);
    }, [alternateRoster]);

    const selectedShipIdSet = useMemo(() => new Set(selectedShipIds), [selectedShipIds]);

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
        const targetSlots = showAlternateRosterView ? alternateRoster : normalizedSlots;
        const eligibleShipIds = targetSlots
            .filter((ship): ship is PlayerRosterEntry => {
                if (!ship) return false;
                return (ship.currentAmmo ?? 0) < (ship.totalAmmo ?? 100) ||
                    (ship.currentFuel ?? 0) < (ship.totalFuel ?? 100);
            })
            .map((ship) => ship.playerShipId!)
            .filter((id): id is number => id !== undefined);

        const allSelected = eligibleShipIds.every((id) => selectedShipIdSet.has(id));
        setSelectedShipIds(allSelected ? [] : eligibleShipIds);
    };

    const handleSelectFleet = (fleetNum: number) => {
        const newFleetIndex = fleetNum - 1;

        // If fleetNum exceeds unlocked fleets, trigger alternate list view stub UI
        if (fleetNum > unlockedFleetCount) {
            setSelectedShipIds([]);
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
    const { resourcePreview, hasEligibleAircraftShips } = useMemo(() => {
        let fuelCost = 0;
        let ammoCost = 0;
        let bauxiteCost = 0;
        let rareEarthsCost = 0;
        let eligibleAircraft = false;

        selectedShipIds.forEach((shipId) => {
            const ship = rosterMap.get(shipId);
            if (ship) {
                // Calculate missing fuel and ammo (max minus current)
                const missingFuel = Math.max(0, (ship.totalFuel ?? 0) - (ship.currentFuel ?? 0));
                const missingAmmo = Math.max(0, (ship.totalAmmo ?? 0) - (ship.currentAmmo ?? 0));

                fuelCost += missingFuel;
                ammoCost += missingAmmo;

                const maxAir = ship.maxAircraftCount ?? 0;
                const currentAir = ship.currentAircraftCount ?? 0;
                if (maxAir > 0 && currentAir < maxAir) {
                    eligibleAircraft = true;
                }

                const airCosts = calculateAircraftResupplyCosts({
                    maxAircraftCount: ship.maxAircraftCount,
                    currentAircraftCount: ship.currentAircraftCount,
                    shipType: ship.shipType,
                });

                bauxiteCost += airCosts.bauxite;
                rareEarthsCost += airCosts.rareEarths;
            }
        });

        return {
            resourcePreview: {
                fuel: fuelCost,
                ammo: ammoCost,
                bauxite: bauxiteCost,
                rareEarths: rareEarthsCost,
            },
            hasEligibleAircraftShips: eligibleAircraft,
        };
    }, [selectedShipIds, rosterMap]);

    type ResupplyActionType = 'fuel' | 'ammo' | 'aircraft' | 'general';

    const [hoveredAction, setHoveredAction] = useState<ResupplyActionType | null>(null);
    const isLackingResources = (actionType: ResupplyActionType) => {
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

    const getMissingDetails = (actionType: ResupplyActionType) => {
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

    const currentHoverLacking = hoveredAction ? isLackingResources(hoveredAction) : false;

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
                <div
                    onWheel={(e) => {
                        if (e.deltaY === 0) return;

                        const currentSelectedFleetNum = showAlternateRosterView ? unlockedFleetCount + 1 : currentFleetIndex + 1;
                        const maxFleetNum = unlockedFleetCount + 1;

                        const direction = e.deltaY > 0 ? 1 : -1;
                        const nextFleetNum = currentSelectedFleetNum + direction;

                        if (nextFleetNum >= 1 && nextFleetNum <= maxFleetNum) {
                            e.preventDefault();
                            handleSelectFleet(nextFleetNum);
                        }
                    }}
                    style={{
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
                        //* Embedded Alternate Roster Table for unassigned ships */
                        <div style={{
                            display: 'flex',
                            flexDirection: 'column',
                            flex: 1,
                            backgroundColor: 'var(--bg-surface, #ffffff)',
                            borderRadius: '8px',
                            border: '1px solid var(--border-color, #cbd5e1)',
                            overflow: 'hidden',
                            boxSizing: 'border-box',
                        }}>
                            <ResupplyReserveRosterTable
                                roster={alternateRoster}
                                onShipClick={handleToggleSelectShip}
                                selectedShipIds={selectedShipIds}
                                disabledShipIds={disabledRosterShipIds}
                                ignoreLock={true}
                            />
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
                            {[
                                { label: 'Fuel', value: resourcePreview.fuel },
                                { label: 'Ammo', value: resourcePreview.ammo },
                                { label: 'Bauxite', value: resourcePreview.bauxite },
                                ...(isRareEarthsUnlocked ? [{ label: 'Rare Earths', value: resourcePreview.rareEarths }] : []),
                            ].map(({ label, value }) => (
                                <div
                                    key={label}
                                    style={{
                                        backgroundColor: 'var(--input-bg)',
                                        padding: '12px',
                                        borderRadius: '8px',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        justifyContent: 'space-between',
                                        position: 'relative',
                                        overflow: 'hidden'
                                    }}
                                >
                                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                                        <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>{label}</span>
                                        <span style={{ fontSize: '1.1rem', fontWeight: 'bold', color: 'var(--color-text)' }}>
                                            {value.toLocaleString()}
                                        </span>
                                    </div>
                                    <div style={{ height: '24px', position: 'relative', display: 'flex', alignItems: 'flex-end', overflow: 'hidden' }}>
                                        {/* Stacking resource icons will render here when preview value > 0 */}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                    {/* Replenish Aircrafts Button */}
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



import { useRef, } from 'react';
import React from 'react'
import { usePagination } from "../../../hooks/useTablePagination.ts";

// Shared row style to keep the containers identical
const ROW_STYLE: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    height: '100%', // Stretches the card to fill the flex wrapper
    gap: '12px',
    padding: '0 10px', // Horizontal padding; vertical space is filled naturally
    boxSizing: 'border-box',
    width: '100%',
    overflow: 'hidden',
};

// Column width specifications
const COL_WIDTHS = {
    select: { minWidth: '0px', flexShrink: 0 },
    type: { width: '50px', minWidth: '50px', flexShrink: 0 },
    name: { width: '180px', minWidth: '180px', flexShrink: 0 },
    lvl: { width: '40px', minWidth: '40px', flexShrink: 0 },
    ammo: { width: '120px', minWidth: '40px', flexShrink: 0 },
    fuel: { width: '120px', minWidth: '40px', flexShrink: 0 },
};

interface ResupplyReserveRosterTableProps {
    roster: PlayerRoster;
    onShipClick: (ship: PlayerRosterEntry) => void;
    enableSelection?: boolean;
    selectedShipIds?: number[];
    ignoreLock?: boolean;
    disabledShipIds?: number[];
}

export const ResupplyReserveRosterTable: React.FC<ResupplyReserveRosterTableProps> = ({
    roster,
    onShipClick,
    selectedShipIds = [],
    ignoreLock = false,
    disabledShipIds = [],
}) => {
    // Sorted strictly by level, highest to lowest
    const sortedRoster = useMemo(() => {
        if (!Array.isArray(roster)) return [];
        return [...roster].sort((a, b) => (b.level ?? 0) - (a.level ?? 0));
    }, [roster]);

    const { currentPage, totalPages, paddedItems: paddedRoster, handleWheelPagination } = usePagination({
        items: sortedRoster,
    });

    const tableContainerRef = useRef<HTMLDivElement>(null);

    return (
        <div
            ref={tableContainerRef}
            className="reserve-roster-container"
            onWheel={(e) => {
                // If on page 0 and trying to scroll UP, let it bubble up to parent 
                // to switch back to the previous fleet/view.
                if (currentPage === 0 && e.deltaY < 0) {
                    return;
                }
                // Otherwise, let usePagination handle turning the page and stop propagation.
                handleWheelPagination(e);
                // Kill propagation so that scroll from page 1 to page 0 does not jump to parent scroll
                e.stopPropagation();
            }}
            style={{
                display: 'flex',
                flexDirection: 'column',
                height: '100%',
                boxSizing: 'border-box',
            }}
        >
            {/* CSS Rules for Scrollbar Hiding */}
            <style>{`
                .reserve-roster-container div::-webkit-scrollbar {
                    display: none;
                }
            `}</style>


            {/* Table Section */}
            {sortedRoster.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '30px', color: 'var(--color-text-muted, #888)' }}>
                    No ships found in roster.
                </div>
            ) : (
                <div
                    style={{ display: 'flex', height: '100%', flexDirection: 'column', overflow: 'auto' }}
                >
                    {paddedRoster.slice(0, 10).map((ship, idx) =>
                        ship ? (
                            <div key={ship.playerShipId} style={{ flex: 1, display: 'flex', }}>
                                <ReserveShipCardRow
                                    shipData={ship}
                                    isSelected={selectedShipIds.includes(ship.playerShipId)}
                                    isDisabled={disabledShipIds?.includes(ship.playerShipId)}
                                    ignoreLock={ignoreLock}
                                    onClick={onShipClick}
                                />
                            </div>
                        ) : (
                            <div key={`empty-${idx}`} style={{ flex: 1, display: 'flex', alignItems: 'center' }} />
                        )
                    )}
                </div>
            )}

            {/* Pagination Footer */}
            <div style={{ fontSize: '1rem', marginTop: 'auto', paddingTop: '8px', color: 'var(--color-text-muted, #666)' }}>
                Page {sortedRoster.length === 0 ? 0 : currentPage + 1} of {totalPages} (Scroll to page)
            </div>
        </div>
    );
};

interface ReserveShipCardRowProps {
    shipData: PlayerRosterEntry;
    onClick: (shipData: PlayerRosterEntry) => void;
    // Selection mode flags
    isSelected?: boolean;
    // Optional override if locks shouldn't block modal clicks
    ignoreLock?: boolean;
    //Disable selection based on parent criteria. 
    isDisabled?: boolean;
}


export const ReserveShipCardRow: React.FC<ReserveShipCardRowProps> = ({
    shipData,
    onClick,
    isSelected = false,
    isDisabled = false,
}) => {
    const handleClick = () => {
        if (!isDisabled) {
            onClick(shipData);
        }
    };

    return (
        <div
            role="button"
            tabIndex={isDisabled ? -1 : 0}
            className={`reserve-ship-card-row ${isSelected ? 'selected' : ''} ${isDisabled ? 'disabled' : ''}`}
            onClick={handleClick}
            onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !isDisabled) {
                    e.preventDefault();
                    onClick(shipData);
                }
            }}
            style={{
                ...ROW_STYLE,
                border: '1px solid var(--border-color, #ccc)',
                // borderRadius: '4px',
                cursor: isDisabled ? 'not-allowed' : 'pointer',
                backgroundColor: isSelected ? 'var(--bg-resource, #e6f7ff)' : 'var(--bg-overlay, #fff)',
                color: 'var(--color-text, #0f172a)',
                userSelect: 'none',
            }}
        >
            {/* Larger select checkbox */}
            <div style={{ ...COL_WIDTHS.select, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <input
                    type="checkbox"
                    checked={isSelected}
                    disabled={isDisabled}
                    readOnly
                    style={{
                        width: '20px',
                        height: '20px',
                        cursor: isDisabled ? 'not-allowed' : 'pointer',
                        opacity: isDisabled ? 0.5 : 1,
                    }}
                />
            </div>

            {/* Type */}
            <div className="badge" style={{ ...COL_WIDTHS.type, textAlign: 'center', fontSize: '0.9em', color: 'var(--color-text-muted, inherit)' }}>
                {SHIP_TYPE_MAP[shipData.shipType] || shipData.shipType || '??'}
            </div>

            {/* Name */}
            <h4 style={{
                ...COL_WIDTHS.name,
                margin: 0,
                fontSize: '1em',
                fontWeight: 'bold',
                textAlign: 'left',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                color: 'var(--color-text, inherit)',
            }}>
                {shipData.name}
            </h4>
            <div style={{ ...COL_WIDTHS.lvl }}>
                Lvl {shipData.level}
            </div>
            {/* Stats Icons: Grouped into their own row/container on the right side */}
            <div style={{
                marginLeft: 'auto',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                paddingRight: '12px',
                width: '30%'
            }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '50%' }}>
                    <img
                        src={FuelIcon}
                        alt="Fuel"
                        style={{
                            height: '2em',
                            width: 'auto',
                            objectFit: 'contain'
                        }}
                    />
                    <FlatResourceMeterBar
                        current={shipData.currentFuel}
                        total={shipData.totalFuel}
                        height={'1.2em'}
                    />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '50%', height: '100%' }}>
                    <img
                        src={AmmoIcon}
                        alt="Ammo"
                        style={{
                            height: '2em',
                            width: 'auto',
                            objectFit: 'contain'
                        }}
                    />
                    <FlatResourceMeterBar
                        current={shipData.currentAmmo}
                        total={shipData.totalAmmo}
                        height={'1.2em'}
                    />
                </div>
            </div>
        </div>
    );
};