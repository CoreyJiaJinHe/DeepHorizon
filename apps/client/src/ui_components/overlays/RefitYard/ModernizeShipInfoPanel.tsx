import {calculateShipModernization, type  PlayerRosterEntry, calculateLuckBulkModernization, calculateBulkModernization, SHIP_STAT_MATRIX,type  BaseStatKey, STAT_CAP_KEYS, type PlayerRoster } from "@deephorizon/shared";
import { useQueryClient, useMutation } from "@tanstack/react-query";
import React, { useMemo, useState } from "react";
import { useEffectiveShipStats } from "../../../hooks/useEffectiveShipStats";
import { getStatIcon } from "../../shared_components/stat_icons/IconMatrix";
import { ModalBackdrop } from "../../shared_components/ModalBackdrop";
import { ShipRosterTable } from "../../shared_components/ShipRosterTable";
import { StarRating } from "../../shared_components/StarRatingComponent";
import { formatShipType } from "../../../hooks/formatShipType";
import { DrawerBackdrop } from "../../shared_components/DrawerBackdrop";

export interface ModernizationYieldItem {
    stats: BaseStatKey;
    amount: number;
}

export interface FodderShipCardProps {
    shipData: PlayerRosterEntry
    onClick?: () => void;
    isSelected?: boolean;
}

export const FodderShipCard: React.FC<FodderShipCardProps> = ({
    shipData,
    onClick,
    isSelected = false,
}) => {
    const [imageError, setImageError] = useState(false);

    if (!shipData) return null;
    console.log("FodderShipCard", shipData)

    // 1. Calculate the dynamic yield for this fodder ship
    const shipYields = calculateShipModernization(
        shipData.shipType,
        shipData.level
    );

    // 2. Map calculated yields to SHIP_STAT_MATRIX metadata for abbreviations
    const activeYields = shipYields
        .map((yieldItem) => {
            const statMeta = SHIP_STAT_MATRIX.find(
                (stat) => stat.baseKey === yieldItem.stats
            );
            return {
                baseKey: yieldItem.stats,
                abbreviation: statMeta?.abbreviation ?? yieldItem.stats.toUpperCase(),
                amount: yieldItem.amount,
            };
        })
        .filter((stat) => stat.amount > 0);


    return (
        <div
            onClick={onClick}
            style={{
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'center',
                boxSizing: 'border-box',
                width: '100%',
                height: '90px',
                padding: '8px',
                gap: '10px',
                border: isSelected ? '2px solid #3b82f6' : '1px solid #cbd5e1',
                borderRadius: '8px',
                backgroundColor: isSelected ? 'rgba(59, 130, 246, 0.12)' : 'rgba(241, 245, 249, 0.6)',
                cursor: onClick ? 'pointer' : 'default',
                transition: 'all 0.15s ease',
                userSelect: 'none',
            }}
        >
            {/* ================= LEFT: Image Container ================= */}
            <div
                style={{
                    width: '72px',
                    height: '100%',
                    flexShrink: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: '6px',
                    overflow: 'hidden',
                    backgroundColor: 'rgba(203, 213, 225, 0.4)',
                }}
            >
                {shipData.imageUrl && !imageError ? (
                    <img
                        src={shipData.imageUrl}
                        alt={shipData.name}
                        onError={() => setImageError(true)}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                ) : (
                    <span style={{ fontSize: '0.7rem', color: '#64748b' }}>No Artwork Available</span>
                )}
            </div>

            {/* ================= RIGHT: Ship Details & Modernization Yield ================= */}
            <div
                style={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    height: '100%',
                    minWidth: 0,
                }}
            >
                {/* Header Row: Name & Level */}
                <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '6px' }}>
                    <span
                        style={{
                            fontWeight: '600',
                            fontSize: '1rem',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                            minWidth: 0,
                            color: 'var(--color-text, #f8fafc)'
                        }}
                        title={shipData.name}
                    >
                        {shipData.name}
                    </span>
                    <span
                        style={{
                            fontSize: '1rem',
                            fontWeight: '600',
                            color: 'var(--color-text, #f8fafc',
                            flexShrink: 0,
                            whiteSpace: 'nowrap',
                        }}
                    >
                        Lvl {shipData.level}
                    </span>
                </div>

                {/* Star Rating */}
                <div style={{ display: 'flex', alignItems: 'center' }}>
                    <StarRating rating={shipData.limitBreakCount} size={10} />
                </div>

                {/* Modernization Stat Yields Container */}
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        flexWrap: 'wrap',
                        fontSize: '0.7rem',
                        fontWeight: '600',
                        color: '#10b981',
                        marginTop: 'auto',
                        overflow: 'hidden',
                        maxHeight: '20px',
                    }}
                >
                    {activeYields.length > 0 ? (
                        activeYields.map(({ baseKey, abbreviation, amount }) => (
                            <span key={baseKey}>
                                +{amount} {abbreviation}
                            </span>
                        ))
                    ) : (
                        <span style={{ color: '#94a3b8' }}>No Yield</span>
                    )}
                </div>
            </div>
        </div>
    );
};


