import React, { useState, useEffect, useMemo, useRef } from 'react';
import { STAT_ABBREVIATIONS, type EquipmentTag, EQUIPMENT_TAG_LABELS, type StatKey } from '@deephorizon/shared';
import { PadlockIcon } from '../components/PadlockIcon';

// --- Interfaces & Types ---
interface EquipmentDisassemblyProps {
    apiUrl: string;
    isLoading: boolean;
    setIsLoading: React.Dispatch<React.SetStateAction<boolean>>;
    error: string | null;
    setError: React.Dispatch<React.SetStateAction<string | null>>;
}

interface EquipmentStats {
    [key: string]: number | undefined;
}

interface RosterEquipment {
    id: number;
    userId: number;
    equipmentTemplateCode: string;
    upgradeLevel: number;
    isLocked: boolean;
    name: string;
    description: string;
    type: EquipmentTag;
    rarity: number;
    speed: number | null;
    range: string | null;
    nationality: string;
    isEquipped: boolean;
    baseStats: EquipmentStats;
    upgradeStatsDelta: EquipmentStats;
}

type FilterTag = EquipmentTag | 'all';

// --- Constants ---
const ITEMS_PER_PAGE = 10;
const COLUMN_WIDTHS = ['32px', '35%', '80px', 'auto', 'auto'];

const FILTER_OPTIONS: { value: FilterTag; label: string }[] = [
    { value: 'all', label: 'All Types' },
    ...(Object.entries(EQUIPMENT_TAG_LABELS) as [EquipmentTag, string][]).map(([value, label]) => ({
        value,
        label,
    })),
];

const RARITY_GRADES: Record<number, string> = {
    1: 'D',
    2: 'C',
    3: 'B',
    4: 'A',
    5: 'S',
    6: 'SS',
};

