import React, { useState, useEffect, useMemo } from 'react';
import styles from './ShipDisassemblyPanel.module.css';
import { SHIP_FILTER_GROUPS, type FilterCategory } from '@deephorizon/shared'
import { Toggle } from '../components/ReusableToggleButton'
// Shared row style to keep the containers identical
const ROW_STYLE: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '10px',
    boxSizing: 'border-box',
    width: '100%', // Strict width boundary for the entire row
    minWidth: '800px',
    overflow: 'hidden'
};

// Column width specifications (Must match exactly between Header and Card)
const COL_WIDTHS = {
    select: { width: '80px', minWidth: '80px', flexShrink: 0 },
    type: { width: '50px', minWidth: '50px', flexShrink: 0 },
    name: { width: '180px', minWidth: '180px', flexShrink: 0 }, // Strictly constrained size
    nation: { width: '50px', minWidth: '50px', flexShrink: 0 },
    year: { width: '55px', minWidth: '55px', flexShrink: 0 },
    hp: { width: '40px', minWidth: '40px', flexShrink: 0 },
    fp: { width: '40px', minWidth: '40px', flexShrink: 0 },
    tp: { width: '40px', minWidth: '40px', flexShrink: 0 },
    aa: { width: '40px', minWidth: '40px', flexShrink: 0 },
    armor: { width: '50px', minWidth: '50px', flexShrink: 0 },
    speed: { width: '80px', minWidth: '80px', flexShrink: 0 }, // 80px easily fits 7-10 character values
    range: { width: '95px', minWidth: '95px', flexShrink: 0 }  // 95px easily fits "super_long"
};

// Simple helper styling function for active/inactive filters
const getFilterButtonStyle = (isActive: boolean): React.CSSProperties => ({
    flex: 1,
    textAlign: 'center',
    whiteSpace: 'nowrap',
    padding: '6px 12px',
    borderRadius: '4px 4px 0 0',
    border: isActive ? '1px solid #0056b3' : '1px solid #ccc',
    cursor: 'pointer',
    fontSize: '0.85em',
    // Keep font weight constant to absolutely prevent layout shift
    fontWeight: 'normal',
    backgroundColor: isActive ? '#007bff' : '#f8f9fa',
    color: isActive ? 'white' : '#333',
    // A subtle inner shadow on the active button to give it depth
    boxShadow: isActive ? 'inset 0 1px 3px rgba(0,0,0,0.2)' : 'none',
    transition: 'all 0.1s ease-in-out'
});

interface ShipDisassemblyProps {
    apiUrl: string;
    error: string | null;
    setError: React.Dispatch<React.SetStateAction<string | null>>;
    isLoading: boolean;
    setIsLoading: React.Dispatch<React.SetStateAction<boolean>>;
}

// Flat structure matching the backend payload
interface RosterShip {
    id: number;
    userId: number;
    playerShipId: number;
    shipTemplateCode: string;
    level: number;
    currentFirepower: number;
    currentTorpedo: number;
    currentAa: number;
    currentArmor: number;
    maxHp: number;
    currentHp: number;
    speed: string;
    range: string;
    isLocked: boolean;
    name: string;
    nationality: Nationality;
    shipType: ShipType;
    launchYear: number;
    equipment: { slotIndex: number; id: number | null; code: string | null; isLocked: boolean }[];
}

