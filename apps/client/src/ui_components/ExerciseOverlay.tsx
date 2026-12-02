import { type ExerciseSettingTypes, type ExerciseBoardDisplaySlot, type ExerciseBoardResponse, EXERCISE_SETTING_KEYS, EXERCISE_SETTING_LABELS } from "@deephorizon/shared";
import { useQueryClient, useQuery, useMutation } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { ShipImageContainer } from "./shared_components/ShipImageContainer";
import { FleetSelectorOverlay } from "./FleetSelectorOverlay";
import { StarRating } from "./shared_components/StarRatingComponent";
import { ModalBackdrop } from "./shared_components/ModalBackdrop";
import { useSubOverlay } from "./SubOverlayProvider";
// const RANK_THEME_STYLES = `
//   :root,
//   [data-theme="dark"] {
//     --rank-ss-color: #fef08a;
//     --rank-ss-bg: rgba(245, 158, 11, 0.24);
//     --rank-ss-border: rgba(253, 224, 71, 0.75);

//     --rank-s-color: #fde047;
//     --rank-s-bg: rgba(234, 179, 8, 0.18);
//     --rank-s-border: rgba(250, 204, 21, 0.55);

//     --rank-a-color: #86efac;
//     --rank-a-bg: rgba(34, 197, 94, 0.16);
//     --rank-a-border: rgba(74, 222, 128, 0.45);

//     --rank-b-color: #7dd3fc;
//     --rank-b-bg: rgba(14, 165, 233, 0.16);
//     --rank-b-border: rgba(56, 189, 248, 0.45);

//     --rank-c-color: #fdba74;
//     --rank-c-bg: rgba(249, 115, 22, 0.16);
//     --rank-c-border: rgba(251, 146, 60, 0.45);

//     --rank-f-color: #fca5a5;
//     --rank-f-bg: rgba(239, 68, 68, 0.18);
//     --rank-f-border: rgba(248, 113, 113, 0.5);

//     --rank-default-color: #cbd5e1;
//     --rank-default-bg: rgba(148, 163, 184, 0.16);
//     --rank-default-border: rgba(148, 163, 184, 0.4);
//   }

//   [data-theme="light"] {
//     --rank-ss-color: #92400e;
//     --rank-ss-bg: rgba(245, 158, 11, 0.2);
//     --rank-ss-border: rgba(217, 119, 6, 0.65);

//     --rank-s-color: #854d0e;
//     --rank-s-bg: rgba(234, 179, 8, 0.18);
//     --rank-s-border: rgba(202, 138, 4, 0.55);

//     --rank-a-color: #166534;
//     --rank-a-bg: rgba(34, 197, 94, 0.16);
//     --rank-a-border: rgba(22, 163, 74, 0.5);

//     --rank-b-color: #075985;
//     --rank-b-bg: rgba(14, 165, 233, 0.16);
//     --rank-b-border: rgba(2, 132, 199, 0.5);

//     --rank-c-color: #9a3412;
//     --rank-c-bg: rgba(249, 115, 22, 0.16);
//     --rank-c-border: rgba(234, 88, 12, 0.5);

//     --rank-f-color: #991b1b;
//     --rank-f-bg: rgba(239, 68, 68, 0.16);
//     --rank-f-border: rgba(220, 38, 38, 0.55);

//     --rank-default-color: #334155;
//     --rank-default-bg: rgba(100, 116, 139, 0.14);
//     --rank-default-border: rgba(100, 116, 139, 0.4);
//   }

//   [data-theme="beige"] {
//     --rank-ss-color: #7c2d12;
//     --rank-ss-bg: rgba(217, 119, 6, 0.22);
//     --rank-ss-border: rgba(180, 83, 9, 0.65);

//     --rank-s-color: #713f12;
//     --rank-s-bg: rgba(202, 138, 4, 0.18);
//     --rank-s-border: rgba(161, 98, 7, 0.55);

//     --rank-a-color: #14532d;
//     --rank-a-bg: rgba(21, 128, 61, 0.16);
//     --rank-a-border: rgba(21, 128, 61, 0.5);

//     --rank-b-color: #1e3a8a;
//     --rank-b-bg: rgba(37, 99, 235, 0.15);
//     --rank-b-border: rgba(37, 99, 235, 0.48);

//     --rank-c-color: #7c2d12;
//     --rank-c-bg: rgba(194, 65, 12, 0.16);
//     --rank-c-border: rgba(194, 65, 12, 0.5);