const getRarityGrade = (rarity: number): string => RARITY_GRADES[rarity] || 'N/A';
const renderStats = (stats: EquipmentStats) => {
    if (!stats || Object.keys(stats).length === 0) return '';
    return Object.entries(stats)
        .map(([key, val]) => {
            const mappedLabel = STAT_ABBREVIATIONS[key as StatKey] || key.toUpperCase();
            return `${mappedLabel}: ${val}`;
        })
        .join(' | ');
};
// --- Main Component ---
export const EquipmentDisassemblyPanel = ({
    apiUrl,
    isLoading,
    setIsLoading,
    setError,
}: EquipmentDisassemblyProps) => {
    const [playerEquipmentRoster, setPlayerEquipmentRoster] = useState<RosterEquipment[]>([]);
    const [selectedEquipmentIds, setSelectedEquipmentIds] = useState<number[]>([]);
    const [activeFilter, setActiveFilter] = useState<FilterTag>('all');
    const [currentPage, setCurrentPage] = useState<number>(0);

    // Fetch Equipment Roster
    useEffect(() => {
        let isMounted = true;

        const fetchPlayerEquipmentRoster = async () => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await fetch(`${apiUrl}/api/player/get-equipment-roster`, {
                    method: 'GET',
                    credentials: 'include',
                });

                if (!response.ok) {
                    throw new Error(`Failed to fetch equipment: ${response.statusText}`);
                }

                const data = await response.json();
                if (!isMounted) return;

                if (data.success && data.data) {
                    setPlayerEquipmentRoster(data.data);
                } else if (data.success && Array.isArray(data.roster)) {
                    setPlayerEquipmentRoster(data.roster);
                } else {
                    throw new Error('Invalid API response format');
                }
            } catch (err) {
                if (isMounted) {
                    console.error('Error fetching equipment roster data:', err);
                    setError('Failed to load equipment roster data.');
                }
            } finally {
                if (isMounted) setIsLoading(false);
            }
        };

        fetchPlayerEquipmentRoster();
        return () => {
            isMounted = false;
        };
    }, [apiUrl, setError, setIsLoading]);

    // Reset pagination when filter changes
    useEffect(() => {
        setCurrentPage(0);
    }, [activeFilter]);

    // Filter Logic
    const filteredRoster = useMemo(() => {
        return playerEquipmentRoster.filter((item) =>
            activeFilter === 'all' ? true : item.type === activeFilter
        );
    }, [playerEquipmentRoster, activeFilter]);

    // Pagination Calculations
    const totalPages = Math.max(1, Math.ceil(filteredRoster.length / ITEMS_PER_PAGE));

    const displayedRoster = useMemo(() => {
        return filteredRoster.slice(
            currentPage * ITEMS_PER_PAGE,
            (currentPage + 1) * ITEMS_PER_PAGE
        );
    }, [filteredRoster, currentPage]);

    // Disassemble Handler
    const handleDisassembleSelected = async () => {
        if (selectedEquipmentIds.length === 0) return;

        try {
            setIsLoading(true);
            const response = await fetch(`${apiUrl}/api/player/disassemble-equipment`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ equipmentIds: selectedEquipmentIds }),
            });

            if (!response.ok) throw new Error('Failed to process disassembly.');

            setPlayerEquipmentRoster((prev) =>
                prev.filter((item) => !selectedEquipmentIds.includes(item.id))
            );
            setSelectedEquipmentIds([]);
        } catch (err) {
            console.error(err);
            setError('Disassembly process encountered an error.');
        } finally {
            setIsLoading(false);
        }
    };

    // Selection Handlers
    const handleToggleSelect = (id: number) => {
        setSelectedEquipmentIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        );
    };

    // Mouse Wheel Scroll Pagination Handler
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
    // Single popover overlay state managed at top level
    const [activeTooltip, setActiveTooltip] = useState<{
        equipment: RosterEquipment;
        top: number;
        left: number;
        openDownwards: boolean;
    } | null>(null);

    console.log( activeTooltip?.left, activeTooltip?.top)



    return (
        <div
            onWheel={handleWheelPagination}
            style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '1rem',
                width: '100%',
                maxWidth: '1250px',
                margin: '0 auto',
                fontFamily: 'sans-serif',
                height: '100%',
                boxSizing: 'border-box',
            }}
        >
            {/* Table Container */}
            <div style={{ width: '100%', flex: 1, minHeight: 0, overflowY: 'auto' }}>
                <table
                    style={{
                        width: '100%',
                        borderCollapse: 'separate',
                        borderSpacing: '0 0.1rem',
                        tableLayout: 'fixed',
                    }}
                >
                    <colgroup>
                        {COLUMN_WIDTHS.map((width, idx) => (
                            <col key={idx} style={{ width }} />
                        ))}
                    </colgroup>

                    <thead>
                        <tr
                            style={{
                                fontSize: '0.75rem',
                                textTransform: 'uppercase',
                                fontWeight: 'bold',
                                letterSpacing: '0.05em',
                            }}
                        >
                            <th />
                            <th style={{ textAlign: 'left' }}>Name</th>
                            <th style={{ textAlign: 'center' }}>Rarity</th>
                            <th style={{ textAlign: 'left' }}>Item Details</th>
                            <th style={{ textAlign: 'right' }}>
                                <select
                                    value={activeFilter}
                                    onChange={(e) => setActiveFilter(e.target.value as FilterTag)}
                                    style={{
                                        background: '#1e293b',
                                        color: '#f8fafc',
                                        border: '1px solid #334155',
                                        borderRadius: '4px',
                                        fontSize: '0.75rem',
                                        cursor: 'pointer',
                                        textTransform: 'uppercase',
                                        fontWeight: 'bold',
                                        width: 'auto',
                                    }}
                                >
                                    {FILTER_OPTIONS.map(({ value, label }) => (
                                        <option key={value} value={value}>
                                            {label}
                                        </option>
                                    ))}
                                </select>
                            </th>
                        </tr>
                    </thead>

                    <tbody>
                        {displayedRoster.map((item, idx) => (
                            <EquipmentSlot
                                key={item.id}
                                equipment={item}
                                indexOnPage={idx}
                                isSelected={selectedEquipmentIds.includes(item.id)}
                                onToggleSelect={handleToggleSelect}
                                onShowTooltip={(equipment, rect, openDownwards) => {
                                    setActiveTooltip({
                                        equipment,
                                        top: openDownwards ? rect.bottom - rect.bottom/2 : rect.top,
                                        left: rect.left/2,
                                        openDownwards
                                    });
                                }}
                                onHideTooltip={() => setActiveTooltip(null)}
                            />
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Footer Status & Action Control */}
            <div
                style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    paddingTop: '1rem',
                    borderTop: '1px solid #334155',
                    marginTop: 'auto',
                    flexShrink: 0,
                }}
            >
                <span style={{ color: '#94a3b8', fontSize: '0.875rem' }}>
                    Page {filteredRoster.length === 0 ? 0 : currentPage + 1} of {totalPages} (Scroll to page)
                </span>
                <button
                    onClick={handleDisassembleSelected}
                    disabled={selectedEquipmentIds.length === 0 || isLoading}
                    style={{
                        background: selectedEquipmentIds.length === 0 ? '#475569' : '#ef4444',
                        color: '#fff',
                        padding: '0.6rem 1.2rem',
                        border: 'none',
                        borderRadius: '4px',
                        cursor: selectedEquipmentIds.length === 0 || isLoading ? 'not-allowed' : 'pointer',
                        fontWeight: 'bold',
                        transition: 'background 0.2s ease',
                    }}
                >
                    Disassemble Selected ({selectedEquipmentIds.length})
                </button>
            </div>
            {/* SINGLE POPUP OVERLAY INSTANCE (PARENTS ROOT) */}
            {activeTooltip && (
                <div
                    style={{
                        position: 'fixed',
                        top: `${activeTooltip.top}px`,
                        left: `${activeTooltip.left}px`,
                        transform: activeTooltip.openDownwards ? 'none' : 'translateY(-100%)',
                        width: '300px',
                        background: '#0f172a',
                        border: '1px solid #475569',
                        padding: '1rem',
                        borderRadius: '6px',
                        zIndex: 9999,
                        boxShadow: '0 10px 20px rgba(0, 0, 0, 0.8)',
                        color: '#f8fafc',
                        pointerEvents: 'none',
                        textAlign: 'left',
                    }}
                >
                    <h4 style={{ margin: '0 0 0.25rem 0', color: '#3b82f6' }}>
                        {activeTooltip.equipment.name}
                    </h4>
                    <p style={{ margin: '0 0 0.5rem 0', fontSize: '0.85rem', color: '#cbd5e1', fontStyle: 'italic', lineBreak: 'anywhere' }}>
                        {activeTooltip.equipment.description}
                    </p>
                    <hr style={{ border: 'none', borderTop: '1px solid #334155', margin: '0.5rem 0' }} />
                    <div style={{ fontSize: '0.85rem', marginBottom: '0.25rem' }}>
                        <strong>Type:</strong> {activeTooltip.equipment.type}
                    </div>
                    <div style={{ fontSize: '0.85rem', marginBottom: '0.25rem' }}>
                        <strong>Nation:</strong> {activeTooltip.equipment.nationality}
                    </div>
                    <div style={{ fontSize: '0.85rem', marginBottom: '0.25rem' }}>
                        <strong>Range:</strong> {activeTooltip.equipment.range || 'N/A'}
                    </div>
                    <div style={{ fontSize: '0.85rem' }}>
                        <strong>Base Stats:</strong> {renderStats(activeTooltip.equipment.baseStats) || 'None'}
                    </div>
                </div>
            )}
        </div>

    );
};