export const ShipDisassemblyPanel: React.FC<ShipDisassemblyProps> = ({
    apiUrl,
    error,
    setError,
    isLoading,
    setIsLoading
}) => {
    const [playerRoster, setPlayerRoster] = useState<RosterShip[]>([]);
    const [selectedShipIds, setSelectedShipIds] = useState<number[]>([]);
    const [stripEquipment, setStripEquipment] = useState<boolean>(true);

    const ITEMS_PER_PAGE = 10;
    const [currentPage, setCurrentPage] = useState<number>(0);

    useEffect(() => {
        const fetchPlayerShipRoster = async () => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await fetch(`${apiUrl}/api/player/get-ship-roster`, {
                    method: 'GET',
                    credentials: 'include',
                });

                if (!response.ok) {
                    throw new Error(`Failed to fetch ships: ${response.statusText}`);
                }

                const data = await response.json();
                console.log(data)

                if (data.success) {
                    setPlayerRoster(data.data);
                } else if (data.success && Array.isArray(data.roster)) {
                    setPlayerRoster(data.roster);
                } else {
                    throw new Error("Invalid API response format");
                }
            } catch (err) {
                console.error("Error fetching roster data:", err);
                setError("Failed to load roster data.");
            } finally {
                setIsLoading(false);
            }
        };
        fetchPlayerShipRoster();
    }, [apiUrl, setError]);

    // Handle Toggling selections with the strict 1-10 limit
    const handleSelectShip = (playerShipId: number) => {
        setSelectedShipIds(prev => {
            if (prev.includes(playerShipId)) {
                return prev.filter(id => id !== playerShipId);
            }
            if (prev.length >= 10) {
                alert("You can only select up to 10 ships for disassembly.");
                return prev;
            }
            return [...prev, playerShipId];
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

    // Use the exact FilterCategory type and keys from the shared object
    const allFilterKeys = Object.keys(SHIP_FILTER_GROUPS) as Exclude<FilterCategory, "ALL">[];
    const [activeFilters, setActiveFilters] = useState<Exclude<FilterCategory, "ALL">[]>(allFilterKeys);

    useEffect(() => {
        setCurrentPage(0);
    }, [activeFilters]);

    // Filter the roster dynamically on render using activeFilters
    const filteredRoster = useMemo(() => {
        return playerRoster.filter(ship =>
            activeFilters.some(key => SHIP_FILTER_GROUPS[key]?.types.includes(ship.shipType))
        );
    }, [playerRoster, activeFilters]);

    const totalPages = Math.max(1, Math.ceil(filteredRoster.length / ITEMS_PER_PAGE));

    const displayedRoster = useMemo(() => {
        return filteredRoster.slice(
            currentPage * ITEMS_PER_PAGE,
            (currentPage + 1) * ITEMS_PER_PAGE
        );
    }, [filteredRoster, currentPage]);

    const paddedRoster = useMemo(() => {
        const padded: (RosterShip | null)[] = [...displayedRoster];
        while (padded.length < ITEMS_PER_PAGE) {
            padded.push(null);
        }
        return padded;
    }, [displayedRoster]);

    const handleWheelPagination = (e: React.WheelEvent) => {
        if (totalPages <= 1) return;

        if (e.deltaY > 0 && currentPage < totalPages - 1) {
            e.preventDefault();
            setCurrentPage((prev) => prev + 1);
        } else if (e.deltaY < 0 && currentPage > 0) {
            e.preventDefault();
            setCurrentPage((prev) => prev - 1);
        }
    };

    // Master Toggle State for "All Ships"
    const isAllActive = activeFilters.length === allFilterKeys.length;

    const handleAllToggle = () => {
        if (isAllActive) {
            setActiveFilters([]); // Deselect all buttons
        } else {
            setActiveFilters([...allFilterKeys]); // Select all buttons
        }
    };

    // Toggle individual category buttons
    const handleFilterToggle = (key: Exclude<FilterCategory, "ALL">) => {
        setActiveFilters(prev =>
            prev.includes(key)
                ? prev.filter(k => k !== key)
                : [...prev, key]
        );
    };

    console.log(stripEquipment)

    return (
        <>
            <div style={{
                display: 'grid',
                gridTemplateColumns: '1fr auto', // Sibling takes remaining space (1fr), right component auto-fits content width
                alignItems: 'stretch',           // Forces ALL grid children to match the height of the tallest item
                width: '100%',
                height: '100%', // Use 100% so it fits strictly inside its parent frame
                overflow: 'hidden'
            }}>
                <div className="disassembly-panel" onWheel={handleWheelPagination} style={{
                    display: 'flex',
                    flexDirection: 'column',
                    height: '100%',
                    boxSizing: 'border-box'
                }}>
                    <h2 style={{ fontSize: '1.25rem', fontWeight: '700', padding: '0.5rem 0', color: 'var(--color-text, #0f172a)' }}>Disassembly Yard</h2>

                    {/* Filter Buttons rendering in exact insertion order */}
                    <div className="disassembly-panel-filter-buttons-header" style={{
                        width: '100%',
                        display: 'flex',
                        flexDirection: 'row',
                        flexWrap: 'wrap',
                        gridAutoFlow: 'row',
                        gridAutoColumns: '1fr',
                        marginBottom: '20px'
                    }}>
                        <button
                            onClick={handleAllToggle}
                            style={getFilterButtonStyle(isAllActive)}
                        >
                            All Ships
                        </button>

                        {Object.entries(SHIP_FILTER_GROUPS).map(([key, group]) => {
                            const typedKey = key as Exclude<FilterCategory, "ALL">;
                            const count = playerRoster.filter(s => group.types.includes(s.shipType)).length;
                            const isSelected = activeFilters.includes(typedKey);
                            return (
                                <button
                                    key={typedKey}
                                    onClick={() => handleFilterToggle(typedKey)}
                                    style={getFilterButtonStyle(isSelected)}
                                >
                                    {group.label}{count > 0 ? ` (${count})` : ''}
                                </button>
                            );
                        })}
                    </div>

                    {error && <div style={{ color: 'var(--color-error, #dc2626)', marginBottom: '15px' }}>{error}</div>}

                    {filteredRoster.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '30px', color: 'var(--color-text-muted, #888)' }}>
                            No ships matching this filter.
                        </div>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1px', overflow: 'auto', }}>
                            <div
                                className="roster-header-row"
                                style={{
                                    ...ROW_STYLE,
                                    fontWeight: 'bold',
                                    borderBottom: '2px solid var(--border-color, #ddd)',
                                    marginBottom: '8px',
                                    fontSize: '0.80em',
                                    color: 'var(--color-text-muted, #666)',
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.5px'
                                }}
                            >
                                <div style={{ ...COL_WIDTHS.select, textAlign: 'left' }}>Select</div>
                                <div style={{ ...COL_WIDTHS.type, textAlign: 'center' }}>Type</div>
                                <div style={{ ...COL_WIDTHS.name, textAlign: 'left' }}>Name</div>
                                <div style={{ ...COL_WIDTHS.nation, textAlign: 'center' }}>Nation</div>
                                <div style={{ ...COL_WIDTHS.year, textAlign: 'center' }}>Year</div>
                                <div style={{ ...COL_WIDTHS.hp, textAlign: 'center' }}>HP</div>
                                <div style={{ ...COL_WIDTHS.fp, textAlign: 'center' }}>FP</div>
                                <div style={{ ...COL_WIDTHS.tp, textAlign: 'center' }}>TP</div>
                                <div style={{ ...COL_WIDTHS.aa, textAlign: 'center' }}>AA</div>
                                <div style={{ ...COL_WIDTHS.armor, textAlign: 'center' }}>Armor</div>
                                <div style={{ ...COL_WIDTHS.speed, textAlign: 'center' }}>Speed</div>
                                <div style={{ ...COL_WIDTHS.range, textAlign: 'center' }}>Range</div>
                            </div>

                            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '4px' }}>
                                {paddedRoster.slice(0, 10).map((ship, idx) => (
                                    ship ? (
                                        <div key={ship.playerShipId} style={{ flex: 1, display: 'flex', alignItems: 'center' }}>
                                            <ShipDisassemblyCard
                                                playerShipId={ship.playerShipId}
                                                isSelected={selectedShipIds.includes(ship.playerShipId)}
                                                onClickCallback={handleSelectShip}
                                                shipData={{
                                                    name: ship.name,
                                                    launchYear: ship.launchYear || 1900,
                                                    shipType: ship.shipType,
                                                    nationality: ship.nationality,
                                                    hp: ship.currentHp,
                                                    fp: ship.currentFirepower,
                                                    tp: ship.currentTorpedo,
                                                    aa: ship.currentAa,
                                                    armor: ship.currentArmor,
                                                    speed: ship.speed,
                                                    range: ship.range,
                                                    isLocked: ship.isLocked,
                                                    equipment: ship.equipment || []
                                                }}
                                            />
                                        </div>
                                    ) : (
                                        <div style={{ ...ROW_STYLE, width: '100%', height: '100%', visibility: 'hidden' }} />
                                    )
                                ))}
                            </div>
                        </div>
                    )}

                    <div style={{ fontSize: '0.875rem', marginTop: 'auto', paddingTop: '8px', color: 'var(--color-text-muted, #666)' }}>
                        Page {filteredRoster.length === 0 ? 0 : currentPage + 1} of {totalPages} (Scroll to page)
                    </div>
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

