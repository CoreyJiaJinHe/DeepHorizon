import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
    NATIONALITY_MAP,
    type Nationality,
    type RosterEquipment,
    getRarityGrade
} from '@deephorizon/shared';
import { PadlockIcon } from '../../shared_components/stat_icons/PadlockIcon.tsx';
import { type BaseApiProps } from './types'
import { usePagination } from '../../../hooks/useTablePagination.ts'
import { fetchPlayerEquipmentRoster, filterAndSortEquipmentRoster } from '../../../hooks/useEquipmentRoster.ts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { EquipmentFilterSelect, type FilterTag } from '../../shared_components/EquipmentFilterSelect.tsx';
import { EquipmentTooltip, renderStats } from './EquipmentTooltip.tsx';
import { useEquipmentTooltip } from '../../../hooks/useEquipmentTooltip.ts';

// Columns for the table (inserted 70px for Nation while keeping all existing original widths intact)
const COLUMN_WIDTHS = ['36px', '25%', '70px', '90px', 'auto', 'max-content'];

// --- Main Component ---
export const EquipmentDisassemblyPanel = ({
    apiUrl,
    isLoading,
    setIsLoading,
    setError,
}: BaseApiProps) => {
    const queryClient = useQueryClient();
    const [selectedEquipmentIds, setSelectedEquipmentIds] = useState<number[]>([]);
    const [activeFilter, setActiveFilter] = useState<FilterTag>('all');

    const containerRef = useRef<HTMLDivElement>(null);

    // TanStack Query Implementation
    const {
        data: playerEquipmentRoster = [],
        isLoading: isQueryLoading,
        error: queryError,
    } = useQuery({
        queryKey: ['playerEquipmentRoster'],
        queryFn: () => fetchPlayerEquipmentRoster(apiUrl),
    });
    
    // Sync Query Loading & Error states back to parent controls
    useEffect(() => {
        setIsLoading(isQueryLoading);
    }, [isQueryLoading, setIsLoading]);

    useEffect(() => {
        if (queryError) {
            setError(queryError instanceof Error ? queryError.message : 'Failed to load equipment roster data.');
        } else {
            setError(null);
        }
    }, [queryError, setError]);

    // Reset pagination when filter changes
    useEffect(() => {
        setCurrentPage(0);
    }, [activeFilter]);
    // Filter Logic
    const filteredRoster = useMemo(() => {
        return filterAndSortEquipmentRoster({
            roster: playerEquipmentRoster,
            activeFilter,
        });
    }, [playerEquipmentRoster, activeFilter]);

    //Table Pagination
    const {
        currentPage,
        setCurrentPage,
        totalPages,
        paddedItems: paddedRoster,
        handleWheelPagination,
    } = usePagination({
        items: filteredRoster,
    });

    // Disassemble Handler
    const handleDisassembleSelected = async () => {
        if (selectedEquipmentIds.length === 0) {
            alert("No items selected for disassembly.");
            return;
        }

        console.log("Sending IDs to backend for disassembly:", selectedEquipmentIds);

        try {
            setIsLoading(true);
            const response = await fetch(`${apiUrl}/api/player/disassemble-equipment`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ equipmentIds: selectedEquipmentIds }),
            });

            if (!response.ok) throw new Error('Failed to process disassembly.');

            alert(`Successfully requested disassembly for ${selectedEquipmentIds.length} items!`);
            // Invalidate and refetch roster from server
            await queryClient.invalidateQueries({ queryKey: ['playerEquipmentRoster'] });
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
    // Reusable Tooltip Hook
    const { activeTooltip, handleShowTooltip, handleHideTooltip } = useEquipmentTooltip(containerRef);

    return (
        <div
            ref={containerRef}
            onWheel={handleWheelPagination}
            style={{
                position: 'relative',
                display: 'flex',
                flexDirection: 'column',
                gap: '1rem',
                width: '100%',
                maxWidth: '1250px',
                margin: '0 auto',
                fontFamily: 'sans-serif',
                height: '100%',
                boxSizing: 'border-box',
                padding: '16px',
            }}
        >
            <h2 style={{
                fontSize: '1.25rem',
                fontWeight: '700',
                padding: '0.5rem 0',
                flexShrink: '0',
                color: 'var(--color-text, #0f172a)'
            }}>Equipment Recycler</h2>
            {/* Table Container */}
            <div style={{ width: '100%', flex: 1, minHeight: 0, overflow: 'hidden' }}>
                <table
                    style={{
                        width: '100%',
                        height: '100%',
                        borderCollapse: 'separate',
                        borderSpacing: '0 0.2rem',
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
                                fontSize: '0.9rem',
                                textTransform: 'uppercase',
                                fontWeight: 'bold',
                                letterSpacing: '0.05em',
                                height: '2.2rem',
                            }}
                        >
                            <th />
                            <th style={{ textAlign: 'left' }}>Name</th>
                            <th style={{ textAlign: 'center' }}>Nation</th>
                            <th style={{ textAlign: 'center' }}>Rarity</th>
                            <th style={{ textAlign: 'left' }}>Item Details</th>
                            <th style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                                <EquipmentFilterSelect
                                    value={activeFilter}
                                    onChange={setActiveFilter}
                                />
                            </th>
                        </tr>
                    </thead>

                    <tbody style={{ height: 'calc(100% - 2.2rem)' }}>
                        {paddedRoster.map((item, idx) => (
                            <EquipmentCard
                                key={item ? item.id : `spacer-${idx}`}
                                equipment={item}
                                indexOnPage={idx}
                                isSelected={item ? selectedEquipmentIds.includes(item.id) : false}
                                onToggleSelect={handleToggleSelect}
                                onShowTooltip={handleShowTooltip}
                                onHideTooltip={handleHideTooltip}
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
                    borderTop: '1px solid #000000',
                    marginTop: 'auto',
                    flexShrink: 0,
                }}
            >
                <span style={{}}>
                    Page {filteredRoster.length === 0 ? 0 : currentPage + 1} of {totalPages} (Scroll to page)
                </span>
                <button
                    onClick={handleDisassembleSelected}
                    disabled={selectedEquipmentIds.length === 0 || isLoading}
                    style={{
                        background: selectedEquipmentIds.length === 0 ? '#475569' : '#ef4444',
                        color: '#fff',
                        padding: '0.65rem 1.4rem',
                        border: 'none',
                        borderRadius: '4px',
                        cursor: selectedEquipmentIds.length === 0 || isLoading ? 'not-allowed' : 'pointer',
                        fontWeight: 'bold',
                        fontSize: '1rem',
                        transition: 'background 0.2s ease',
                    }}
                >
                    Disassemble Selected ({selectedEquipmentIds.length})
                </button>
            </div>

            {/* SINGLE POPUP OVERLAY INSTANCE */}
            {activeTooltip && <EquipmentTooltip tooltip={activeTooltip} />}

        </div>
    );
};

