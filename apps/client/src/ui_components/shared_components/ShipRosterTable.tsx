import {
    NATIONALITY_MAP,
    SHIP_TYPE_MAP,
    SHIP_FILTER_GROUPS,
    type FilterCategory,
    type PlayerRosterEntry,
    type PlayerRoster,
} from '@deephorizon/shared';
import { Toggle } from './ReusableToggleButton.tsx';
import { usePagination } from '../../hooks/useTablePagination.ts';
import { useState, useMemo, useRef, useLayoutEffect, useEffect } from 'react';
import React from 'react';
import { HealthBar } from './HealthBarComponent.tsx';
import { useEffectiveShipStats } from '../../hooks/useEffectiveShipStats.tsx';

// Shared row style to keep the containers identical
const ROW_STYLE: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '10px',
    boxSizing: 'border-box',
    width: '100%',
    minWidth: '830px',
    overflow: 'hidden',
};

// Column width specifications
const COL_WIDTHS = {
    fleetFlag: { width: '30px', minWidth: '30px', flexShrink: 0 },
    select: { width: '80px', minWidth: '80px', flexShrink: 0 },
    type: { width: '50px', minWidth: '50px', flexShrink: 0 },
    name: { width: '180px', minWidth: '180px', flexShrink: 0 },
    nation: { width: '50px', minWidth: '50px', flexShrink: 0 },
    year: { width: '55px', minWidth: '55px', flexShrink: 0 },
    hp: { width: '40px', minWidth: '40px', flexShrink: 0 },
    fp: { width: '40px', minWidth: '40px', flexShrink: 0 },
    tp: { width: '40px', minWidth: '40px', flexShrink: 0 },
    aa: { width: '40px', minWidth: '40px', flexShrink: 0 },
    armor: { width: '50px', minWidth: '50px', flexShrink: 0 },
    speed: { width: '80px', minWidth: '80px', flexShrink: 0 },
    currentHP: { width: '95px', minWidth: '95px', flexShrink: 0 },
};