import { NATIONALITY_MAP, type Nationality, SHIP_TYPE_MAP, type ShipType } from '@deephorizon/shared'

interface ShipDisassemblyCardProps {
    playerShipId: number;
    shipData: {
        shipType: ShipType;
        name: string;
        launchYear: number;
        hp: number;
        fp: number;
        tp: number;
        aa: number;
        armor: number;
        speed: string;
        range: string;
        nationality: Nationality;
        // The only two fields we added to enforce the lock constraints:
        isLocked: boolean;
        equipment: { isLocked: boolean }[];
    };
    isSelected: boolean;
    onClickCallback: (playerShipId: number) => void;
}

export const ShipDisassemblyCard: React.FC<ShipDisassemblyCardProps> = ({
    playerShipId,
    shipData,
    isSelected,
    onClickCallback
}) => {
    // 1. Enforce constraints: Block if ship itself is locked OR if any equipped gear is locked
    const hasLockedEquipment = shipData.equipment.some(item => item.isLocked);
    const isProtected = shipData.isLocked || hasLockedEquipment;

    // 2. Convert keys to abbreviated versions
    const shipCardData = {
        name: shipData.name,
        launchYear: shipData.launchYear,
        hp: shipData.hp,
        fp: shipData.fp,
        tp: shipData.tp,
        aa: shipData.aa,
        armor: shipData.armor,
        speed: shipData.speed,
        range: shipData.range,
        shipType: SHIP_TYPE_MAP[shipData.shipType] || shipData.shipType || '??',
        nationality: NATIONALITY_MAP[shipData.nationality] || shipData.nationality || 'UNK',
    };
    const handleCardClick = () => {
        if (!isProtected) {
            onClickCallback(playerShipId);
        }
    };

    return (
        <div
            className={`ship-card-row ${isSelected ? 'selected' : ''} ${isProtected ? 'protected' : ''}`}
            onClick={handleCardClick}
            style={{
                ...ROW_STYLE,
                border: '1px solid var(--border-color, #ccc)',
                borderRadius: '4px',
                opacity: isProtected ? 0.5 : 1,
                cursor: isProtected ? 'not-allowed' : 'pointer',
                backgroundColor: isSelected ? 'var(--bg-resource, #e6f7ff)' : 'var(--bg-overlay, #fff)',
                color: 'var(--color-text, #0f172a)',
                userSelect: 'none'
            }}
        >
            {/* Checkbox showing selection, completely disabled if asset is protected */}
            <div style={{ ...COL_WIDTHS.select, display: 'flex', alignItems: 'center', gap: '8px' }}>

                <input
                    type="checkbox"
                    checked={isSelected}
                    disabled={isProtected}
                    // onChange={handleCardClick}
                    style={{ cursor: isProtected ? 'not-allowed' : 'pointer' }}
                />

            </div>

            {/* Type (60px match) */}
            <div className="badge" style={{ ...COL_WIDTHS.type, textAlign: 'center', fontSize: '0.9em', color: 'var(--color-text-muted, inherit)' }}>
                {shipCardData.shipType}
            </div>

            {/* Name: Flexes dynamically but will gracefully hide overflow text with ellipsis */}
            <h4 style={{
                ...COL_WIDTHS.name,
                margin: 0,
                fontSize: '1em',
                fontWeight: 'bold',
                textAlign: 'left',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                color: 'var(--color-text, inherit)'
            }}>
                {shipCardData.name}
            </h4>

            {/* Stats Column Values (Matches Header layout constraints exactly) */}
            <div style={{ ...COL_WIDTHS.nation, textAlign: 'center', fontWeight: 'bold' }}>
                {shipCardData.nationality}
            </div>
            {/* Columns 5 through 12: Remaining Stats */}
            <div style={{ ...COL_WIDTHS.year, textAlign: 'center', color: 'var(--color-text-muted, inherit)' }}>({shipCardData.launchYear})</div>
            <div style={{ ...COL_WIDTHS.hp, textAlign: 'center' }}>{shipCardData.hp}</div>
            <div style={{ ...COL_WIDTHS.fp, textAlign: 'center' }}>{shipCardData.fp}</div>
            <div style={{ ...COL_WIDTHS.tp, textAlign: 'center' }}>{shipCardData.tp}</div>
            <div style={{ ...COL_WIDTHS.aa, textAlign: 'center' }}>{shipCardData.aa}</div>
            <div style={{ ...COL_WIDTHS.armor, textAlign: 'center' }}>{shipCardData.armor}</div>
            <div style={{ ...COL_WIDTHS.speed, textAlign: 'center' }}>{shipCardData.speed}</div>
            <div style={{ ...COL_WIDTHS.range, textAlign: 'center' }}>{shipCardData.range}</div>
            {/* Visual lock indicators */}
            <div className="lock-indicators" style={{ display: 'flex', gap: '3px', fontSize: '0.75em' }}>
                {shipData.isLocked && <span title="Ship locked">🔒</span>}
                {hasLockedEquipment && <span title="Gear locked">🔒</span>}
            </div>
        </div>
    );
};