//     --rank-f-color: #7f1d1d;
//     --rank-f-bg: rgba(185, 28, 28, 0.16);
//     --rank-f-border: rgba(185, 28, 28, 0.52);

//     --rank-default-color: #44403c;
//     --rank-default-bg: rgba(120, 113, 108, 0.16);
//     --rank-default-border: rgba(120, 113, 108, 0.42);
//   }
// `;

interface ExerciseOverlayProps {
    apiUrl: string;
    onSubOverlayChange?: any;
}
export const ExerciseOverlay: React.FC<ExerciseOverlayProps> = ({ apiUrl, onSubOverlayChange}) => {
    const queryClient = useQueryClient();
    const [selectedSlotIndex, setSelectedSlotIndex] = useState<number | null>(null);
    const [selectedSetting, setSelectedSetting] = useState<ExerciseSettingTypes>("balanced");
    const [isLockedByResetWindow, setIsLockedByResetWindow] = useState<boolean>(false);
    const [isFleetSelectorOverlayOpen, setIsFleetSelectorOverlayOpen] = useState<boolean>(false);
    // 1. Exercise Query
    const {
        data: exerciseData,
        isLoading: isExerciseLoading,
    } = useQuery<ExerciseBoardResponse>({
        queryKey: ['exercise', apiUrl],
        queryFn: async () => {
            const response = await fetch(`${apiUrl}/api/exercise/get-exercise-fleet`, {
                method: 'GET',
                credentials: 'include',
            });
            const json = await response.json();
            console.log("json", json)
            if (json?.success && json.data && Array.isArray(json.data.slots)) {
                return json.data as ExerciseBoardResponse;
            }

            throw new Error('Invalid API response format');
        },
        enabled: Boolean(apiUrl),
    });

    console.log(exerciseData)

    // 2. Exercise Setting Query
    const {
        data: exerciseSettingData,
    } = useQuery<{
        userId: number;
        exerciseSetting: ExerciseSettingTypes | null;
        nextResetAt: string;
    } | null>({
        queryKey: ['exercise', 'setting', apiUrl],
        queryFn: async () => {
            const response = await fetch(`${apiUrl}/api/exercise/get-exercise-setting`, {
                method: 'GET',
                credentials: 'include',
            });
            const json = await response.json();
            if (json?.success) {
                return json.data ?? null;
            }
            throw new Error(json?.message || 'Failed to retrieve exercise setting');
        },
        enabled: Boolean(apiUrl),
    });

    useEffect(() => {
        if (exerciseSettingData?.exerciseSetting) {
            setSelectedSetting(exerciseSettingData.exerciseSetting);
        }
    }, [exerciseSettingData?.exerciseSetting]);

    // 3. Exercise Setting Mutation
    const changeExerciseSettingMutation = useMutation({
        mutationFn: async (nextSetting: ExerciseSettingTypes) => {
            if (!apiUrl) {
                throw new Error('API URL is not configured');
            }

            const response = await fetch(`${apiUrl}/api/exercise/exercise-setting-modification`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                credentials: 'include',
                body: JSON.stringify({ exerciseSetting: nextSetting }),
            });

            const json = await response.json().catch(() => null);

            if (!response.ok || !json?.success) {
                throw new Error(json?.message || 'Failed to update exercise setting');
            }

            return json.data ?? null;
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['exercise', 'setting', apiUrl] });
        },
    });

    const nextResetMs = exerciseSettingData?.nextResetAt
        ? new Date(exerciseSettingData.nextResetAt).getTime()
        : null;

    useEffect(() => {
        if (nextResetMs === null || Number.isNaN(nextResetMs)) {
            setIsLockedByResetWindow(false);
            return;
        }

        const lockStartMs = nextResetMs - 60 * 60 * 1000;
        const now = Date.now();

        if (now >= lockStartMs) {
            setIsLockedByResetWindow(true);
            return;
        }

        setIsLockedByResetWindow(false);
        const timeoutId = window.setTimeout(() => {
            setIsLockedByResetWindow(true);
        }, lockStartMs - now);

        return () => window.clearTimeout(timeoutId);
    }, [nextResetMs]);

    const localNextResetDisplay =
        nextResetMs !== null && !Number.isNaN(nextResetMs)
            ? new Date(nextResetMs).toLocaleString()
            : '—';

    const handleSettingSelect = async (nextSetting: ExerciseSettingTypes) => {
        if (isLockedByResetWindow || changeExerciseSettingMutation.isPending) {
            return;
        }
        const previousSetting = selectedSetting;
        setSelectedSetting(nextSetting);

        changeExerciseSettingMutation.mutate(nextSetting, {
            onError: () => {
                setSelectedSetting(previousSetting);
            },
        });
    };

    const slots: ExerciseBoardDisplaySlot[] = Array.isArray(exerciseData?.slots)
        ? [...exerciseData.slots].sort((a, b) => a.slotIndex - b.slotIndex).slice(0, 5)
        : [];

    const selectedSlot: ExerciseBoardDisplaySlot | null =
        selectedSlotIndex !== null
            ? slots.find((s) => s.slotIndex === selectedSlotIndex) ?? null
            : null;

    const handleExerciseClick = (e: React.MouseEvent<HTMLButtonElement>, slot: ExerciseBoardDisplaySlot) => {
        setIsFleetSelectorOverlayOpen(true)
    };
    const getRankBadgeStyle = (rank: string): React.CSSProperties => {
        const normalized = rank.trim().toLowerCase();
        const token = ['ss', 's', 'a', 'b', 'c', 'f'].includes(normalized)
            ? normalized
            : 'default';

        return {
            color: `var(--rank-${token}-color)`,
            backgroundColor: `var(--rank-${token}-bg)`,
            border: `1px solid var(--rank-${token}-border)`,
        };
    };
    const { setActiveSubOverlay } = useSubOverlay();

    useEffect(() => {
        setActiveSubOverlay(isFleetSelectorOverlayOpen ? 'fleet-selector' : null);
        return () => setActiveSubOverlay(null);
    }, [isFleetSelectorOverlayOpen, setActiveSubOverlay]);

    // useEffect(() => {
    //     onSubOverlayChange?.(isFleetSelectorOverlayOpen);
    //     return () => onSubOverlayChange?.(false);
    // }, [isFleetSelectorOverlayOpen, onSubOverlayChange]);

    const renderExerciseCard = (slot: ExerciseBoardDisplaySlot) => {
        const leadUnit = slot.units?.[0];
        const isLocked = Boolean(slot.resultRank);

        return (
            <div
                key={slot.slotIndex}
                onClick={isLocked ? undefined : () => setSelectedSlotIndex(slot.slotIndex)}
                aria-disabled={isLocked}
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '14px',
                    padding: '10px 14px',
                    borderRadius: '6px',
                    backgroundColor: 'var(--bg-main, #1e293b)',
                    border: '1px solid var(--border-color, #334155)',
                    cursor: isLocked ? 'default' : 'pointer',
                    opacity: isLocked ? 0.8 : 1,
                    width: '100%',
                    boxSizing: 'border-box',
                }}
            >
                {/* <style>{RANK_THEME_STYLES}</style> */}

                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: 1 }}>
                    <div
                        style={{
                            width: '300px',
                            height: '76px',
                            flexShrink: 0,
                            overflow: 'hidden',
                            borderRadius: '4px',
                        }}
                    >
                        {leadUnit && <ShipImageContainer alt={leadUnit.unitName} />}
                    </div>
                    <div
                        style={{
                            display: 'flex',
                            flexDirection: 'row',
                            alignItems: 'baseline',
                            gap: '10px',
                            minWidth: 0,
                        }}
                    >
                        <span style={{ fontWeight: 'bold', fontSize: '14px' }}>
                            {slot.opponentName}
                        </span>
                        <span style={{ fontSize: '12px', opacity: 0.8, flexShrink: 0 }}>
                            Lv. {slot.opponentLevel}
                        </span>
                    </div>
                </div>

                {slot.resultRank ? (
                    <span
                        style={{
                            fontWeight: 'bold',
                            fontSize: '36px',
                            lineHeight: 1,
                            padding: '6px 10px',
                            borderRadius: '6px',
                            flexShrink: 0,
                            ...getRankBadgeStyle(slot.resultRank),
                        }}
                    >
                        {slot.resultRank}
                    </span>
                ) : null}
            </div>
        );
    };

    return (
        <div
            style={{
                padding: '20px 24px',
                color: 'var(--color-text)',
                backgroundColor: 'var(--bg-main)',
                fontFamily: 'sans-serif',
                display: 'flex',
                flexDirection: 'column',
                height: '100%',
                position: 'relative',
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
                <h1 style={{ padding: '10px', margin: '0 0 6px 0', color: 'var(--color-text)' }}>
                    Exercise Board
                </h1>
                <h2 style={{ margin: 0, maxWidth: '60%', lineHeight: 1.4, color: 'var(--color-text)' }}>
                    Here is where you can fight against other commanders and their fleets in a safe environment.
                    Your fleets will not suffer any casualties or damages. The only cost is resources and morale.
                </h2>
            </div>

            {isExerciseLoading ? (
                <div style={{ textAlign: 'center', padding: '40px' }}>Loading Exercise Data...</div>
            ) : (
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns: 'minmax(260px, 1fr) minmax(320px, 60vw) minmax(20px, 1fr)',
                        alignItems: 'start',
                        gap: '20px',
                        width: '100%',
                        flex: 1,
                    }}
                >
                    {/* Left Column: Commander Fleet Selection Settings */}
                    <div
                        style={{
                            gridColumn: 1,
                            justifySelf: 'start',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '8px',
                            width: '240px',
                            padding: '14px',
                            borderRadius: '6px',
                            backgroundColor: 'var(--bg-main, #1e293b)',
                            border: '1px solid var(--border-color, #334155)',
                            boxSizing: 'border-box',
                        }}
                    >
                        <h4 style={{ margin: '0 0 4px 0' }}>
                            Commander Fleet Selection Settings
                        </h4>

                        {EXERCISE_SETTING_KEYS.map((key) => {
                            const isSelected = selectedSetting === key;
                            const isSavingThisKey =
                                changeExerciseSettingMutation.isPending &&
                                changeExerciseSettingMutation.variables === key;
                            const isDisabled =
                                isLockedByResetWindow || changeExerciseSettingMutation.isPending;

                            return (
                                <button
                                    key={key}
                                    type="button"
                                    disabled={isDisabled}
                                    onClick={() => handleSettingSelect(key)}
                                    style={{
                                        padding: '8px 10px',
                                        borderRadius: '4px',
                                        border: isSelected
                                            ? '1px solid #60a5fa'
                                            : '1px solid var(--border-color, #334155)',
                                        backgroundColor: isSavingThisKey
                                            ? '#1d4ed8'
                                            : isSelected
                                                ? '#2563eb'
                                                : 'rgba(15, 23, 42, 0.5)',
                                        color: '#ffffff',
                                        fontSize: '12px',
                                        fontWeight: isSelected ? 'bold' : 'normal',
                                        textAlign: 'left',
                                        cursor: isDisabled ? 'not-allowed' : 'pointer',
                                        opacity: isLockedByResetWindow
                                            ? 0.5
                                            : isSavingThisKey
                                                ? 0.8
                                                : changeExerciseSettingMutation.isPending
                                                    ? 0.65
                                                    : 1,
                                    }}
                                >
                                    {isSavingThisKey
                                        ? `${EXERCISE_SETTING_LABELS[key]} (Saving...)`
                                        : EXERCISE_SETTING_LABELS[key]}
                                </button>
                            );
                        })}

                        <div
                            style={{
                                marginTop: '6px',
                                paddingTop: '8px',
                                borderTop: '1px solid var(--border-color, #334155)',
                                fontSize: '11px',
                                opacity: 0.85,
                                lineHeight: 1.35,
                            }}
                        >
                            <div>Next Cycle Reset:</div>
                            <div style={{ fontWeight: 'bold' }}>{localNextResetDisplay}</div>
                        </div>
                    </div>

                    {/* Center Column: Opponent Slots */}
                    <div
                        style={{
                            gridColumn: 2,
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: '8px',
                            width: '100%',
                        }}
                    >
                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                width: '100%',
                                padding: '6px 14px',
                                borderBottom: '1px solid var(--border-color, #334155)',
                                fontSize: '12px',
                                fontWeight: 'bold',
                                opacity: 0.85,
                                boxSizing: 'border-box',
                            }}
                        >
                            <span>Fleet/Admiral Information</span>
                            <span>Result</span>
                        </div>

                        {slots.map((slot) => renderExerciseCard(slot))}
                    </div>
                </div>
            )}

            {/* Opponent Fleet Detail Modal */}
            {selectedSlot && (
                <ModalBackdrop
                    onClose={() => setSelectedSlotIndex(null)}
                    style={{ zIndex: 1000 }}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            backgroundColor: 'var(--bg-main, #1e293b)',
                            border: '1px solid var(--border-color, #334155)',
                            borderRadius: '8px',
                            padding: '18px',
                            minWidth: '30%',
                            maxWidth: '60vw',
                            width: '100%',
                            minHeight: '70%',
                            maxHeight: '85vh',
                            overflowY: 'auto',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '14px',
                            boxSizing: 'border-box',
                            cursor: 'default',
                        }}
                    >
                        <div
                            style={{
                                display: 'flex',
                                flexDirection: 'row',
                                alignItems: 'baseline',
                                gap: '10px',
                                borderBottom: '1px solid var(--border-color, #334155)',
                                paddingBottom: '10px',
                            }}
                        >
                            <span style={{ fontWeight: 'bold', fontSize: '15px' }}>
                                {selectedSlot.opponentName}
                            </span>
                            <span style={{ fontSize: '12px', opacity: 0.8 }}>
                                Lv. {selectedSlot.opponentLevel}
                            </span>
                        </div>

                        <div
                            style={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '8px',
                            }}
                        >
                            {/* Column Header Row */}
                            <div
                                style={{
                                    display: 'grid',
                                    gridTemplateColumns: '24px 30% minmax(110px, 1.4fr) 72px minmax(125px, auto) minmax(110px, auto)',
                                    alignItems: 'center',
                                    gap: '12px',
                                    padding: '0 12px 4px',
                                    boxSizing: 'border-box',
                                    fontWeight: 'bold',
                                    fontSize: '12px',
                                    opacity: 0.75,
                                }}
                            >
                                <span />
                                <span />
                                <span>Ship Name</span>
                                <span>Level</span>
                                <span style={{ whiteSpace: 'nowrap' }}>Limit Break Count</span>
                                <span style={{ whiteSpace: 'nowrap' }}>Estimate of Stats</span>
                            </div>

                            {Array.from({ length: 6 }, (_, idx) => {
                                const unit = selectedSlot.units[idx];

                                return (
                                    <div
                                        key={unit ? `${unit.unitTemplateCode}-${idx}` : `empty-slot-${idx}`}
                                        style={{
                                            display: 'grid',
                                            gridTemplateColumns: '24px 30% minmax(110px, 1.4fr) 72px minmax(125px, auto) minmax(110px, auto)',
                                            alignItems: 'center',
                                            gap: '12px',
                                            padding: '6px 12px',
                                            minHeight: '76px',
                                            boxSizing: 'border-box',
                                            borderRadius: '4px',
                                            backgroundColor: unit ? 'rgba(15, 23, 42, 0.45)' : 'transparent',
                                        }}
                                    >
                                        {unit && (
                                            <>
                                                <span style={{ fontWeight: 'bold', fontSize: '13px', textAlign: 'center' }}>
                                                    {idx + 1}
                                                </span>
                                                <div
                                                    style={{
                                                        width: '100%',
                                                        height: '64px',
                                                        flexShrink: 0,
                                                        overflow: 'hidden',
                                                        borderRadius: '4px',
                                                    }}
                                                >
                                                    <ShipImageContainer alt={unit.unitName} />
                                                </div>
                                                <span
                                                    style={{
                                                        fontWeight: 'bold',
                                                        fontSize: '13px',
                                                        overflow: 'hidden',
                                                        textOverflow: 'ellipsis',
                                                        whiteSpace: 'nowrap',
                                                    }}
                                                >
                                                    {unit.unitName}
                                                </span>
                                                <span style={{ fontWeight: 'bold', fontSize: '13px', whiteSpace: 'nowrap' }}>
                                                    Lv. {unit.unitLevel}
                                                </span>
                                                <span style={{ fontWeight: 'bold', fontSize: '13px', whiteSpace: 'nowrap' }}>
                                                    <StarRating rating={unit.unitLimitBreakCount ?? 0} />
                                                </span>
                                                <span style={{ fontWeight: 'bold', fontSize: '13px', whiteSpace: 'nowrap' }}>
                                                    {/* Stat estimate value per unit */}
                                                </span>
                                            </>
                                        )}
                                    </div>
                                );
                            })}
                        </div>

                        <button
                            type="button"
                            onClick={(e) => handleExerciseClick(e, selectedSlot)}
                            style={{
                                padding: '8px 16px',
                                borderRadius: '4px',
                                border: 'none',
                                backgroundColor: '#2563eb',
                                color: '#ffffff',
                                fontWeight: 'bold',
                                fontSize: '26px',
                                cursor: 'pointer',
                                alignSelf: 'center',
                            }}
                        >
                            Exercise
                        </button>
                    </div>
                </ModalBackdrop>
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
                        <FleetSelectorOverlay
                            apiUrl={apiUrl}
                        />
                    </div>
                </ModalBackdrop>
            )}
        </div>
    );
};