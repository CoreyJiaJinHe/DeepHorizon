import { CORE_RESOURCES, type DisplayStatKey, type StatsMap } from "@deephorizon/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect, useMemo } from "react";
import { FleetSelectorOverlay } from "./FleetSelectorOverlay";
import { ModalBackdrop } from "./shared_components/ModalBackdrop";
import { ShipImageContainer } from "./shared_components/ShipImageContainer";
import { StarRating } from "./shared_components/StarRatingComponent";
import { useSubOverlay } from "./SubOverlayProvider";
import { useGameInventoryData } from "../context/InventoryDataContext";

const LIST_WIDTH_PERCENT = 70;
const DETAIL_WIDTH_PERCENT = 100 - LIST_WIDTH_PERCENT;

export type ExpeditionStatus =
    | 'locked'
    | 'unlockable'
    | 'available'
    | 'in_progress'
    | 'completed_this_month';

export interface ExpeditionItem {
    id: number;
    worldId: number | null;
    code: string;
    name: string;
    description: string;
    durationMinutes: number;
    minFleetSize: number;
    maxFleetSize: number;
    isSpecial: boolean;
    baseShipExp: number;
    cost: {
        fuel: number;
        ammo: number;
    };
    status: ExpeditionStatus;
    activeRun: {
        id: number;
        fleetId: number;
        startedAt: string | Date;
        endsAt: string | Date;
    } | null;
    rewards: Array<{
        resourceType: string;
        baseAmount: number;
    }>;
    requirements: {
        shipTypes: Array<{
            shipType: string;
            minimumCount: number;
        }>;
        stats: Array<{
            statKey: string;
            minimumValue: number;
        }>;
        equipment: Array<{
            equipmentTag: string;
            minimumCount: number;
        }>;
        prerequisites: Array<{
            requiredExpeditionTemplateId: number | null;
            requiredExpeditionCode: string | null;
            requiredExpeditionName: string | null;
            requiredWorldTemplateId: number | null;
            requiredClears: number;
        }>;
    };
}

interface ExpeditionOverlayProps {
    apiUrl: string;
}