// --- Color Constants ---
const CAP_HIGHLIGHT_COLOR = '#f97316'; // Orange-red for baseline maxed/capped stat
const CAP_BLOCKED_COLOR = '#ef4444';   // Pure red for blocked yield (+0)
const IMPROVED_COLOR = '#4ade80';      // Green for stat gain

export interface StatGridRow {
    key: string;
    label: string;
    icon: React.ComponentType<{ className?: string; size?: number }> | null;
    // Baseline state
    baseValue: number | string;
    isAtMaxCap: boolean;
    // Modernized Preview state
    previewValue: number | string;
    diff: string | null;
    valueColor: string;
    diffColor: string;
}

interface UseModernizeStatGridProps {
    shipData: any;
    effectiveStats: Record<string, any> | null;
    effectiveSpeed?: number | string;
    effectiveRange?: number | string;
    previewStats: Record<string, any>;
    selectedFodder: PlayerRosterEntry[];
    isLuckIncreaseMode: boolean;
}

export const useModernizeStatGrid = ({
    shipData,
    effectiveStats,
    effectiveSpeed,
    effectiveRange,
    previewStats,
    selectedFodder,
    isLuckIncreaseMode,
}: UseModernizeStatGridProps): StatGridRow[] => {
    return useMemo(() => {
        if (!shipData || !effectiveStats) return [];

        const targetRecord = shipData as Record<string, any>;

        // 1. Compute potential yields map once
        let potentialYields: Record<string, number> = {};
        if (selectedFodder.length > 0) {
            if (isLuckIncreaseMode) {
                const luckYield = calculateLuckBulkModernization(
                    selectedFodder.map((fodder) => ({
                        shipType: fodder.shipType,
                        level: fodder.level ?? 1,
                        originalShipCode: fodder.originalShipCode,
                        isDuplicate:
                            fodder.originalShipCode === shipData.originalShipCode ||
                            fodder.name === shipData.name,
                    })),
                    shipData.originalShipCode
                );
                potentialYields['luck'] = luckYield.amount;
            } else {
                const bulkYields = calculateBulkModernization(
                    selectedFodder.map((fodder) => ({
                        shipType: fodder.shipType,
                        level: fodder.level ?? 1,
                    }))
                );
                bulkYields.forEach(({ stats, amount }) => {
                    potentialYields[stats] = amount;
                });
            }
        }

        // 2. Map standard modernizable stats
        const standardRows: StatGridRow[] = SHIP_STAT_MATRIX.map(({ baseKey, currentKey, abbreviation }) => {
            //const currentStatKey = `current${baseKey.charAt(0).toUpperCase()}${baseKey.slice(1)}`;
            const currentStatKey = currentKey as keyof PlayerRosterEntry
            
            const currVal = effectiveStats[currentStatKey] ?? 0;
            const previewVal = previewStats[currentStatKey] ?? currVal;
            const isImproved = previewVal > currVal;

            // Stat Cap resolution
            const statKey = baseKey as BaseStatKey;

            //TODO: DONE! LimitBreakCount is applied directly inside PlayerRoster.
            const capKey = STAT_CAP_KEYS?.[statKey];
            const baseField = statKey === 'hp' ? 'bonusCapHP' : currentStatKey;
            const rawBaseVal = targetRecord[baseField] ?? 0;
            const maxCapVal = capKey ? (targetRecord[capKey] ?? 999) : 999;
            const isAtMaxCap = capKey ? rawBaseVal >= maxCapVal : false;
            const potential = potentialYields[baseKey] ?? 0;
            const isCappedBlocked = selectedFodder.length > 0 && potential > 0 && !isImproved;

            let diff: string | null = null;
            let valueColor = 'inherit';
            let diffColor = IMPROVED_COLOR;

            if (isImproved) {
                diff = `+${previewVal - currVal}`;
                valueColor = IMPROVED_COLOR;
                diffColor = IMPROVED_COLOR;
            } else if (isCappedBlocked) {
                diff = '+0';
                valueColor = CAP_BLOCKED_COLOR;
                diffColor = CAP_BLOCKED_COLOR;
            } else if (isAtMaxCap) {
                valueColor = CAP_HIGHLIGHT_COLOR;
            }

            return {
                key: baseKey,
                label: abbreviation,
                icon: getStatIcon(baseKey),
                baseValue: currVal,
                isAtMaxCap,
                previewValue: previewVal,
                diff,
                valueColor,
                diffColor,
            };
        });

        // 3. Append static non-modernizable attributes
        const staticRows: StatGridRow[] = [
            {
                key: 'aircraftCount',
                label: 'Aircraft',
                icon: getStatIcon('aircraftCount'),
                baseValue: shipData?.maxAircraftCount ?? 0,
                isAtMaxCap: false,
                previewValue: shipData?.maxAircraftCount ?? 0,
                diff: null,
                valueColor: 'lightblue',
                diffColor: 'inherit',
            },
            {
                key: 'speed',
                label: 'Speed',
                icon: getStatIcon('speed'),
                baseValue: effectiveSpeed ?? shipData?.speed ?? '-',
                isAtMaxCap: false,
                previewValue: effectiveSpeed ?? shipData?.speed ?? '-',
                diff: null,
                valueColor: 'inherit',
                diffColor: 'inherit',
            },
            {
                key: 'range',
                label: 'Range',
                icon: getStatIcon('range'),
                baseValue: effectiveRange ?? shipData?.range ?? '-',
                isAtMaxCap: false,
                previewValue: effectiveRange ?? shipData?.range ?? '-',
                diff: null,
                valueColor: 'inherit',
                diffColor: 'inherit',
            },
        ];

        return [...standardRows, ...staticRows];
    }, [shipData, effectiveStats, effectiveSpeed, effectiveRange, previewStats, selectedFodder, isLuckIncreaseMode]);
};