// --- Subcomponent: Individual Equipment Row ---
interface EquipmentCardProps {
    equipment: RosterEquipment | null;
    indexOnPage: number;
    isSelected: boolean;
    onToggleSelect: (id: number) => void;
    onShowTooltip: (equipment: RosterEquipment, rect: DOMRect, openDownwards: boolean) => void;
    onHideTooltip: () => void;
}
export const EquipmentCard = ({
    equipment,
    indexOnPage,
    isSelected,
    onToggleSelect,
    onShowTooltip,
    onHideTooltip,
}: EquipmentCardProps) => {
    const handleRowClick = () => {
        if (equipment && !equipment.isLocked) {
            onToggleSelect(equipment.id);
        }
    };

    const openDownwards = indexOnPage < 5;

    const cellStyle: React.CSSProperties = {
        background: equipment ? (isSelected ? '#1e3a8a' : '#1e293b') : 'transparent',
        borderTop: equipment ? `1px solid ${isSelected ? '#3b82f6' : '#334155'}` : '1px solid transparent',
        borderBottom: equipment ? `1px solid ${isSelected ? '#3b82f6' : '#334155'}` : '1px solid transparent',
        verticalAlign: 'middle',
        fontSize: '1rem',
        fontWeight: 500,
        lineHeight: 1.5,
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

    return (
        <tr
            onClick={handleRowClick}
            style={{
                height: '10%',
                cursor: equipment && !equipment.isLocked ? 'pointer' : 'default',
                transition: 'background 0.15s ease',
            }}
        >
            {/* 1. Lock Icon */}
            <td
                style={{
                    ...cellStyle,
                    borderLeft: equipment ? `1px solid ${isSelected ? '#3b82f6' : '#334155'}` : '1px solid transparent',
                    borderTopLeftRadius: equipment ? '6px' : '0',
                    borderBottomLeftRadius: equipment ? '6px' : '0',
                    padding: 0,
                }}
            >
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                    {equipment && equipment.isLocked && (
                        <PadlockIcon style={{ width: '1.25rem', height: '1.25rem', color: '#ef4444' }} />
                    )}
                </div>
            </td>

            {/* 2. Name & Upgrade Level */}
            <td style={cellStyle}>
                <div style={sectionStyle}>
                    <span style={truncateStyle}>
                        {equipment ? (
                            <>
                                {equipment.name}
                                {equipment.upgradeLevel > 1 && (
                                    <span style={{ marginLeft: '0.4rem', color: '#f59e0b', fontWeight: 'bold' }}>
                                        ★{equipment.upgradeLevel}
                                    </span>
                                )}
                            </>
                        ) : (
                            '\u00A0' /* 3. Non-breaking space prevents container height collapse */
                        )}
                    </span>
                </div>
            </td>

            {/* 3. Nationality */}
            <td style={cellStyle}>
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', width: '100%' }}>
                    {equipment && (
                        <span style={{ color: '#cbd5e1', fontSize: '0.9rem', textAlign: 'center', fontWeight: 'bold' }}>
                            {NATIONALITY_MAP[equipment.nationality as Nationality] || equipment.nationality}
                        </span>
                    )}
                </div>
            </td>

            {/* 4. Rarity Grade */}
            <td style={cellStyle}>
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', width: '100%' }}>
                    {equipment && (
                        <span
                            style={{
                                color: '#f8fafc',
                                fontWeight: 'bold',
                                fontSize: '0.9rem',
                                borderRadius: '4px',
                                textAlign: 'center',
                            }}
                        >
                            {getRarityGrade(equipment.rarity)}
                        </span>
                    )}
                </div>
            </td>

            {/* 5. Details Popover */}
            <td style={cellStyle}>
                <div
                    ref={detailsCellRef}
                    style={sectionStyle}
                    onMouseEnter={(e) => {
                        if (!equipment) return;
                        const rect = e.currentTarget.getBoundingClientRect();
                        onShowTooltip(equipment, rect, openDownwards);
                    }}
                    onMouseLeave={onHideTooltip}
                >
                    <div style={{ ...truncateStyle, cursor: equipment ? 'help' : 'default' }}>
                        {equipment ? (renderStats(equipment) || '---') : ''}
                    </div>
                </div>
            </td>

            {/* 6. Checkbox Input */}
            <td
                style={{
                    ...cellStyle,
                    borderRight: equipment ? `1px solid ${isSelected ? '#3b82f6' : '#334155'}` : '1px solid transparent',
                    borderTopRightRadius: equipment ? '6px' : '0',
                    borderBottomRightRadius: equipment ? '6px' : '0',
                    paddingRight: '0.5rem',
                }}
            >
                <div
                    style={{
                        display: 'flex',
                        justifyContent: 'flex-end',
                        alignItems: 'center',
                        width: '100%',
                        visibility: equipment ? 'visible' : 'hidden', /* Keeps checkbox dimensions without rendering */
                    }}
                    onClick={(e) => e.stopPropagation()}
                >
                    <input
                        type="checkbox"
                        checked={isSelected}
                        disabled={!equipment || equipment.isLocked}
                        onChange={handleRowClick}
                        style={{
                            width: '1rem',
                            height: '1rem',
                            cursor: equipment?.isLocked ? 'not-allowed' : 'pointer',
                        }}
                    />
                </div>
            </td>
        </tr>
    );
};