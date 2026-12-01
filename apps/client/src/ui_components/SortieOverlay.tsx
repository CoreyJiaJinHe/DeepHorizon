import type { WorldDto, StatsMap, WorldStageDto } from "@deephorizon/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { FleetSelectorOverlay } from "./FleetSelectorOverlay";
import { ModalBackdrop } from "./shared_components/ModalBackdrop";
import { StageHealthBar } from "./shared_components/StageHealthBar";
import { PadlockIcon } from "./shared_components/stat_icons/PadlockIcon";
import { useSubOverlay } from "./SubOverlayProvider";

interface SortieOverlayProps {
    apiUrl: string;
    onSelectStage?: (worldTemplateId: number, stageId: number) => void;
    // onSubOverlayChange?: any;
}

export const SortieOverlay: React.FC<SortieOverlayProps> = ({ apiUrl, onSelectStage }) => {
    const queryClient = useQueryClient();

    // 1. World Query
    const {
        data: worlds = [],
        isLoading: isWorldSortieLoading,
        refetch: fetchWorld,
    } = useQuery<WorldDto[]>({
        queryKey: ['world', apiUrl],
        queryFn: async () => {
            const response = await fetch(`${apiUrl}/api/world/get-worlds-and-stages`, {
                method: 'GET',
                credentials: 'include',
            });
            const data = await response.json();
            if (data.success && Array.isArray(data.data)) {
                return data.data;
            }
            throw new Error('Invalid API response format');
        },
        enabled: Boolean(apiUrl),
    });

    const [extraOperationView, setExtraOperationView] = useState<boolean>(false);
    const [currentWorldIndex, setCurrentWorldIndex] = useState<number>(0);
    const [selectedStage, setSelectedStage] = useState<{
        worldId: number;
        stageId: number;
        description: string;
        recommendedFleetStats: StatsMap;
    } | null>(null);

    const isLoading = isWorldSortieLoading;

    const currentWorld = worlds[currentWorldIndex] || {
        id: currentWorldIndex + 1,
        name: `World ${currentWorldIndex + 1}`,
        description: null,
        stages: [],
    };

    const handleStageCardClick = (worldId: number, stageId: number) => {
        const world = worlds.find((w) => w.id === worldId) ?? currentWorld;
        const stage = world.stages.find((s) => s.id === stageId);
        const description = stage?.description ?? '';
        const recommendedFleetStats = stage?.recommendedFleetStats ?? {};

        setSelectedStage({ worldId, stageId, description, recommendedFleetStats });
        onSelectStage?.(worldId, stageId);
    };

    const handleClosePreview = () => {
        setSelectedStage(null);
    };
    const { setActiveSubOverlay } = useSubOverlay();

    useEffect(() => {
        setActiveSubOverlay(selectedStage ? 'stage-preview' : null);
        return () => setActiveSubOverlay(null);
    }, [selectedStage, setActiveSubOverlay]);

    // useEffect(() => {
    //     onSubOverlayChange?.(Boolean(selectedStage));
    //     return () => onSubOverlayChange?.(false);
    // }, [selectedStage, onSubOverlayChange]);

    // Helper to render an individual stage card based on state
    const renderStageCard = (targetStageId: number) => {
        const stage = currentWorld.stages.find((s: WorldStageDto) => s.id === targetStageId);

        // 1. Unimplemented (Stage data doesn't exist in fetched world yet)
        if (!stage) {
            return (
                <div
                    key={targetStageId}
                    style={{
                        border: '1px dashed #666',
                        padding: '16px',
                        textAlign: 'center',
                        opacity: 0.5,
                        position: 'relative',
                        minHeight: '120px',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'center',
                        alignItems: 'center',
                    }}
                >
                    <div style={{ fontSize: '14px', fontStyle: 'italic' }}>Coming Soon</div>
                </div>
            );
        }

        const isUnlocked = stage.playerProgress !== null;

        // 2. Locked and Implemented (Stage exists but no progress record)
        if (!isUnlocked) {
            return (
                <div
                    key={targetStageId}
                    style={{
                        border: '1px solid #444',
                        padding: '16px',
                        textAlign: 'center',
                        backgroundColor: 'var(--bg-main)',
                        position: 'relative',
                        minHeight: '120px',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'center',
                        alignItems: 'center',
                        cursor: 'not-allowed',
                    }}
                >
                    <div style={{ fontSize: '20px', marginBottom: '8px' }}><PadlockIcon /></div>
                    <div style={{ fontWeight: 'bold', letterSpacing: '2px' }}>???</div>
                </div>
            );
        }

        // 3. Unlocked and Accessible
        return (
            <div
                key={targetStageId}
                onClick={() => handleStageCardClick(currentWorld.id, stage.id)}
                style={{
                    border: '2px solid #4a90e2',
                    padding: '16px',
                    textAlign: 'left',
                    backgroundColor: 'var(--bg-main)',
                    position: 'relative',
                    minHeight: '120px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'flex-end',
                    alignItems: 'flex-start',
                    cursor: 'pointer',
                    transition: 'transform 0.1s ease',
                }}
            >
                {/* Top Left: Stage Identifier / Stub */}
                <div style={{ position: 'absolute', top: '8px', left: '8px', fontSize: '12px' }}>
                    Region {stage.id}
                </div>

                {/* Top Right: Health Bar Indicator */}
                <div style={{ position: 'absolute', top: '8px', right: '8px', fontSize: '12px', width: '30%' }}>
                    {!stage.hasBossHealthBar && (
                        <StageHealthBar
                            clearsRequired={5}
                            currentClears={stage.playerProgress?.clearCount || 0}
                        />
                    )}
                </div>

                {/* Bottom, Aligned Left: Stage Name Heading */}
                <div style={{ width: '100%', fontWeight: 'bold', fontSize: '20px' }}>
                    {stage.name}
                </div>
            </div>
        );
    };

    return (
        <div
            style={{
                position: 'relative',
                padding: '20px',
                color: 'var(--color-text)',
                backgroundColor: 'var(--bg-main)',
                fontFamily: 'sans-serif',
                display: 'flex',
                flexDirection: 'column',
                height: '100%',
                overflow: 'hidden',
            }}
        >
            {isLoading ? (
                <div style={{ textAlign: 'center', padding: '40px' }}>Loading Sortie Data...</div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
                    <div
                        className={'styles.SortieOverlayHeaderRow'}
                        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}
                    >
                        <h2 style={{ color: 'var(--color-text)' }}>{currentWorld.name}: Active Operations</h2>
                        <div>
                            <button
                                onClick={() => setExtraOperationView(false)}
                                style={{
                                    marginRight: '10px',
                                    padding: '6px 12px',
                                    background: !extraOperationView ? '#4a90e2' : '#333',
                                    color: '#fff',
                                    border: 'none',
                                    cursor: 'pointer',
                                }}
                            >
                                Normal Operations
                            </button>
                            <button
                                onClick={() => setExtraOperationView(true)}
                                style={{
                                    padding: '6px 12px',
                                    background: extraOperationView ? '#e24a4a' : '#333',
                                    color: '#fff',
                                    border: 'none',
                                    cursor: 'pointer',
                                }}
                            >
                                Extra Operations
                            </button>
                        </div>
                    </div>

                    <div
                        className={'styles.SortieOverlayMainContent'}
                        style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, marginBottom: '20px' }}
                    >
                        {!extraOperationView ? (
                            // Normal Stages: 2x2 Grid (Stages 1 to 4)
                            <div
                                className={'styles.SortieOverlayMainGrid'}
                                style={{
                                    display: 'grid',
                                    gridTemplateColumns: 'repeat(2, 1fr)',
                                    gridTemplateRows: 'repeat(2, 1fr)',
                                    gap: '16px',
                                    flex: 1,
                                    minHeight: 0,
                                }}
                            >
                                {[1, 2, 3, 4].map((stageId) => renderStageCard(stageId))}
                            </div>
                        ) : (
                            // Extra Operations / Special Stages (Stages 5 to 7)
                            <div>
                                <h3 style={{ marginBottom: '12px', color: '#e24a4a' }}>Monthly Special Operations</h3>
                                <div style={{ display: 'flex', flexDirection: 'column', flex: 1, gap: '16px' }}>
                                    {[5, 6, 7].map((stageId) => renderStageCard(stageId))}
                                </div>
                            </div>
                        )}

                        <div className={'styles.SortieOverlayExtraOperationsButtonHolder'} style={{ marginTop: '16px', textAlign: 'right' }}>
                            {/* Additional control placeholders if needed */}
                        </div>
                    </div>

                    {/* World Selection Row (Supports 8 buttons as requested) */}
                    <div
                        className={'styles.SortieOverlayWorldButtonRow'}
                        style={{
                            display: 'flex',
                            gap: '8px',
                            overflowX: 'auto',
                            paddingBottom: '8px',
                            marginBottom: '20px',
                            marginTop: 'auto',
                        }}
                    >
                        {Array.from({ length: 8 }, (_, index) => {
                            const worldNum = index + 1;
                            const isSelected = currentWorldIndex === index;
                            return (
                                <button
                                    key={worldNum}
                                    onClick={() => {
                                        setCurrentWorldIndex(index);
                                        setExtraOperationView(false);
                                    }}
                                    style={{
                                        padding: '10px 16px',
                                        backgroundColor: isSelected ? '#4a90e2' : '#222',
                                        color: '#fff',
                                        border: '1px solid #444',
                                        cursor: 'pointer',
                                        fontWeight: isSelected ? 'bold' : 'normal',
                                        borderRadius: '4px',
                                    }}
                                >
                                    Zone {worldNum}
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Right-extending Stage Preview Drawer + Click-Outside Backdrop */}
            {/* Stage Preview Modal */}
            {selectedStage && (
                <ModalBackdrop onClose={handleClosePreview}>
                    <div
                        style={{
                            width: 'min(1280px, 94vw)',
                            height: 'min(860px, 90vh)',
                            maxHeight: '100%',
                        }}
                    >
                        <WorldStagePreviewOverlay
                            worldId={selectedStage.worldId}
                            stageId={selectedStage.stageId}
                            description={selectedStage.description}
                            apiUrl={apiUrl}
                            recommendedFleetStats={selectedStage.recommendedFleetStats}

                        />
                    </div>
                </ModalBackdrop>
            )}
        </div>
    );
};

interface WorldStagePreviewProps {
    worldId?: number;
    stageId?: number;
    description?: string;
    apiUrl: string;
    recommendedFleetStats?: StatsMap;
}

export const WorldStagePreviewOverlay: React.FC<WorldStagePreviewProps> = ({
    worldId,
    stageId,
    description,
    apiUrl,
    recommendedFleetStats
}) => {
    return (
        <div
            style={{
                display: 'flex',
                flexDirection: 'row',
                width: '100%',
                height: '100%',
                backgroundColor: 'var(--bg-main, #1a1a1a)',
                color: 'var(--color-text, #fff)',
                overflow: 'hidden',
                boxSizing: 'border-box',
            }}
        >
            {/* Left (30%): Stage Details */}
            <div
                style={{
                    width: '30%',
                    minWidth: 0,
                    height: '100%',
                    padding: '20px',
                    backgroundColor: 'var(--bg-main)',
                    color: 'var(--color-text, #fff)',
                    overflowY: 'auto',
                    boxSizing: 'border-box',
                }}
            >
                <h3>Stage Details - World {worldId || 1}, Stage {stageId || 1}</h3>
                <p>Select fleet configuration and prepare for sortie.</p>
                <p>{description}</p>
            </div>

            {/* Right (70%): Fleet Selector UI */}
            <div
                style={{
                    width: '70%',
                    minWidth: 0,
                    height: '100%',
                    minHeight: 0,
                    overflow: 'hidden',
                    boxSizing: 'border-box',
                }}
            >
                <FleetSelectorOverlay apiUrl={apiUrl} overrideText={'Start Sortie'} recommendedTotalStats={recommendedFleetStats} />
            </div>
        </div>
    );
};