interface ModernizeStatGridDisplayProps {
    rows: StatGridRow[];
    mode: 'baseline' | 'preview';
    hasFodderSelected?: boolean;
}

export const ModernizeStatGridDisplay: React.FC<ModernizeStatGridDisplayProps> = ({
    rows,
    mode,
    hasFodderSelected = false,
}) => {
    const isBaseline = mode === 'baseline';

    const boxStyle: React.CSSProperties = {
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr) auto',
        gap: '8px 12px',
        alignItems: 'center',
        width: '100%',
        boxSizing: 'border-box',
        backgroundColor: isBaseline ? 'rgba(30, 41, 59, 0.5)' : 'rgba(15, 23, 42, 0.6)',
        padding: '12px',
        borderRadius: '8px',
        border: !isBaseline && hasFodderSelected
            ? '1px solid rgba(56, 189, 248, 0.35)'
            : '1px solid rgba(255, 255, 255, 0.08)',
    };

    return (
        <div style={boxStyle}>
            {rows.map((row) => {
                const StatIcon = row.icon;
                const displayValue = isBaseline ? row.baseValue : row.previewValue;
                const valueColor = isBaseline
                    ? (row.isAtMaxCap ? CAP_HIGHLIGHT_COLOR : 'inherit')
                    : row.valueColor;

                return (
                    <React.Fragment key={isBaseline ? row.key : `mod-${row.key}`}>
                        {/* Label & Icon */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                            {StatIcon && <StatIcon size={16} />}
                            <span
                                style={{
                                    fontSize: '0.8rem',
                                    color: '#cbd5e1',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                }}
                            >
                                {row.label}
                            </span>
                        </div>

                        {/* Value & Diff Tag */}
                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'flex-end',
                                gap: '4px',
                                paddingRight: '4px',
                            }}
                        >
                            <span
                                style={{
                                    fontSize: '0.85rem',
                                    fontWeight: '600',
                                    color: valueColor,
                                    fontVariantNumeric: 'tabular-nums',
                                }}
                            >
                                {displayValue}
                            </span>
                            {!isBaseline && row.diff && (
                                <span
                                    style={{
                                        fontSize: '0.7rem',
                                        fontWeight: 'bold',
                                        color: row.diffColor,
                                    }}
                                >
                                    ({row.diff})
                                </span>
                            )}
                        </div>
                    </React.Fragment>
                );
            })}
        </div>
    );
};

export interface ModernizeShipInfoPanelProps {
    apiUrl: string;
    shipRoster: PlayerRoster;
    shipData: PlayerRosterEntry | null;
    isSubmitting?: boolean;
    closeModal: any;
    onSuccess?: () => void;
}