export const ExpeditionOverlay: React.FC<ExpeditionOverlayProps> = ({ apiUrl }) => {
    const [selectedExpeditionId, setSelectedExpeditionId] = useState<number | null>(null);
    const [isFleetSelectorOverlayOpen, setIsFleetSelectorOverlayOpen] = useState<boolean>(false);

    const {
        fetchInventory,
        fetchResources,
        isRareEarthsUnlocked,
        checkRareEarthsProgression,
    } = useGameInventoryData();

    useEffect(() => {
        checkRareEarthsProgression();
    }, [apiUrl, checkRareEarthsProgression]);

    useEffect(() => {
        fetchInventory();
        fetchResources();
    }, [apiUrl, fetchInventory, fetchResources]);

    const {
        data: expeditions = [],
        isLoading,
        isError,
    } = useQuery<ExpeditionItem[]>({
        queryKey: ['expeditions', apiUrl],
        queryFn: async () => {
            const response = await fetch(`${apiUrl}/api/expedition/get-expeditions`, {
                method: 'GET',
                credentials: 'include',
            });
            const json = await response.json();
            console.log(json);
            if (json?.success && Array.isArray(json.data)) {
                return json.data as ExpeditionItem[];
            }

            throw new Error('Invalid expedition API response format');
        },
        enabled: Boolean(apiUrl),
    });

    console.log(expeditions);

    const selectedExpedition: ExpeditionItem | null =
        selectedExpeditionId !== null
            ? expeditions.find((exp) => exp.id === selectedExpeditionId) ?? null
            : null;

    const handleOpenFleetSelector = () => {
        setIsFleetSelectorOverlayOpen(true);
    };

    const recommendedTotalStats = useMemo<StatsMap | undefined>(() => {
        if (!selectedExpedition?.requirements.stats.length) {
            return undefined;
        }

        const statsMap: StatsMap = {};
        for (const item of selectedExpedition.requirements.stats) {
            const key = item.statKey as DisplayStatKey;
            statsMap[key] = (statsMap[key] ?? 0) + item.minimumValue;
        }

        return statsMap;
    }, [selectedExpedition]);
    const renderExpeditionRow = (expedition: ExpeditionItem) => {
        const isSelected = selectedExpeditionId === expedition.id;

        return (
            <div
                key={expedition.id}
                onClick={() => setSelectedExpeditionId(expedition.id)}
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '16px',
                    padding: '10px 14px',
                    borderRadius: '6px',
                    backgroundColor: isSelected ? 'rgba(37, 99, 235, 0.2)' : 'var(--bg-main, #1e293b)',
                    border: isSelected
                        ? '1px solid #60a5fa'
                        : '1px solid var(--border-color, #334155)',
                    cursor: 'pointer',
                    width: '100%',
                    boxSizing: 'border-box',
                }}
            >
                <span style={{ fontWeight: 'bold', fontSize: '13px', minWidth: '48px' }}>
                    #{expedition.id}
                </span>
                <span style={{ fontWeight: 'bold', fontSize: '14px', flex: 1, minWidth: 0 }}>
                    {expedition.name}
                </span>
                <span style={{ fontSize: '13px', opacity: 0.85, whiteSpace: 'nowrap' }}>
                    {expedition.durationMinutes} min
                </span>
            </div>
        );
    };

    const renderExpeditionDetails = (expedition: ExpeditionItem | null) => {
        const rewardByType = new Map(
            expedition?.rewards.map((r) => [r.resourceType, r.baseAmount]) ?? []
        );
        const rareEarthsAmount = rewardByType.get('rare_earths');
        const showRareEarths = Boolean(isRareEarthsUnlocked);

        const titleText = expedition ? expedition.name : '??';
        const descriptionText = expedition
            ? expedition.description
            : 'Select an expedition to inspect rewards, costs, and fleet options.';
        const fuelCost = expedition ? expedition.cost.fuel : null;
        const ammoCost = expedition ? expedition.cost.ammo : null;

        return (
            <div
                style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '14px',
                    padding: '16px',
                    borderRadius: '6px',
                    backgroundColor: 'var(--bg-main, #1e293b)',
                    border: '1px solid var(--border-color, #334155)',
                    boxSizing: 'border-box',
                }}
            >
                {/* Header & Description */}
                <div>
                    <h3 style={{ margin: '0 0 6px 0', fontSize: '18px' }}>
                        {titleText}
                    </h3>
                    <p style={{ margin: 0, fontSize: '13px', opacity: 0.85, lineHeight: 1.45 }}>
                        {descriptionText}
                    </p>
                </div>

                {/* Base Rewards: 2x2 Grid + Centered Rare Earths Row */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ fontSize: '12px', fontWeight: 'bold', opacity: 0.8 }}>
                        Base Rewards
                    </div>

                    <div
                        style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                            gap: '8px',
                        }}
                    >
                        {CORE_RESOURCES.filter((type) => type !== 'rare_earths').map((type) => {
                            const amount = expedition ? (rewardByType.get(type) ?? 0) : '??';

                            return (
                                <div
                                    key={type}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        padding: '8px 10px',
                                        borderRadius: '4px',
                                        backgroundColor: 'rgba(15, 23, 42, 0.5)',
                                        border: '1px solid var(--border-color, #334155)',
                                        fontSize: '13px',
                                    }}
                                >
                                    <span style={{ textTransform: 'capitalize' }}>
                                        {type.replace('_', ' ')}
                                    </span>
                                    <span style={{ fontWeight: 'bold' }}>{amount}</span>
                                </div>
                            );
                        })}
                    </div>

                    {showRareEarths && (
                        <div
                            style={{
                                display: 'flex',
                                justifyContent: 'center',
                                marginTop: '2px',
                            }}
                        >
                            <div
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: '16px',
                                    width: '50%',
                                    minWidth: '140px',
                                    padding: '8px 12px',
                                    borderRadius: '4px',
                                    backgroundColor: 'rgba(15, 23, 42, 0.5)',
                                    border: '1px solid var(--border-color, #334155)',
                                    fontSize: '13px',
                                }}
                            >
                                <span>Rare Earths</span>
                                <span style={{ fontWeight: 'bold' }}>
                                    {expedition ? (rareEarthsAmount ?? 0) : '??'}
                                </span>
                            </div>
                        </div>
                    )}
                </div>

                {/* Supply / Percentage Cost Display */}
                <div
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px',
                        padding: '10px',
                        borderRadius: '4px',
                        backgroundColor: 'rgba(15, 23, 42, 0.35)',
                        border: '1px dashed var(--border-color, #334155)',
                        fontSize: '12px',
                    }}
                >
                    <span style={{ fontWeight: 'bold', opacity: 0.8 }}>
                        Supply Cost (Fuel: {fuelCost !== null ? `${fuelCost}%` : '??'} / Ammo:{' '}
                        {ammoCost !== null ? `${ammoCost}%` : '??'})
                    </span>
                    <div style={{ fontSize: '12px', fontWeight: 'bold', opacity: 0.8 }}>
                        Fleet Supply Drain
                    </div>

                    {renderSupplyDrainRow(
                        'Fuel',
                        fuelCost,
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                            <path d="M19 7l2 2v8a2 2 0 0 1-2 2h-1v-2h1v-6.17l-1-1V14h-2V6a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v13H3v2h14v-2h-1V6h1v1h2zm-12-1h6v5H7V6z" />
                        </svg>
                    )}

                    {renderSupplyDrainRow(
                        'Ammo',
                        ammoCost,
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                            <path d="M4 6h16v3H4V6zm1 4h14v9H5v-9zm5 2v2h4v-2h-4z" />
                        </svg>
                    )}
                </div>

                {/* Select Fleet Action */}
                <button
                    type="button"
                    disabled={!expedition}
                    onClick={handleOpenFleetSelector}
                    style={{
                        padding: '10px 14px',
                        borderRadius: '6px',
                        border: 'none',
                        backgroundColor: expedition ? '#2563eb' : '#334155',
                        color: '#ffffff',
                        fontWeight: 'bold',
                        fontSize: '14px',
                        cursor: expedition ? 'pointer' : 'not-allowed',
                        opacity: expedition ? 1 : 0.65,
                        marginTop: '4px',
                    }}
                >
                    Select Fleet
                </button>
            </div>
        );
    };

    return (
        <div
            style={{
                padding: '20px 24px',
                color: 'var(--color-text, #ffffff)',
                backgroundColor: 'var(--bg-main, #0f172a)',
                fontFamily: 'sans-serif',
                display: 'flex',
                flexDirection: 'column',
                height: '100%',
                boxSizing: 'border-box',
                overflow: 'auto',
            }}
        >
            <div
                style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center',
                    width: '100%',
                    marginBottom: '16px',
                }}
            >
                <h1 style={{ padding: '10px', margin: '0 0 16px 0', color: 'var(--color-text)' }}>
                    Expedition Table
                </h1>
                <h2 style={{ margin: 0, maxWidth: '60%', lineHeight: 1.4, color: 'var(--color-text)' }}>
                    Here is where you can send inactive fleets onto expeditions to acquire various resources.
                </h2>
            </div>

            {isLoading ? (
                <div style={{ padding: '24px' }}>Loading expeditions...</div>
            ) : isError ? (
                <div style={{ padding: '24px' }}>Failed to load expeditions.</div>
            ) : (
                <div
                    style={{
                        display: 'flex',
                        flexDirection: 'row',
                        alignItems: 'flex-start',
                        gap: '16px',
                        width: '100%',
                        boxSizing: 'border-box',
                    }}
                >
                    {/* Left side: Expedition list */}
                    <div
                        style={{
                            flex: `0 0 ${LIST_WIDTH_PERCENT}%`,
                            minWidth: 0,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '8px',
                            boxSizing: 'border-box',
                        }}
                    >
                        {expeditions.map((expedition) => renderExpeditionRow(expedition))}
                    </div>

                    {/* Right side: Detail / selection panel */}
                    <div
                        style={{
                            flex: `0 0 calc(${DETAIL_WIDTH_PERCENT}% - 16px)`,
                            minWidth: 0,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '8px',
                            boxSizing: 'border-box',
                        }}
                    >
                        {renderExpeditionDetails(selectedExpedition)}
                    </div>
                </div>
            )}

            {isFleetSelectorOverlayOpen && (
                <ModalBackdrop onClose={() => setIsFleetSelectorOverlayOpen(false)}>
                    <div
                        style={{
                            width: 'min(1100px, 92vw)',
                            height: 'min(860px, 90vh)',
                            maxHeight: '100%',
                        }}
                    >
                        <FleetSelectorOverlay apiUrl={apiUrl} 
                        recommendedTotalStats={recommendedTotalStats}
                        />
                        
                    </div>
                </ModalBackdrop>
            )}
        </div>
    );
};

