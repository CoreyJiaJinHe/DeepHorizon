import { type ExerciseSettingTypes, type ExerciseBoardDisplaySlot, type ExerciseBoardResponse,  EXERCISE_SETTING_KEYS, EXERCISE_SETTING_LABELS } from "@deephorizon/shared";
import { useQueryClient, useQuery, useMutation } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { ShipImageContainer } from "./shared_components/ShipImageContainer";
import { FleetSelectorOverlay } from "./FleetSelectorOverlay";

interface ExerciseOverlayProps {
    apiUrl: string;
}
export const ExerciseOverlay: React.FC<ExerciseOverlayProps> = ({ apiUrl }) => {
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
    const renderExerciseCard = (slot: ExerciseBoardDisplaySlot) => {
        const leadUnit = slot.units?.[0];

        return (
            <div
                key={slot.slotIndex}
                onClick={() => setSelectedSlotIndex(slot.slotIndex)}
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '14px',
                    padding: '10px 14px',
                    borderRadius: '6px',
                    backgroundColor: 'var(--bg-main, #1e293b)',
                    border: '1px solid var(--border-color, #334155)',
                    cursor: 'pointer',
                    width: '100%',
                    boxSizing: 'border-box',
                }}
            >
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

                {slot.isDefeated && slot.resultRank ? (
                    <span style={{ fontWeight: 'bold', fontSize: '14px', flexShrink: 0 }}>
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
                <h1 style={{ padding: '10px', margin: '0 0 6px 0', color: 'var(--color-text)'}}>Exercise Board</h1>
                <h2 style={{ margin: 0, maxWidth: '60%', lineHeight: 1.4 , color: 'var(--color-text)'}}>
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

            {selectedSlot && (
                <div
                    onClick={() => setSelectedSlotIndex(null)}
                    style={{
                        position: 'fixed',
                        inset: 0,
                        backgroundColor: 'rgba(0, 0, 0, 0.65)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 1000,
                        padding: '16px',
                    }}
                >
                    <div
                        style={{
                            backgroundColor: 'var(--bg-main, #1e293b)',
                            border: '1px solid var(--border-color, #334155)',
                            borderRadius: '8px',
                            padding: '18px',
                            minWidth: '30%',
                            maxWidth: '60%',
                            width: '100%',
                            minHeight:'70%',
                            overflowY: 'auto',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '14px',
                            boxSizing: 'border-box',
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
                            {Array.from({ length: 6 }, (_, idx) => {
                                const unit = selectedSlot.units[idx];

                                return (
                                    <div
                                        key={unit ? `${unit.unitTemplateCode}-${idx}` : `empty-slot-${idx}`}
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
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
                                            <span>
                                                {idx+1}
                                            </span>
                                                <div
                                                    style={{
                                                        width: '30%',
                                                        height: '64px',
                                                        flexShrink: 0,
                                                        overflow: 'hidden',
                                                        borderRadius: '4px',
                                                    }}
                                                >
                                                    <ShipImageContainer alt={unit.unitName} />
                                                </div>
                                                <span style={{ fontWeight: 'bold', fontSize: '13px' }}>
                                                    {unit.unitName}
                                                </span>
                                                <span style={{ fontWeight: 'bold', fontSize: '13px' }}>
                                                    Lv. {unit.unitLevel}
                                                </span>
                                                <span style={{ fontWeight: 'bold', fontSize: '13px' }}>
                                                    Limit Break Count:
                                                </span>
                                                <span style={{ fontWeight: 'bold', fontSize: '13px' }}>
                                                    Estimate of Stats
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
                </div>
            )}


            {isFleetSelectorOverlayOpen && (
                <FleetSelectorOverlay apiUrl={apiUrl} onClose={() => setIsFleetSelectorOverlayOpen(false)} />)
            
            }

        </div>
    );
};