export const ModernizeShipInfoPanel: React.FC<ModernizeShipInfoPanelProps> = ({
    apiUrl,
    shipRoster,
    shipData,
    isSubmitting: isExternalUpdating,
    closeModal,
    onSuccess,
}) => {
    console.log("This is ModernizeShipInfoPanel:", shipData);

    const queryClient = useQueryClient();

    const [imageError, setImageError] = useState(false);
    const [selectedFodder, setSelectedFodder] = useState<PlayerRosterEntry[]>([]);
    const [hoveredSlotIndex, setHoveredSlotIndex] = useState<number | null>(null);
    const [isShipSelectionPanelOpen, setIsShipSelectionPanelOpen] = useState<boolean>(false);
    const [isLuckIncreaseMode, setIsLuckIncreaseMode] = useState(false);

    const { effectiveStats, effectiveSpeed, effectiveRange } = useEffectiveShipStats(shipData);

    // Compute modernizable preview stats dynamically based on selected fodder ships
    const previewStats = useMemo(() => {
        if (!shipData || !effectiveStats) return {};

        const updated = { ...effectiveStats };
        if (selectedFodder.length === 0) return updated;

        const targetRecord = shipData as Record<string, any>;

        if (isLuckIncreaseMode) {
            // Luck modernization mode: +1 luck per duplicate ship fodder
            // Pure Duplicate Luck Mode
            const luckYield = calculateLuckBulkModernization(
                selectedFodder.map((fodder) => ({
                    shipType: fodder.shipType,
                    level: fodder.level ?? 1,
                    originalShipCode: fodder.originalShipCode,
                    isDuplicate:
                        fodder.originalShipCode === shipData.originalShipCode ||
                        fodder.name === shipData.name,
                })),
                shipData.originalShipCode
            );

            const baseLuck = targetRecord.currentLuck ?? 0;
            const capLuck = targetRecord[STAT_CAP_KEYS.luck] ?? 99;

            // Calculate allowed gain on base luck
            const newBaseLuck = Math.min(capLuck, baseLuck + luckYield.amount);
            const actualGain = newBaseLuck - baseLuck;

            const currentEffectiveLuck = updated.currentLuck ?? baseLuck;
            updated.currentLuck = currentEffectiveLuck + actualGain;
        } else {
            // Standard stat modernization yield calculation
            const bulkYields = calculateBulkModernization(
                selectedFodder.map((fodder) => ({
                    shipType: fodder.shipType,
                    level: fodder.level ?? 1,
                }))
            );

            bulkYields.forEach(({ stats, amount }) => {
                if (amount <= 0) return;

                const statKey = stats as BaseStatKey;
                const capKey = STAT_CAP_KEYS[statKey];

                // Resolve base stat field on shipData ('hp' maps to 'bonusCapHP', others map to 'current<Stat>')
                const baseField =
                    statKey === 'hp'
                        ? 'bonusCapHP'
                        : `current${statKey.charAt(0).toUpperCase()}${statKey.slice(1)}`;

                const rawBaseVal = targetRecord[baseField] ?? 0;
                const maxCapVal = targetRecord[capKey] ?? 999;

                // 1. Calculate the actual net gain allowed on the base stat
                const newBaseVal = Math.min(maxCapVal, rawBaseVal + amount);
                const actualGain = newBaseVal - rawBaseVal;

                if (actualGain <= 0) return;

                // 2. Add net gain to effectiveStats key (preserving equipment bonuses)
                const effectiveField =
                    statKey === 'hp'
                        ? (updated.maxHp !== undefined ? 'maxHp' : 'bonusCapHP')
                        : baseField;

                if (updated[effectiveField] !== undefined) {
                    updated[effectiveField] = (updated[effectiveField] ?? 0) + actualGain;
                }
            });
        }

        return updated;
    }, [shipData, effectiveStats, selectedFodder, isLuckIncreaseMode]);
    console.log("ShipData in ModernizeShipInfoPanel", shipData)
    // Consolidated grid row processing hook
    const gridRows = useModernizeStatGrid({
        shipData,
        effectiveStats,
        effectiveSpeed,
        effectiveRange,
        previewStats,
        selectedFodder,
        isLuckIncreaseMode,
    });

    // Co-located API route call
    const modernizeMutation = useMutation({
        mutationFn: async (unequipFirst: boolean) => {
            if (!shipData) return;
            const response = await fetch(`${apiUrl}/api/player/ship-modernization-request`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({
                    targetPlayerShipId: shipData.playerShipId,
                    targetPlayerFodderShipIds: selectedFodder.map((s) => s.playerShipId),
                    isLuckMode: isLuckIncreaseMode,
                    unequipFirst,
                }),
            });
            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.message || 'Failed to modernize ship.');
            }

            return response.json();
        },
        onSuccess: () => {
            // 1. Invalidate queries to trigger background sync across fleets & roster
            queryClient.invalidateQueries({ queryKey: ['playerFleetsData'] });
            queryClient.invalidateQueries({ queryKey: ['playerRosterData'] });

            // 2. Clear selected fodder slots
            setSelectedFodder([]);

            // 3. Pass updated ship object to parent callback so local state updates immediately
            onSuccess?.();
        },
    });

    if (!shipData) {
        return (
            <div
                style={{
                    zIndex: '1001',
                    position: 'fixed',
                    top: '0',
                    right: '0',
                    width: '1200px',
                    height: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'var(--bg-overlay, rgba(15, 23, 42, 0.95))',
                    margin: 0,
                    padding: '24px',
                    boxSizing: 'border-box',
                    borderLeft: '1px solid #334155',
                }}
            >
                <h1 style={{ color: 'var(--color-text, #f8fafc)', fontSize: '1.25rem' }}>
                    There is no active ship data.
                </h1>
            </div>
        );
    }

    const handleRemoveFodder = (indexToRemove: number) => {
        setSelectedFodder((prev) => prev.filter((_, idx) => idx !== indexToRemove));
    };

    const handleAddFodder = (shipToAdd: PlayerRosterEntry) => {
        setSelectedFodder((prev) => {
            // Stop if maximum 5 slots are already filled
            if (prev.length >= 5) return prev;

            // Optional: Prevent adding the exact same ship instance twice
            if (prev.some((ship) => ship.playerShipId === shipToAdd.playerShipId)) {
                return prev;
            }

            return [...prev, shipToAdd];
        });

        setIsShipSelectionPanelOpen(false)
    };
    // Compute disabled ship IDs for the selection panel/roster table
    const disabledShipIds = useMemo(() => {
        if (!shipRoster) return [];

        const selectedFodderIds = new Set<number>(
            selectedFodder.map((ship) => ship.playerShipId)
        );

        return shipRoster
            .filter((ship) => {
                // Rule 1: The ship being modernized cannot feed into itself
                const isTargetShip = shipData ? ship.playerShipId === shipData.playerShipId : false;

                // Rule 2: Locked ships
                const isLocked = ship.isLocked;

                // Rule 3: Ships assigned to a fleet
                const isAssigned = ship.assignedFleetNumber !== undefined && ship.assignedFleetNumber !== null;

                // Rule 4: Ships already added to fodder slots
                const isAlreadySelected = selectedFodderIds.has(ship.playerShipId);
                // Rule 5: Luck Mode restriction - disable non-duplicate ships
                const isNonDuplicateInLuckMode = isLuckIncreaseMode && shipData
                    ? ship.originalShipCode !== shipData.originalShipCode
                    : false;
                return isTargetShip || isLocked || isAssigned || isAlreadySelected || isNonDuplicateInLuckMode;
            })
            .map((ship) => ship.playerShipId);
    }, [shipRoster, shipData, selectedFodder, isLuckIncreaseMode]);

    const handleLuckModeToggle = (enableLuckMode: boolean) => {
        setIsLuckIncreaseMode(enableLuckMode);

        // When enabling Luck Mode, automatically strip out non-duplicate ships from selectedFodder
        if (enableLuckMode && shipData) {
            setSelectedFodder((prev) =>
                prev.filter((ship) => ship.originalShipCode === shipData.originalShipCode)
            );
        }
    };

    const areAllDuplicates = selectedFodder.length > 0 && selectedFodder.every(
        (fodder) => fodder.originalShipCode === shipData.originalShipCode || fodder.name === shipData.name
    );

    const isUpdating = modernizeMutation.isPending || Boolean(isExternalUpdating);

    return (
        <DrawerBackdrop
            onClose={closeModal}
            // Central source of truth: dismissal is blocked while submitting form.
            dismissible={!isUpdating}
            // Side alignment for the drawer panel
            side="right"
            // Refit context z-index token override.
            style={{ zIndex: 1000 }} 
        >
            <div
                style={{
                    zIndex: '1001',
                    width: '1200px',
                    height: '100%',
                    display: 'flex',
                    background: 'var(--bg-overlay, #0f172a)',
                    color: '#f8fafc',
                    margin: 0,
                    padding: '24px',
                    boxSizing: 'border-box',
                    gap: '24px',
                    borderLeft: '1px solid #334155',
                    boxShadow: '-8px 0 24px rgba(0, 0, 0, 0.5)',
                    opacity: isUpdating ? 0.6 : 1,
                    pointerEvents: isUpdating ? 'none' : 'auto',
                    transition: 'opacity 0.2s ease',
                }}
            >
                {/* ========================================================================= */}
                {/* LEFT SIDE: Artwork & Stats Sub-panels (~70% width)                        */}
                {/* ========================================================================= */}
                <div
                    style={{
                        flex: '7',
                        minWidth: 0,
                        display: 'flex',
                        gap: '16px',
                        alignItems: 'stretch', // Fills artwork to match stats box height cleanly
                        overflowY: 'auto',
                        overflowX: 'hidden',
                        paddingRight: '12px',
                        boxSizing: 'border-box',
                    }}
                >
                    {/* Sub-column 1: Full-Height Image Container with Bottom Overlay */}
                    <div
                        style={{
                            flex: '1',
                            minWidth: 0,
                            position: 'relative',
                            borderRadius: '8px',
                            overflow: 'hidden',
                            backgroundColor: 'rgba(30, 41, 59, 0.4)',
                            border: '1px solid rgba(255, 255, 255, 0.15)',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'flex-end',
                            minHeight: '100%',
                            boxSizing: 'border-box',
                        }}
                    >
                        {/* Artwork Image or Full-Bleed Fallback Placeholder */}
                        {shipData?.imageUrl && !imageError ? (
                            <>
                                <img
                                    key={shipData.imageUrl}
                                    src={shipData.imageUrl}
                                    alt={shipData.name ?? 'Ship Artwork'}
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
                                {/* Bottom Gradient Overlay for Readability */}
                                <div
                                    style={{
                                        position: 'absolute',
                                        bottom: 0,
                                        left: 0,
                                        right: 0,
                                        height: '40%',
                                        background: 'linear-gradient(to top, rgba(15, 23, 42, 0.95) 0%, transparent 100%)',
                                        pointerEvents: 'none',
                                    }}
                                />
                            </>
                        ) : (
                            <div
                                style={{
                                    position: 'absolute',
                                    top: 0,
                                    left: 0,
                                    width: '100%',
                                    height: '100%',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    backgroundColor: 'rgba(15, 23, 42, 0.6)',
                                    backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.08) 1px, transparent 1px)',
                                    backgroundSize: '16px 16px',
                                    color: '#64748b',
                                }}
                            >
                                <span style={{ fontSize: '0.85rem', fontWeight: '500', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                    No Artwork Available
                                </span>
                            </div>
                        )}

                        {/* Overlaid Info Panel (Pinned at Bottom) */}
                        <div
                            style={{
                                position: 'relative',
                                zIndex: 2,
                                margin: '12px',
                                padding: '12px 14px',
                                backgroundColor: 'rgba(15, 23, 42, 0.85)',
                                backdropFilter: 'blur(8px)',
                                borderRadius: '6px',
                                border: '1px solid rgba(255, 255, 255, 0.2)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '6px',
                                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.4)',
                                boxSizing: 'border-box',
                            }}
                        >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ fontWeight: 'bold', fontSize: '1.1rem', color: '#f8fafc' }}>
                                    {shipData.name}
                                </span>
                                <span style={{ fontWeight: '600', color: '#38bdf8' }}>Level {shipData.level}</span>
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '4px',
                                        fontSize: '0.8rem',
                                        opacity: 0.8,
                                        lineHeight: 1,
                                    }}
                                >
                                    <span>LB:</span>
                                    <StarRating rating={shipData.limitBreakCount ?? 0} size={14} />
                                </span>
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ color: '#cbd5e1' }}>{shipData.nationality}</span>
                                <span
                                    style={{
                                        backgroundColor: 'rgba(0, 0, 0, 0.6)',
                                        color: '#ffffff',
                                        padding: '2px 8px',
                                        borderRadius: '4px',
                                        fontSize: '0.75rem',
                                        fontWeight: 'bold',
                                        border: '1px solid rgba(255, 255, 255, 0.15)',
                                    }}
                                >
                                    {formatShipType(shipData.shipType)}
                                </span>
                            </div>
                        </div>
                    </div>
                    {/* Sub-column 2: Current Stats & Modernization Preview Stack */}
                    <div
                        style={{
                            flex: '1',
                            minWidth: 0,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '10px',
                            boxSizing: 'border-box',
                        }}
                    >
                        {/* 1. Baseline Current Stats Box */}
                        <ModernizeStatGridDisplay
                            rows={gridRows}
                            mode="baseline"
                        />

                        {/* Transition Divider */}
                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '8px',
                                padding: '2px 0',
                            }}
                        >
                            <div style={{ flex: 1, height: '1px', backgroundColor: 'rgba(255, 255, 255, 0.1)' }} />
                            <div
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                    color: '#38bdf8',
                                    fontSize: '0.72rem',
                                    fontWeight: 'bold',
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.05em',
                                }}
                            >
                                <span>↓ Modernized Stats Preview</span>
                            </div>
                            <div style={{ flex: 1, height: '1px', backgroundColor: 'rgba(255, 255, 255, 0.1)' }} />
                        </div>

                        {/* 2. Modernized Preview Stats Box */}
                        <ModernizeStatGridDisplay
                            rows={gridRows}
                            mode="preview"
                            hasFodderSelected={selectedFodder.length > 0}
                        />
                    </div>
                </div>

                {/* ========================================================================= */}
                {/* RIGHT SIDE: Fodder Slots (5) & Modernize Controls (~30% width)            */}
                {/* ========================================================================= */}
                <div
                    style={{
                        flex: '3',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: '16px',
                    }}
                >
                    {/* Header Title */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontWeight: 'bold', fontSize: '1.05rem', color: '#e2e8f0' }}>
                            Modernization Material ({selectedFodder.length}/5)
                        </span>
                        {selectedFodder.length > 0 && (
                            <button
                                onClick={() => !isUpdating && setSelectedFodder([])}
                                style={{
                                    background: 'transparent',
                                    border: 'none',
                                    color: isUpdating ? '#64748b' : '#ef4444',
                                    fontSize: '0.8rem',
                                    cursor: isUpdating ? 'not-allowed' : 'pointer',
                                    textDecoration: 'underline',
                                    opacity: isUpdating ? 0.5 : 1,
                                }}
                            >
                                Clear All
                            </button>
                        )}
                    </div>

                    {/* Fodder Slots */}
                    <div
                        style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '12px',
                            flex: 1,
                            overflowY: 'auto',
                            position: 'relative',
                        }}
                    >
                        {Array.from({ length: 5 }).map((_, index) => {
                            const fodderShip = selectedFodder[index] ?? null;

                            return (
                                <div
                                    key={index}
                                    onMouseEnter={() => setHoveredSlotIndex(index)}
                                    onMouseLeave={() => setHoveredSlotIndex(null)}
                                    style={{
                                        position: 'relative',
                                        width: '100%',
                                        height: '90px',
                                    }}
                                >
                                    {fodderShip ? (
                                        <div
                                            onClick={() => !isUpdating && handleRemoveFodder(index)}
                                            style={{
                                                position: 'relative',
                                                width: '100%',
                                                height: '100%',
                                                cursor: isUpdating ? 'not-allowed' : 'pointer',
                                            }}
                                        >
                                            <FodderShipCard
                                                shipData={fodderShip}
                                                isSelected={false}
                                                onClick={() => !isUpdating && handleRemoveFodder(index)}
                                            />


                                            {/* Centered Hover Overlay with REMOVE Button */}
                                            {hoveredSlotIndex === index && (
                                                <div
                                                    style={{
                                                        position: 'absolute',
                                                        top: 0,
                                                        left: 0,
                                                        width: '100%',
                                                        height: '100%',
                                                        backgroundColor: 'rgba(15, 23, 42, 0.75)',
                                                        borderRadius: '8px',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        zIndex: 5,
                                                        transition: 'all 0.15s ease',
                                                    }}
                                                >
                                                    <button
                                                        style={{
                                                            backgroundColor: '#ef4444',
                                                            color: '#ffffff',
                                                            border: 'none',
                                                            borderRadius: '6px',
                                                            padding: '6px 18px',
                                                            fontSize: '0.8rem',
                                                            fontWeight: '700',
                                                            letterSpacing: '0.05em',
                                                            textTransform: 'uppercase',
                                                            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.4)',
                                                            pointerEvents: 'none', // Allows clicks to pass through to the parent container
                                                        }}
                                                    >
                                                        REMOVE
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <div
                                            onClick={() => !isUpdating && setIsShipSelectionPanelOpen(true)}
                                            style={{
                                                width: '100%',
                                                height: '100%',
                                                boxSizing: 'border-box',
                                                border: '1px dashed rgba(255, 255, 255, 0.2)',
                                                borderRadius: '8px',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                gap: '8px',
                                                backgroundColor: 'rgba(30, 41, 59, 0.3)',
                                                color: '#94a3b8',
                                                transition: 'all 0.15s ease',
                                                cursor: isUpdating ? 'not-allowed' : 'pointer',
                                                opacity: isUpdating ? 0.6 : 1,
                                            }}
                                            onMouseEnter={(e) => {
                                                e.currentTarget.style.borderColor = 'rgba(96, 165, 250, 0.6)';
                                                e.currentTarget.style.color = '#60a5fa';
                                            }}
                                            onMouseLeave={(e) => {
                                                e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.2)';
                                                e.currentTarget.style.color = '#94a3b8';
                                            }}
                                        >
                                            <span style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>+</span>
                                            <span style={{ fontSize: '0.85rem', fontWeight: '500' }}>
                                                Select Fodder Ship #{index + 1}
                                            </span>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    {/* Bottom Controls */}
                    <div
                        style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '12px',
                            marginTop: 'auto',
                            paddingTop: '12px',
                        }}
                    >
                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                backgroundColor: 'rgba(30, 41, 59, 0.6)',
                                padding: '8px 12px',
                                borderRadius: '6px',
                                border: '1px solid rgba(255, 255, 255, 0.1)',
                            }}
                        >
                            <div style={{ display: 'flex', flexDirection: 'column', width: '250px' }}>
                                <span style={{ fontSize: '0.85rem', fontWeight: '600', color: '#f1f5f9' }}>
                                    Luck Modernization Mode
                                </span>
                                <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
                                    {areAllDuplicates
                                        ? 'Luck upgrade eligible'
                                        : 'Requires duplicate ship selections'}
                                </span>
                            </div>

                            <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', gap: '8px' }}>
                                <span style={{ fontSize: '0.8rem', color: isLuckIncreaseMode ? '#fbbf24' : '#cbd5e1' }}>
                                    {isLuckIncreaseMode ? 'ON' : 'OFF'}
                                </span>
                                <input
                                    type="checkbox"
                                    checked={isLuckIncreaseMode}
                                    disabled={isUpdating}
                                    onChange={(e) => handleLuckModeToggle(e.target.checked)}
                                    style={{ cursor: isUpdating ? 'not-allowed' : 'pointer', width: '16px', height: '16px' }}
                                />
                            </label>
                        </div>

                        <div style={{ display: 'flex', gap: '12px' }}>
                            <button
                                disabled={selectedFodder.length === 0 || isUpdating}
                                onClick={() => modernizeMutation.mutate(false)}
                                style={{
                                    flex: 1,
                                    padding: '12px 14px',
                                    fontSize: '0.85rem',
                                    fontWeight: 'bold',
                                    color: '#ffffff',
                                    background: selectedFodder.length > 0
                                        ? 'linear-gradient(135deg, rgba(30, 58, 138, 0.9), rgba(15, 23, 42, 0.95))'
                                        : 'rgba(51, 65, 85, 0.4)',
                                    border: selectedFodder.length > 0
                                        ? '1px solid rgba(96, 165, 250, 0.6)'
                                        : '1px solid rgba(255, 255, 255, 0.1)',
                                    borderRadius: '6px',
                                    cursor: selectedFodder.length > 0 && !isUpdating ? 'pointer' : 'not-allowed',
                                    opacity: selectedFodder.length > 0 && !isUpdating ? 1 : 0.5,
                                    boxShadow: selectedFodder.length > 0 ? '0 2px 6px rgba(0, 0, 0, 0.3)' : 'none',
                                    transition: 'all 0.15s ease-in-out',
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.5px',
                                }}
                            >
                                Modernize (Scrap All)
                            </button>

                            <button
                                disabled={selectedFodder.length === 0 || isUpdating}
                                onClick={() => modernizeMutation.mutate(true)}
                                style={{
                                    flex: 1,
                                    padding: '12px 14px',
                                    fontSize: '0.85rem',
                                    fontWeight: 'bold',
                                    color: '#ffffff',
                                    background: selectedFodder.length > 0
                                        ? 'linear-gradient(135deg, rgba(16, 185, 129, 0.85), rgba(6, 78, 59, 0.95))'
                                        : 'rgba(52, 211, 153, 0.6)',
                                    border: selectedFodder.length > 0
                                        ? '1px solid rgba(52, 211, 153, 0.6)'
                                        : '1px solid rgba(255, 255, 255, 0.1)',
                                    borderRadius: '6px',
                                    cursor: selectedFodder.length > 0 && !isUpdating ? 'pointer' : 'not-allowed',
                                    opacity: selectedFodder.length > 0 && !isUpdating ? 1 : 0.5,
                                    boxShadow: selectedFodder.length > 0 ? '0 2px 6px rgba(0, 0, 0, 0.3)' : 'none',
                                    transition: 'all 0.15s ease-in-out',
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.5px',
                                }}
                            >
                                Modernize (Unequip First)
                            </button>
                        </div>
                    </div>
                </div>
                {/* <div
                    className="closable-overlay"
                    onClick={() => {
                        if (!isUpdating) setIsShipSelectionPanelOpen(false);
                    }} // Optional: click backdrop to close
                    style={{
                        position: 'fixed',
                        inset: '0',
                        width: '100%',
                        height: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 1000,
                        margin: 0,
                        padding: 0,
                        boxSizing: 'border-box',
                        // Smoothly fade backdrop in/out alongside the panel
                        opacity: isShipSelectionPanelOpen ? 1 : 0,
                        pointerEvents: isShipSelectionPanelOpen && !isUpdating ? 'auto' : 'none',
                        transition: 'opacity 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
                    }}
                > */}
                <ModalBackdrop onClose={()=>setIsShipSelectionPanelOpen(false)} style={{opacity: isShipSelectionPanelOpen ? 1 : 0,
                        pointerEvents: isShipSelectionPanelOpen && !isUpdating ? 'auto' : 'none',
                        transition: 'opacity 0.4s cubic-bezier(0.16, 1, 0.3, 1)'}}>
                    <div
                        onClick={(e) => e.stopPropagation()} // Prevent backdrop click from closing when clicking inside panel
                        style={{
                            position: 'fixed',
                            top: '0',
                            bottom: '0',
                            right: '0',
                            width: 'max-content' /* Increased canvas size width */,
                            boxSizing: 'border-box',

                            background: 'var(--bg-overlay)',
                            borderLeft: '1px solid var(--border-color)',
                            boxShadow: '-10px 0 40px rgba(0, 0, 0, 0.35)',

                            /* Slide out transition mechanics requiring the panel to stay mounted */
                            transform: isShipSelectionPanelOpen ? 'translateX(0)' : 'translateX(100%)',
                            transition: 'transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
                            zIndex: '1000',
                        }}
                    >
                        <ShipRosterTable
                            roster={shipRoster}
                            onShipClick={(ship) => {
                                if (!isUpdating) handleAddFodder(ship);
                            }}
                            ignoreLock={false}
                            disabledShipIds={disabledShipIds}
                        />
                    </div>
                    </ModalBackdrop>
                {/* </div> */}
            </div>
        </DrawerBackdrop>
    );
};