const getDrainBarColor = (pct: number): string => {
    if (pct >= 75) return '#ef4444';
    if (pct >= 45) return '#f97316';
    if (pct >= 20) return '#eab308';
    return '#38bdf8';
};
const renderSupplyDrainRow = (
    label: 'Fuel' | 'Ammo',
    percentCost: number | null,
    iconSvg: React.ReactNode
) => {
    const clampedPct = percentCost !== null ? Math.max(0, Math.min(100, percentCost)) : 0;
    const fillColor = percentCost !== null ? getDrainBarColor(clampedPct) : 'transparent';

    return (
        <div
            style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                width: '100%',
                boxSizing: 'border-box',
            }}
        >
            <div
                title={`${label} supply drain`}
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    width: '66px',
                    flexShrink: 0,
                    fontSize: '12px',
                    fontWeight: 'bold',
                }}
            >
                {iconSvg}
                <span>{label}</span>
            </div>

            <div
                style={{
                    flex: 1,
                    height: '12px',
                    borderRadius: '999px',
                    backgroundColor: 'rgba(15, 23, 42, 0.85)',
                    border: '1px solid var(--border-color, #334155)',
                    overflow: 'hidden',
                    boxSizing: 'border-box',
                }}
            >
                <div
                    style={{
                        width: `${clampedPct}%`,
                        height: '100%',
                        backgroundColor: fillColor,
                        transition: 'width 160ms ease, background-color 160ms ease',
                    }}
                />
            </div>
        </div>
    );
};