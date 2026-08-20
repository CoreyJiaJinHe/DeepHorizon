import {
    NATIONALITY_MAP,
    SHIP_TYPE_MAP,
    SHIP_FILTER_GROUPS,
    type FilterCategory,
    type PlayerRosterEntry,
    type PlayerRoster,
    RANGE_OPTIONS,
    SPEED_OPTIONS,
    BASE_STAT_KEYS,
} from '@deephorizon/shared';
import { Toggle } from './ReusableToggleButton.tsx';
import { usePagination } from '../AssemblyGantry/hooks/useTablePagination.ts';
import { useState, useMemo, useRef, useLayoutEffect, useEffect } from 'react';
import React from 'react';
import { HealthBar } from './HealthBarComponent.tsx';
import { useEffectiveShipStats } from './useEffectiveShipStats.tsx';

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
    const allFilterKeys = Object.keys(SHIP_FILTER_GROUPS) as Exclude<FilterCategory, 'ALL'>[];
    const [activeFilters, setActiveFilters] = useState<Exclude<FilterCategory, 'ALL'>[]>(allFilterKeys);

    // Dynamic Filtering
    const filteredRoster = useMemo(() => {
        if (!Array.isArray(roster) || roster.length === 0) {
            return [];
        }

        if (!activeFilters || activeFilters.length === 0) {
            return roster;
        }

        return roster.filter((ship) => {
            return activeFilters.some((key) => {
                const group = SHIP_FILTER_GROUPS[key];
                return group?.types?.includes(ship.shipType);
            });
        });
    }, [roster, activeFilters]);

    const { currentPage, totalPages, paddedItems: paddedRoster, handleWheelPagination } = usePagination({
        items: filteredRoster,
    });

    const isAllActive = activeFilters.length === allFilterKeys.length;

    const handleAllToggle = () => {
        setActiveFilters(isAllActive ? [] : [...allFilterKeys]);
    };

    const handleFilterToggle = (key: Exclude<FilterCategory, 'ALL'>) => {
        setActiveFilters((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
    };

    const getFilterButtonStyle = (isActive: boolean): React.CSSProperties => ({
        flex: 1,
        textAlign: 'center',
        whiteSpace: 'nowrap',
        padding: '10px 2px',
        borderRadius: '15px 15px 0 0',
        border: isActive ? '1px solid #0056b3' : '1px solid #ccc',
        cursor: 'pointer',
        fontSize: '0.85em',
        fontWeight: 'normal',
        backgroundColor: isActive ? '#007bff' : '#f8f9fa',
        color: isActive ? 'white' : '#333',
        boxShadow: isActive ? 'inset 0 1px 3px rgba(0,0,0,0.2)' : 'none',
        transition: 'all 0.1s ease-in-out',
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
            {/* Filter Tabs */}
            <div className="disassembly-panel-filter-buttons-header" style={{ width: '100%', display: 'flex', flexDirection: 'row', flexWrap: 'wrap' }}>
                <button onClick={handleAllToggle} style={getFilterButtonStyle(isAllActive)}>
                    All Ships
                </button>
                {Object.entries(SHIP_FILTER_GROUPS).map(([key, group]) => {
                    const typedKey = key as Exclude<FilterCategory, 'ALL'>;
                    const count = Array.isArray(roster) ? roster.filter((s) => group.types.includes(s.shipType)).length : 0;
                    const isSelected = activeFilters.includes(typedKey);
                    return (
                        <button key={typedKey} onClick={() => handleFilterToggle(typedKey)} style={getFilterButtonStyle(isSelected)}>
                            {group.label}
                            {count > 0 ? ` (${count})` : ''}
                        </button>
                    );
                })}
            </div>

            {/* Header Row */}
            <div
                className="roster-header-row"
                style={{
                    ...ROW_STYLE,
                    fontWeight: 'bold',
                    border: '2px solid var(--border-color, #ddd)',
                    fontSize: '0.80em',
                    color: 'var(--color-text-muted, #666)',
                    textTransform: 'uppercase',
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
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '1px' }}>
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
    const isProtected = isDisabled || (!ignoreLock && (shipData.isLocked || hasLockedEquipment)) || (shipData.assignedFleetNumber != undefined);


    // 2. Convert keys to abbreviated versions
    const shipCardData = {
        ...shipData,
        shipType: SHIP_TYPE_MAP[shipData.shipType] || shipData.shipType || '??',
        nationality: NATIONALITY_MAP[shipData.nationality] || shipData.nationality || 'UNK',
    };
    console.log(shipData)
    const handleClick = () => {
        if (!isProtected) {
            onClick(shipData);
        }
    };

    // // Rank helper: returns array index as rank (-1 if null/undefined/not found)
    // const getRank = <T extends string>(
    //     value: string | null | undefined,
    //     options: readonly T[]
    // ): number => {
    //     return value ? options.indexOf(value as T) : -1;
    // };

    const { effectiveStats, effectiveSpeed, effectiveRange, equipmentBonuses } = useEffectiveShipStats(shipData);

    // const [effectiveStats, setEffectiveStats] = useState<Record<string, number>>({});

    // const [effectiveSpeed, setEffectiveSpeed] = useState<string>(shipData?.speed ?? '');
    // const [effectiveRange, setEffectiveRange] = useState<string>(shipData?.range ?? '');

    // const equipmentBonuses: Record<string, number> = {};

    // useEffect(() => {
    //     if (!shipData) return;

    //     // 1. Initialize with base ship stats
    //     let highestSpeed = shipData.speed;
    //     let highestSpeedRank = getRank(shipData.speed, SPEED_OPTIONS);

    //     let highestRange = shipData.range;
    //     let highestRangeRank = getRank(shipData.range, RANGE_OPTIONS);

    //     if (shipData.equipment) {
    //         shipData.equipment.forEach((slot) => {
    //             if (!slot.template) return;

    //             const template = slot.template;
    //             const upgradeLevel = slot.upgradeLevel ?? 0;

    //             // 2. Check for Speed Upgrade
    //             if (template.speed) {
    //                 const itemSpeedRank = getRank(template.speed, SPEED_OPTIONS);
    //                 if (itemSpeedRank > highestSpeedRank) {
    //                     highestSpeedRank = itemSpeedRank;
    //                     highestSpeed = template.speed;
    //                 }
    //             }

    //             // 3. Check for Range Upgrade
    //             if (template.range) {
    //                 const itemRangeRank = getRank(template.range, RANGE_OPTIONS);
    //                 if (itemRangeRank > highestRangeRank) {
    //                     highestRangeRank = itemRangeRank;
    //                     highestRange = template.range;
    //                 }
    //             }

    //             // 4. Base Stats + Upgrade Scaling
    //             if (template.baseStats) {
    //                 Object.entries(template.baseStats).forEach(([statKey, baseVal]) => {
    //                     if (typeof baseVal !== 'number') return;
    //                     const scaledVal = baseVal + (baseVal * upgradeLevel * (template.statMultiplierPerLevel ?? 0));
    //                     equipmentBonuses[statKey] = (equipmentBonuses[statKey] || 0) + scaledVal;
    //                 });
    //             }

    //             // 5. Stat Milestones
    //             if (Array.isArray(template.statMilestones)) {
    //                 template.statMilestones.forEach((milestone: any) => {
    //                     const reqLevel = milestone.level ?? milestone.requiredLevel ?? 0;
    //                     if (upgradeLevel >= reqLevel) {
    //                         const bonusMap = milestone.stats || milestone.bonusStats || {};
    //                         Object.entries(bonusMap).forEach(([statKey, bonusVal]) => {
    //                             if (typeof bonusVal === 'number') {
    //                                 equipmentBonuses[statKey] = (equipmentBonuses[statKey] || 0) + bonusVal;
    //                             }
    //                         });
    //                     }
    //                 });
    //             }
    //         });
    //     }

    //     // 6. Calculate Effective Stats using shipData's property keys (e.g., currentFirepower, currentAa)
    //     const combinedStats: Record<string, number> = {};

    //     BASE_STAT_KEYS.forEach((baseKey) => {
    //         const currentStatKey = `current${baseKey.charAt(0).toUpperCase()}${baseKey.slice(1)}`;
    //         const shipBaseVal = (shipData[currentStatKey as keyof PlayerRosterEntry] as number) ?? 0;
    //         const bonusVal = equipmentBonuses[baseKey] ?? 0;

    //         combinedStats[currentStatKey] = Math.round((shipBaseVal + bonusVal) * 100) / 100;
    //     });

    //     // Capture equipment-only stats that don't have a current* property on the ship (e.g., accuracy)
    //     if (equipmentBonuses['accuracy'] !== undefined) {
    //         combinedStats['accuracy'] = Math.round(equipmentBonuses['accuracy'] * 100) / 100;
    //     }

    //     setEffectiveStats(combinedStats);
    //     setEffectiveSpeed(highestSpeed);
    //     setEffectiveRange(highestRange);
    // }, [shipData]);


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
                {shipCardData.name}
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