// --- Subcomponent: Individual Equipment Row ---
interface EquipmentSlotProps {
    equipment: RosterEquipment;
    indexOnPage: number;
    isSelected: boolean;
    onToggleSelect: (id: number) => void;
    onShowTooltip: (equipment: RosterEquipment, rect: DOMRect, openDownwards: boolean) => void;
    onHideTooltip: () => void;
}

export const EquipmentSlot = ({ equipment, indexOnPage, isSelected, onToggleSelect,
    onShowTooltip,
    onHideTooltip
}: EquipmentSlotProps) => {
    const [isHovered, setIsHovered] = useState(false);

    const renderStats = (stats: EquipmentStats) => {
        if (!stats || Object.keys(stats).length === 0) return '';
        return Object.entries(stats)
            .map(([key, val]) => {
                const mappedLabel = STAT_ABBREVIATIONS[key as StatKey] || key.toUpperCase();
                return `${mappedLabel}: ${val}`;
            })
            .join(' | ');
    };

    const handleRowClick = () => {
        if (!equipment.isLocked) {
            onToggleSelect(equipment.id);
        }
    };

    const openDownwards = indexOnPage < 5;

    const cellStyle: React.CSSProperties = {
        background: isSelected ? '#1e3a8a' : '#1e293b',
        borderTop: `1px solid ${isSelected ? '#3b82f6' : '#334155'}`,
        borderBottom: `1px solid ${isSelected ? '#3b82f6' : '#334155'}`,
        verticalAlign: 'middle',
    };

    const sectionStyle: React.CSSProperties = {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        textAlign: 'left',
        justifyContent: 'center',
        minWidth: 0,
        width: '100%',
    };

    const truncateStyle: React.CSSProperties = {
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        color: '#f8fafc',
        width: '100%',
        textAlign: 'left',
    };

    const detailsCellRef = useRef<HTMLDivElement>(null);
    const handleMouseEnter = () => {
        if (detailsCellRef.current) {
            const rect = detailsCellRef.current.getBoundingClientRect();
            onShowTooltip(equipment, rect, openDownwards);
        }
    };

    return (
        <tr
            onClick={handleRowClick}
            style={{
                cursor: equipment.isLocked ? 'not-allowed' : 'pointer',
                transition: 'background 0.15s ease',
            }}
        >
            {/* 1. Lock Icon */}
            <td
                style={{
                    ...cellStyle,
                    borderLeft: `1px solid ${isSelected ? '#3b82f6' : '#334155'}`,
                    borderTopLeftRadius: '6px',
                    borderBottomLeftRadius: '6px',
                    justifyContent: 'center'
                }}
            >
                <div style={{ display: 'flex', justifyContent: 'center' }}>
                    {!equipment.isLocked ? (
                        <PadlockIcon style={{ width: '1rem', height: '1rem', color: '#ef4444' }} />
                    ) : (
                        <div style={{ width: '1rem', height: '1rem' }} />
                    )}
                </div>
            </td>

            {/* 2. Name & Upgrade Level */}
            <td style={cellStyle}>
                <div style={sectionStyle}>
                    <span style={truncateStyle}>
                        {equipment.name}
                        {equipment.upgradeLevel > 1 && (
                            <span style={{ marginLeft: '0.4rem', color: '#f59e0b', fontWeight: 'bold' }}>
                                ★{equipment.upgradeLevel}
                            </span>
                        )}
                    </span>
                </div>
            </td>

            {/* 3. Rarity Grade */}
            <td style={cellStyle}>
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', width: '100%' }}>
                    <span
                        style={{
                            color: '#f8fafc',
                            fontWeight: 'bold',
                            fontSize: '0.85rem',
                            background: '#334155',
                            padding: '0.1rem 0.4rem',
                            borderRadius: '4px',
                            textAlign: 'center',
                        }}
                    >
                        {getRarityGrade(equipment.rarity)}
                    </span>
                </div>
            </td>

            {/* 4. Details Popover */}
            <td style={cellStyle}>
                <div
                    ref={detailsCellRef}
                    style={{ ...sectionStyle }}
                    onMouseEnter={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            onShowTooltip(equipment, rect, openDownwards);
        }}
                    onMouseLeave={onHideTooltip}
                >
                    <div style={{ ...truncateStyle, cursor: 'help' }}>
                        {renderStats(equipment.baseStats) || '---'}
                    </div>
                    {/* 
                    {isHovered && (
                        <div
                            style={{
                                position: 'absolute',
                                top: openDownwards ? '125%' : 'auto',
                                bottom: openDownwards ? 'auto' : '125%',
                                left: 0,
                                width: 'auto',
                                background: '#0f172a',
                                border: '1px solid #475569',
                                padding: '1rem',
                                borderRadius: '6px',
                                zIndex: 999,
                                boxShadow: '0 10px 20px rgba(0, 0, 0, 0.8)',
                                color: '#f8fafc',
                                pointerEvents: 'none',
                                textAlign: 'left',
                            }}
                        >
                            <h4 style={{ margin: '0 0 0.25rem 0', color: '#3b82f6' }}>{equipment.name}</h4>
                            <p
                                style={{
                                    fontSize: '0.85rem',
                                    color: '#cbd5e1',
                                    fontStyle: 'italic',
                                    lineBreak: 'anywhere',
                                }}
                            >
                                {equipment.description}
                            </p>
                            <hr style={{ border: 'none', borderTop: '1px solid #334155'}} />
                            <div style={{ fontSize: '0.85rem'}}>
                                <strong>Type:</strong> {equipment.type}
                            </div>
                            <div style={{ fontSize: '0.85rem' }}>
                                <strong>Nation:</strong> {equipment.nationality}
                            </div>
                            <div style={{ fontSize: '0.85rem'}}>
                                <strong>Range:</strong> {equipment.range || 'N/A'}
                            </div>
                            <div style={{ fontSize: '0.85rem' }}>
                                <strong>Base Stats:</strong> {renderStats(equipment.baseStats) || 'None'}
                            </div>
                        </div>
                    )} */}
                </div>
            </td>

            {/* 5. Checkbox Input */}
            <td
                style={{
                    ...cellStyle,
                    borderRight: `1px solid ${isSelected ? '#3b82f6' : '#334155'}`,
                    borderTopRightRadius: '6px',
                    borderBottomRightRadius: '6px',
                    paddingRight: '1.25rem',
                }}
            >
                <div
                    style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center' }}
                    onClick={(e) => e.stopPropagation()}
                >
                    <input
                        type="checkbox"
                        checked={isSelected}
                        disabled={equipment.isLocked}
                        onChange={handleRowClick}
                        style={{
                            cursor: equipment.isLocked ? 'not-allowed' : 'pointer',
                        }}
                    />
                </div>
            </td>
        </tr>
    );
};