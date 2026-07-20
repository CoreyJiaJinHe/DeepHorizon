import React, { useState, useEffect } from 'react';
import styles from './ShipDisassemblyPanel.module.css';
import { SHIP_FILTER_GROUPS, type FilterCategory } from '@deephorizon/shared'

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
    padding: '6px 12px',
    borderRadius: '4px',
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
                body: JSON.stringify({ playerShipIds: selectedShipIds }),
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

    // Filter the roster dynamically on render using activeFilters
    const filteredRoster = playerRoster.filter(ship => 
        activeFilters.some(key => SHIP_FILTER_GROUPS[key]?.types.includes(ship.shipType))
    );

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

    return (
        <div className="disassembly-panel" style={{ padding: '20px' }}>
            <div className="panel-header" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px' }}>
                <h3></h3>
                <button
                    onClick={handleDisassembleBatch}
                    disabled={selectedShipIds.length === 0 || isLoading}
                    className="disassemble-btn"
                    style={{
                        padding: '10px 20px',
                        backgroundColor: '#d9534f',
                        color: 'white',
                        border: 'none',
                        cursor: selectedShipIds.length === 0 ? 'not-allowed' : 'pointer'
                    }}
                >
                    Scrap {selectedShipIds.length} Ships
                </button>
            </div>
            {/* Filter Buttons rendering in exact insertion order */}
            <div className="filter-buttons-container" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '20px' }}>
                <button
                    onClick={handleAllToggle}
                    style={getFilterButtonStyle(isAllActive)}
                >
                    All Ships ({playerRoster.length})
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
                            {group.label} ({count})
                        </button>
                    );
                })}
            </div>

            {error && <div style={{ color: 'red', marginBottom: '15px' }}>{error}</div>}
            {/* 4. Map filteredRoster to create the cards */}
            {filteredRoster.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '30px', color: '#888' }}>
                    No ships matching this filter.
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div
                        className="roster-header-row"
                        style={{
                            ...ROW_STYLE,
                            fontWeight: 'bold',
                            borderBottom: '2px solid #ddd',
                            marginBottom: '8px',
                            fontSize: '0.80em',
                            color: '#666',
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
                    {filteredRoster.map((ship) => (
                        <ShipDisassemblyCard
                            key={ship.playerShipId}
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
                    ))}
                </div>
            )}
        </div>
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
                border: '1px solid #ccc',
                borderRadius: '4px',
                opacity: isProtected ? 0.5 : 1,
                cursor: isProtected ? 'not-allowed' : 'pointer',
                backgroundColor: isSelected ? '#e6f7ff' : '#fff',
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
            <div className="badge" style={{ ...COL_WIDTHS.type, textAlign: 'center', fontSize: '0.9em' }}>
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
                whiteSpace: 'nowrap'
            }}>
                {shipCardData.name}
            </h4>

            {/* Stats Column Values (Matches Header layout constraints exactly) */}
            <div style={{ ...COL_WIDTHS.nation, textAlign: 'center', fontWeight: 'bold', fontSize: '0.85em' }}>
                {shipCardData.nationality}
            </div>
            {/* Columns 5 through 12: Remaining Stats */}
            <div style={{ ...COL_WIDTHS.year, textAlign: 'center', fontSize: '0.85em' }}>({shipCardData.launchYear})</div>
            <div style={{ ...COL_WIDTHS.hp, textAlign: 'center', fontSize: '0.85em' }}>{shipCardData.hp}</div>
            <div style={{ ...COL_WIDTHS.fp, textAlign: 'center', fontSize: '0.85em' }}>{shipCardData.fp}</div>
            <div style={{ ...COL_WIDTHS.tp, textAlign: 'center', fontSize: '0.85em' }}>{shipCardData.tp}</div>
            <div style={{ ...COL_WIDTHS.aa, textAlign: 'center', fontSize: '0.85em' }}>{shipCardData.aa}</div>
            <div style={{ ...COL_WIDTHS.armor, textAlign: 'center', fontSize: '0.85em' }}>{shipCardData.armor}</div>
            <div style={{ ...COL_WIDTHS.speed, textAlign: 'center', fontSize: '0.85em' }}>{shipCardData.speed}</div>
            <div style={{ ...COL_WIDTHS.range, textAlign: 'center', fontSize: '0.85em' }}>{shipCardData.range}</div>
            {/* Visual lock indicators */}
            <div className="lock-indicators" style={{ display: 'flex', gap: '3px', fontSize: '0.75em' }}>
                {shipData.isLocked && <span title="Ship locked">🔒</span>}
                {hasLockedEquipment && <span title="Gear locked">🔒</span>}
            </div>
        </div>
    );
};