interface ShipRosterTableProps {
    roster: PlayerRoster;
    onShipClick: (ship: PlayerRosterEntry) => void;
    enableSelection?: boolean;
    selectedShipIds?: number[];
    ignoreLock?: boolean;
    disabledShipIds?: number[];
}
export const ShipRosterTable: React.FC<ShipRosterTableProps> = ({
    roster,
    onShipClick,
    enableSelection = false,
    selectedShipIds = [],
    ignoreLock = false,
    disabledShipIds = [],
}) => {
    const allGroupKeys = useMemo(
        () => Object.keys(SHIP_FILTER_GROUPS) as Exclude<FilterCategory, 'ALL'>[],
        []
    );

    // Filter States
    // State for Row 1 (General Groups like "Battleships", "Cruisers")
    const [activeGroups, setActiveGroups] = useState<Exclude<FilterCategory, 'ALL'>[]>(allGroupKeys);
    // State for Row 2 (Specific Hull Types like "battleship", "light_cruiser")
    const [activeSubTypes, setActiveSubTypes] = useState<string[]>([]);
    // Sorting State ('level' | 'missingHealth' | 'recent')
    const [sortBy, setSortBy] = useState<'level' | 'missingHealth' | 'recent'>('level');

    // Group Active Flags
    const isAllGroupsActive = activeGroups.length === allGroupKeys.length;
    const isSpecificGroupSelected = activeGroups.length > 0 && !isAllGroupsActive;

    // Derived Available Sub-Types strictly for selected groups
    // Iterate in the exact schema order of allGroupKeys so BB/BC always precedes CV/CVL/CVN
    const availableSubTypes = useMemo(() => {
        if (!isSpecificGroupSelected) return [];

        const types: string[] = [];
        allGroupKeys.forEach((key) => {
            if (activeGroups.includes(key)) {
                const group = SHIP_FILTER_GROUPS[key];
                if (group && group.types) {
                    group.types.forEach((t) => {
                        if (!types.includes(t)) {
                            types.push(t);
                        }
                    });
                }
            }
        });
        return types;
    }, [activeGroups, isSpecificGroupSelected, allGroupKeys]);

    // SubType Active Flags
    const isAllSubTypesActive =
        activeSubTypes.length === 0 ||
        (availableSubTypes.length > 0 && activeSubTypes.length === availableSubTypes.length);


    // Dynamic Filtering Logic
    const filteredRoster = useMemo(() => {
        if (!Array.isArray(roster) || roster.length === 0) {
            return [];
        }

        // If no group is selected at all, show 0 ships
        if (activeGroups.length === 0) {
            return [];
        }

        // 1. Filter by Group
        let result = roster;
        if (isSpecificGroupSelected) {
            result = result.filter((ship) => {
                return activeGroups.some((key) => {
                    const group = SHIP_FILTER_GROUPS[key];
                    return group?.types?.includes(ship.shipType);
                });
            });

            // 2. Filter by SubType if specific subtypes are toggled
            if (activeSubTypes.length > 0) {
                result = result.filter((ship) => activeSubTypes.includes(ship.shipType));
            }
        }

        // 3. Sort Roster
        const sorted = [...result].sort((a, b) => {
            if (sortBy === 'level') {
                return (b.level ?? 0) - (a.level ?? 0);
            } else if (sortBy === 'missingHealth') {
                const missingA = Math.max(0, (a.maxHp ?? 100) - (a.currentHp ?? 100));
                const missingB = Math.max(0, (b.maxHp ?? 100) - (b.currentHp ?? 100));
                return missingB - missingA;
            } else if (sortBy === 'recent') {
                return (b.playerShipId ?? 0) - (a.playerShipId ?? 0);
            }
            return 0;
        });

        return sorted;
    }, [roster, activeGroups, activeSubTypes, isSpecificGroupSelected, sortBy]);

    const { currentPage, totalPages, paddedItems: paddedRoster, handleWheelPagination } = usePagination({
        items: filteredRoster,
    });

    // --- Toggle Handlers ---

    const handleAllGroupsToggle = () => {
        if (isAllGroupsActive) {
            // Deselect all groups if "All Ships" is clicked while active
            setActiveGroups([]);
            setActiveSubTypes([]);
        } else {
            // Select all groups
            setActiveGroups([...allGroupKeys]);
            setActiveSubTypes([]);
        }
    };

    const handleGroupToggle = (key: Exclude<FilterCategory, 'ALL'>) => {
        let nextGroups: Exclude<FilterCategory, 'ALL'>[];

        if (isAllGroupsActive) {
            // Switching from "All Ships" to a single group
            nextGroups = [key];
        } else {
            nextGroups = activeGroups.includes(key)
                ? activeGroups.filter((k) => k !== key)
                : [...activeGroups, key];
        }

        setActiveGroups(nextGroups);

        // Reset specific subtype selections when switching groups
        const nextAvailableTypes = new Set<string>();
        nextGroups.forEach((g) => {
            SHIP_FILTER_GROUPS[g]?.types?.forEach((t) => nextAvailableTypes.add(t));
        });
        setActiveSubTypes((prevSub) => prevSub.filter((t) => nextAvailableTypes.has(t)));
    };

    const handleAllSubTypesToggle = () => {
        // Reset sub-types filter (treat as All Types in active groups)
        setActiveSubTypes([]);
    };

    const handleSubTypeToggle = (type: string) => {
        setActiveSubTypes((prev) =>
            prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]
        );
    };

    const handleSubBarWheel = (e: React.WheelEvent<HTMLDivElement>) => {
        if (e.deltaY !== 0) {
            e.stopPropagation(); // Prevents parent table pagination wheel from firing
            e.currentTarget.scrollLeft += e.deltaY;
        }
    };


    // Button Styling
    const getFilterButtonStyle = (isActive: boolean, isSubFilter: boolean = false): React.CSSProperties => ({
        flex: isSubFilter ? '0 0 auto' : 1,
        textAlign: 'center',
        whiteSpace: 'nowrap',
        padding: isSubFilter ? '4px 10px' : '8px 4px',
        borderRadius: isSubFilter ? '4px' : '6px 6px 0 0',
        border: isActive ? '1px solid #0056b3' : '1px solid #ccc',
        cursor: 'pointer',
        fontSize: isSubFilter ? '0.75em' : '0.80em',
        fontWeight: isActive ? 'bold' : 'normal',
        backgroundColor: isActive ? '#007bff' : '#ffffff',
        color: isActive ? '#ffffff' : '#333333',
        boxShadow: isActive ? 'inset 0 1px 2px rgba(0,0,0,0.2)' : 'none',
        transition: 'background-color 0.1s ease-in-out, border-color 0.1s ease-in-out, color 0.1s ease-in-out',
    });

    const tableContainerRef = useRef<HTMLDivElement>(null);
    const [lockedWidth, setLockedWidth] = useState<number | null>(null);
    // Lock width to the peak measured width when ships are rendered
    useLayoutEffect(() => {
        if (tableContainerRef.current && filteredRoster.length > 0) {
            const currentWidth = tableContainerRef.current.scrollWidth;
            setLockedWidth((prev) => (prev === null ? currentWidth : Math.max(prev, currentWidth)));
        }
    }, [filteredRoster]);

    return (
        <div
            ref={tableContainerRef}
            className="ship-roster-container"
            onWheel={handleWheelPagination}
            style={{
                display: 'flex',
                padding: '20px',
                flexDirection: 'column',
                height: '100%',
                boxSizing: 'border-box',
                minWidth: lockedWidth ? `${lockedWidth}px` : 'auto',
            }}
        >
            {/* CSS Rules for Scrollbar Hiding & Fixed-Width Bold Sizing */}
            <style>{`
                .ship-roster-container div::-webkit-scrollbar {
                    display: none;
                }
                .ship-roster-filter-btn {
                    display: inline-flex !important;
                    flex-direction: column !important;
                    align-items: center !important;
                    justify-content: center !important;
                }
                .ship-roster-filter-btn::after {
                    display: block;
                    content: attr(data-text);
                    font-weight: bold;
                    height: 0;
                    overflow: hidden;
                    visibility: hidden;
                    user-select: none;
                    pointer-events: none;
                }
            `}</style>
            {/* Filter Tabs - Row 1 (General Groups) */}
            <div
                className="ship-roster-filter-buttons-header"
                style={{
                    width: '100%',
                    display: 'flex',
                    flexDirection: 'row',
                    flexWrap: 'nowrap',
                    gap: '2px',
                    alignItems: 'flex-end',
                }}
            >
                <button className="ship-roster-filter-btn"
                    data-text="All Ships"
                    onClick={handleAllGroupsToggle} style={getFilterButtonStyle(isAllGroupsActive)}>
                    All Ships
                </button>
                {Object.entries(SHIP_FILTER_GROUPS).map(([key, group]) => {
                    const typedKey = key as Exclude<FilterCategory, 'ALL'>;
                    const count = Array.isArray(roster)
                        ? roster.filter((s) => group.types.includes(s.shipType)).length
                        : 0;
                    const isSelected = activeGroups.includes(typedKey);
                    const labelText = `${group.label}${count > 0 ? ` (${count})` : ''}`;
                    return (
                        <button
                            className="ship-roster-filter-btn"
                            data-text={labelText}
                            key={typedKey}
                            onClick={() => handleGroupToggle(typedKey)}
                            style={getFilterButtonStyle(isSelected)}
                        >
                            {labelText}
                        </button>
                    );
                })}
            </div>

            {/* Filter Tabs - Row 2 Outer Isolation Container */}
            <div
                style={{
                    width: '100%',
                    maxWidth: '100%',
                    minWidth: 0,
                    height: '42px',
                    minHeight: '42px',
                    maxHeight: '42px',
                    boxSizing: 'border-box',
                    backgroundColor: '#f1f3f5',
                    borderLeft: '1px solid #ccc',
                    borderRight: '1px solid #ccc',
                    borderTop: '1px solid #ccc',
                    borderBottom: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    overflow: 'hidden', // Clips intrinsic layout size from escaping upward
                    contain: 'inline-size', // Isolates layout calculations completely
                }}
            >
                {/* Row 2 Inner Scroll Container */}
                <div
                    style={{
                        flex: 1,
                        height: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        padding: '0 8px',
                        gap: '6px',
                        overflowX: 'auto',
                        overflowY: 'hidden',
                        whiteSpace: 'nowrap',
                        boxSizing: 'border-box',
                        scrollbarWidth: 'none',
                        msOverflowStyle: 'none',
                    }}
                    onWheel={handleSubBarWheel}
                >
                    <style>{`
                        .ship-roster-container div::-webkit-scrollbar {
                            display: none;
                        }
                    `}</style>

                    {isSpecificGroupSelected && availableSubTypes.length > 0 ? (
                        <>
                            <button className="ship-roster-filter-btn"
                                data-text="All Types"
                                onClick={handleAllSubTypesToggle} style={getFilterButtonStyle(isAllSubTypesActive, true)}>
                                All Types
                            </button>
                            {availableSubTypes.map((type) => {
                                const abbr =
                                    SHIP_TYPE_MAP[type as keyof typeof SHIP_TYPE_MAP] ||
                                    type.replace(/_/g, ' ').toUpperCase();
                                const isSelected = activeSubTypes.includes(type);
                                const count = Array.isArray(roster)
                                    ? roster.filter((s) => s.shipType === type).length
                                    : 0;

                                const subLabelText = `${abbr}${count > 0 ? ` (${count})` : ''}`;
                                return (
                                    <button
                                        className="ship-roster-filter-btn"
                                        data-text={subLabelText}
                                        key={type}
                                        onClick={() => handleSubTypeToggle(type)}
                                        style={getFilterButtonStyle(isSelected, true)}
                                    >
                                        {subLabelText}
                                    </button>
                                );
                            })}
                        </>
                    ) : (
                        <span
                            style={{
                                color: '#888888',
                                fontSize: '0.75em',
                                fontStyle: 'italic',
                                userSelect: 'none',
                            }}
                        >
                            Select a category above (e.g., BB/BC, CV) to filter by hull type.
                        </span>
                    )}
                </div>

                {/* Pinned Right-Side Sort Switch Button */}
                <div style={{
                    flexShrink: 0,
                    height: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    padding: '0 8px',
                    borderLeft: '1px solid #ccc',
                    backgroundColor: '#e9ecef',
                }}>
                    <button
                        onClick={() => {
                            setSortBy((prev) => {
                                if (prev === 'level') return 'missingHealth';
                                if (prev === 'missingHealth') return 'recent';
                                return 'level';
                            });
                        }}
                        style={{
                            padding: '4px 10px',
                            fontSize: '0.75em',
                            borderRadius: '4px',
                            border: '1px solid #0056b3',
                            backgroundColor: '#007bff',
                            color: '#ffffff',
                            width: '130px', // Fixed minimum width to prevent width jitter when text changes
                            textAlign: 'center', // <-- Added: Keeps text centered inside the rigid frame
                            cursor: 'pointer',
                            fontWeight: 'bold',
                            whiteSpace: 'nowrap',
                        }}
                    >
                        Sort: {sortBy === 'level' ? 'Level' : sortBy === 'missingHealth' ? 'Missing HP' : 'Recent'}
                    </button>
                </div>
            </div>


            {/* Header Row (Flush connected directly beneath Row 2) */}
            <div
                className="roster-header-row"
                style={{
                    ...ROW_STYLE,
                    fontWeight: 'bold',
                    minHeight: '50px',
                    border: '1px solid var(--border-color, #ccc)',
                    fontSize: '0.80em',
                    color: 'var(--color-text-muted, #666)',
                    textTransform: 'uppercase',
                    backgroundColor: '#e9ecef',
                }}
            >
                {enableSelection && <div style={{ ...COL_WIDTHS.select, textAlign: 'left' }}>Select</div>}
                <div style={{ ...COL_WIDTHS.fleetFlag, textAlign: 'center' }}></div>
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
            </div>

            {/* Table Section */}
            {filteredRoster.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '30px', color: 'var(--color-text-muted, #888)' }}>
                    No ships matching this filter.
                </div>
            ) : (
                <div style={{ display: 'flex', height: '100%', flexDirection: 'column', gap: '1px', overflow: 'auto' }}>

                    {paddedRoster.slice(0, 10).map((ship, idx) =>
                        ship ? (
                            <div key={ship.playerShipId} style={{ flex: 1, display: 'flex', alignItems: 'center' }}>
                                <ShipCardRow
                                    shipData={ship}
                                    enableSelection={enableSelection}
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
            <div style={{ fontSize: '0.875rem', marginTop: 'auto', paddingTop: '8px', color: 'var(--color-text-muted, #666)' }}>
                Page {filteredRoster.length === 0 ? 0 : currentPage + 1} of {totalPages} (Scroll to page)
            </div>
        </div>
    );
};

interface ShipCardRowProps {
    shipData: PlayerRosterEntry;
    onClick: (shipData: PlayerRosterEntry) => void;
    // Selection mode flags
    enableSelection: boolean;
    isSelected?: boolean;
    // Optional override if locks shouldn't block modal clicks
    ignoreLock?: boolean;
    //Optional override to prevent ships from being removed from Fleet 1 if it is the last ship in the fleet
    isDisabled?: boolean;
}


export const ShipCardRow: React.FC<ShipCardRowProps> = ({
    shipData,
    onClick,
    enableSelection = false,
    isSelected = false,
    ignoreLock = false,
    isDisabled = false,
}) => {
    // 1. Enforce constraints: Block if ship itself is locked OR if any equipped gear is locked
    const equipmentList = shipData?.equipment || [];
    const hasLockedEquipment = equipmentList.some((item) => item.isLocked);

    // Lock if disabled flag is explicitly set, OR if ship/gear locked (unless ignoreLock bypasses locks)
    const isProtected = isDisabled || (!ignoreLock && (shipData.isLocked || hasLockedEquipment)); //|| (shipData.assignedFleetNumber != undefined);


    // 2. Convert keys to abbreviated versions
    const shipCardData = {
        ...shipData,
        shipType: SHIP_TYPE_MAP[shipData.shipType] || shipData.shipType || '??',
        nationality: NATIONALITY_MAP[shipData.nationality] || shipData.nationality || 'UNK',
    };
    // console.log(shipData)
    const handleClick = () => {
        if (!isProtected) {
            onClick(shipData);
        }
    };

    const { effectiveStats, effectiveSpeed, effectiveRange, equipmentBonuses } = useEffectiveShipStats(shipData);

    return (
        <div
            role="button"
            tabIndex={isProtected ? -1 : 0}
            className={`ship-card-row ${isSelected ? 'selected' : ''} ${isProtected ? 'protected' : ''}`}
            onClick={handleClick}
            onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !isProtected) {
                    e.preventDefault();
                    onClick(shipData);
                }
            }}
            style={{
                ...ROW_STYLE,
                border: '1px solid var(--border-color, #ccc)',
                borderRadius: '4px',
                opacity: isProtected ? 0.5 : 1,
                cursor: isProtected ? 'not-allowed' : 'pointer',
                backgroundColor: isSelected ? 'var(--bg-resource, #e6f7ff)' : 'var(--bg-overlay, #fff)',
                color: 'var(--color-text, #0f172a)',
                userSelect: 'none',
            }}
        >
            {/* Conditionally render the select column only when checkboxes are enabled */}
            {enableSelection && (
                <div style={{ ...COL_WIDTHS.select, display: 'flex', alignItems: 'center' }}>
                    <input
                        type="checkbox"
                        checked={isSelected}
                        disabled={isProtected}
                        readOnly // Managed by row click handler
                        style={{ cursor: isProtected ? 'not-allowed' : 'pointer' }}
                    />
                </div>
            )}
            <div style={{ ...COL_WIDTHS.fleetFlag, textAlign: 'start', fontWeight: 'bold' }}>
                {shipCardData.assignedFleetNumber != null && (
                    <p style={{ color: 'cyan' }}>F{shipCardData.assignedFleetNumber}</p>
                )}
            </div>

            {/* Type */}
            <div className="badge" style={{ ...COL_WIDTHS.type, textAlign: 'center', fontSize: '0.9em', color: 'var(--color-text-muted, inherit)' }}>
                {shipCardData.shipType}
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
                Lvl {shipCardData.level} {shipCardData.name}
            </h4>

            {/* Stats Columns */}
            <div style={{ ...COL_WIDTHS.nation, textAlign: 'center', fontWeight: 'bold' }}>{shipCardData.nationality}</div>
            <div style={{ ...COL_WIDTHS.year, textAlign: 'center', color: 'var(--color-text-muted, inherit)' }}>({shipCardData.launchYear})</div>
            <div style={{ ...COL_WIDTHS.hp, textAlign: 'center' }}>{shipCardData.maxHp}</div>
            <div style={{ ...COL_WIDTHS.fp, textAlign: 'center' }}>{effectiveStats.currentFirepower}</div>
            <div style={{ ...COL_WIDTHS.tp, textAlign: 'center' }}>{effectiveStats.currentTorpedo}</div>
            <div style={{ ...COL_WIDTHS.aa, textAlign: 'center' }}>{effectiveStats.currentAa}</div>
            <div style={{ ...COL_WIDTHS.armor, textAlign: 'center' }}>{effectiveStats.currentArmor}</div>
            <div style={{ ...COL_WIDTHS.speed, textAlign: 'center' }}>{effectiveSpeed}</div>
            <div style={{ ...COL_WIDTHS.currentHP, textAlign: 'center' }}><HealthBar currentHp={shipCardData.currentHp} maxHp={shipCardData.maxHp} showText={false}
            />
                {/* {shipCardData.range} */}
            </div>

            {/* Lock Indicators */}
            <div className="lock-indicators" style={{ display: 'flex', gap: '3px', fontSize: '0.75em' }}>
                {shipData.isLocked && <span title="Ship locked">🔒</span>}
                {hasLockedEquipment && <span title="Gear locked">🔒</span>}
            </div>
        </div>
    );
};