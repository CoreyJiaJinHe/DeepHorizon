import { useEffect, useMemo, useRef, useState } from "react";
import { useDevMetadata } from "../../../hooks/useDevMetadata";
import { WORLD_NODE_TYPES, WORLD_STAGE_TYPES, type SchemaConfig, type WorldNodeType, type MapNode, type MapBridge, type WorldStageData, type WorldTemplateData, type WorldStageType, STAT_MATRIX_TABS } from "@deephorizon/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
interface WorldCreatorPanelProps {
    apiUrl: string
}
const NAV_BAR_HEIGHT =50
interface GetWorldsJsonResponse {
    success: boolean;
    worlds?: WorldTemplateData[];
    error?: string;
    missingOrMalformedFiles?: string[];
}

export default function WorldCreatorPanel({ apiUrl }: WorldCreatorPanelProps) {
    const queryClient = useQueryClient();
    const { data: schema } = useDevMetadata(apiUrl);

    // 1. Attempt to fetch world definitions from the JSON seed endpoint first
    const { data: jsonSeedData } = useQuery<GetWorldsJsonResponse>({
        queryKey: ['dev-worlds-json', apiUrl],
        queryFn: async () => {
            const response = await fetch(`${apiUrl}/dev/api/get-worlds-and-stages?ids=any`);
            if (!response.ok) {
                throw new Error('Failed to fetch worlds JSON seed.');
            }
            return response.json();
        },
        retry: false,
    });

    console.log(jsonSeedData)
    console.log(schema)

    const [currentWorldIndex, setCurrentWorldIndex] = useState<number>(1);
    const [worldDrafts, setWorldDrafts] = useState<Record<number, WorldTemplateData>>({});
    const [statusMsg, setStatusMsg] = useState<string>('');

    // 2. Prioritize JSON seed worlds if non-empty; otherwise fall back to DB schema.worldTemplates
    const sortedWorlds: WorldTemplateData[] = useMemo(() => {
        const jsonWorlds = jsonSeedData?.success && Array.isArray(jsonSeedData.worlds)
            ? jsonSeedData.worlds
            : [];

        const sourceWorlds: WorldTemplateData[] =
            jsonWorlds.length > 0
                ? jsonWorlds
                : (schema?.worldTemplates ?? []);

        return [...sourceWorlds].sort((a, b) => a.id - b.id);
    }, [jsonSeedData, schema?.worldTemplates]);
    console.log(sortedWorlds)
    //THIS VERSION MERGES THE JSON VERSION WITH THE DB VERSION. IT WILL OVERRIDE THE DB VERSION WITH THE JSON VERSION.
    //DO NOT REMOVE
    //     const sortedWorlds: WorldTemplateData[] = useMemo(() => {
    //     const merged = new Map<number, WorldTemplateData>();
    //     (schema?.worldTemplates ?? []).forEach((w) => merged.set(w.id, w));

    //     if (jsonSeedData?.success && Array.isArray(jsonSeedData.worlds)) {
    //         jsonSeedData.worlds.forEach((w) => merged.set(w.id, w));
    //     }

    //     return Array.from(merged.values()).sort((a, b) => a.id - b.id);
    // }, [jsonSeedData, schema?.worldTemplates]);

    const currentWorld: WorldTemplateData =
        worldDrafts[currentWorldIndex] ||
        sortedWorlds.find((w) => w.id === currentWorldIndex) || {
            id: currentWorldIndex,
            name: '',
            description: '',
            stages: [],
        };

    const handleUpdateField = <K extends keyof WorldTemplateData>(
        field: K,
        value: WorldTemplateData[K]
    ) => {
        setWorldDrafts((prev) => ({
            ...prev,
            [currentWorldIndex]: {
                ...currentWorld,
                [field]: value,
            },
        }));
    };

    const handleCreateNewWorld = () => {
        const existingIds = [
            ...sortedWorlds.map((w) => w.id),
            ...Object.keys(worldDrafts).map(Number),
        ];
        const nextId = existingIds.length > 0 ? Math.max(...existingIds) + 1 : 1;

        setCurrentWorldIndex(nextId);
        setStatusMsg('');
        setWorldDrafts((prev) => ({
            ...prev,
            [nextId]: {
                id: nextId,
                name: '',
                description: '',
                stages: [],
            },
        }));
    };

    const handleAddStage = () => {
        const existingStages = currentWorld.stages || [];
        const nextStageId =
            existingStages.length > 0
                ? Math.max(...existingStages.map((s) => s.id || 0)) + 1
                : 1;

        const newStage: WorldStageData = {
            id: nextStageId,
            name: '',
            description: '',
            stageType: 'normal',
            clearsRequired: 1,
            hasBossHealthBar: false,
            recommendedFleetStats: {},
            nodes: [],
            bridges: [],
        };

        handleUpdateField('stages', [...existingStages, newStage]);
    };

    const handleUpdateStage = <K extends keyof WorldStageData>(
        index: number,
        field: K,
        value: WorldStageData[K]
    ) => {
        const updatedStages = [...currentWorld.stages];
        updatedStages[index] = {
            ...updatedStages[index],
            [field]: value,
        };
        handleUpdateField('stages', updatedStages);
    };

    const handleUpdateStageRecommendedStats = (
        index: number,
        statKey: DisplayStatKey,
        value: number
    ) => {
        const currentRecStats: StatsMap = currentWorld.stages[index]?.recommendedFleetStats || {};
        const nextRecStats: StatsMap = { ...currentRecStats };
        if (value < 0 || !Number.isFinite(value)) {
            delete nextRecStats[statKey];
        } else {
            nextRecStats[statKey] = value;
        }
        handleUpdateStage(index, 'recommendedFleetStats', nextRecStats);
    };

    const handleBatchUpdateStageRecommendedStats = (
        index: number,
        newStats: StatsMap
    ) => {
        handleUpdateStage(index, 'recommendedFleetStats', newStats);
    };

    const handleUpdateStageMap = (
        index: number,
        nodes: MapNode[],
        bridges: MapBridge[]
    ) => {
        const updatedStages = [...currentWorld.stages];
        updatedStages[index] = {
            ...updatedStages[index],
            nodes,
            bridges,
        };
        handleUpdateField('stages', updatedStages);
    };

    const handleRemoveStage = (index: number) => {
        const updatedStages = currentWorld.stages.filter((_, i) => i !== index);
        handleUpdateField('stages', updatedStages);
    };

    const validateWorld = (): string | null => {
        if (!currentWorld.name || !currentWorld.name.trim()) {
            return 'World Name is required.';
        }
        return null;
    };

    const saveWorldMutation = useMutation<unknown, Error, WorldTemplateData>({
        mutationFn: async (payload: WorldTemplateData) => {
            const response = await fetch(`${apiUrl}/dev/api/write-worlds-and-stages`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });

            if (!response.ok) {
                const errText = await response.text().catch(() => '');
                throw new Error(errText || 'Host pipeline rejected world configuration.');
            }
            return response.json();
        },
        onSuccess: (_data, savedPayload) => {
            setStatusMsg('✅ World configuration saved successfully.');

            // Clear the local draft for this world so it pulls from the updated schema cache
            // setWorldDrafts((prev) => {
            //     const next = { ...prev };
            //     delete next[savedPayload.id];
            //     return next;
            // });

            // Refetch metadata so schema.worldTemplates updates with the persisted world
            //queryClient.invalidateQueries({ queryKey: ['dev-worlds-json', apiUrl] });
            //queryClient.invalidateQueries({ queryKey: ['dev-metadata', apiUrl] });
        },
        onError: (err: Error) => {
            setStatusMsg(`❌ ${err.message || 'Local connection failure.'}`);
        },
    });

    const handleSaveWorld = (e?: React.FormEvent) => {
        if (e) e.preventDefault();

        const errorMsg = validateWorld();
        if (errorMsg) {
            setStatusMsg(`❌ ${errorMsg}`);
            return;
        }

        setStatusMsg('');

        // Process stages and nodes to clean up routeMode accurately
        const processedStages: WorldStageData[] = (currentWorld.stages || []).map((stage) => {
            const nodes = stage.nodes || [];
            const bridges = stage.bridges || [];

            const processedNodes: MapNode[] = nodes.map((node) => {
                const outgoingBridgesCount = bridges.filter((b) => b.from === node.id).length;

                // routeMode should ONLY exist if nodeType is 'routing' AND it has multiple outgoing paths
                if (node.nodeType === 'routing' && outgoingBridgesCount > 1) {
                    return {
                        ...node,
                        routeMode: node.routeMode || 'auto',
                    };
                } else {
                    const { routeMode: _removed, ...restOfNode } = node;
                    return restOfNode;
                }
            });

            return {
                ...stage,
                recommendedFleetStats: stage.recommendedFleetStats ?? {},
                nodeCount: processedNodes.length,
                nodes: processedNodes,
            };
        });

        const payload: WorldTemplateData = {
            ...currentWorld,
            stages: processedStages,
        };
        console.log(payload)
        saveWorldMutation.mutate(payload);
    };
    const [isVectorExporterOpen, setIsVectorExporterOpen] = useState<boolean>(false);



    const isSaving = saveWorldMutation.isPending;

    return (
        <div style={{ display: 'flex', gap: '2rem', width: '100%', boxSizing: 'border-box' }}>
            <WorldSidebarNavigator
                worlds={sortedWorlds}
                worldDrafts={worldDrafts}
                currentWorldIndex={currentWorldIndex}
                handleSelectWorld={(id: number) => {
                    setCurrentWorldIndex(id);
                    setStatusMsg('');
                }}
                handleCreateNewWorld={handleCreateNewWorld}
                handleVectorExporterOpen={setIsVectorExporterOpen}
            />

            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '1.5rem', paddingBottom: '2rem' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', background: 'var(--dev-panel-bg, #1f2937)', border: '1px solid var(--dev-border, #374151)', padding: '1.25rem', borderRadius: '6px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <h3 style={{ margin: 0, fontSize: '1rem', color: 'var(--dev-text, #f3f4f6)' }}>
                            World #{currentWorldIndex} Configuration
                        </h3>
                        
                        <button
                            type="button"
                            onClick={handleSaveWorld}
                            disabled={isSaving}
                            style={{
                                background: isSaving ? '#4b5563' : 'var(--stat-up-bg, #16a34a)',
                                color: '#ffffff',
                                border: 'none',
                                padding: '6px 14px',
                                borderRadius: '4px',
                                fontSize: '12px',
                                fontWeight: 'bold',
                                cursor: isSaving ? 'not-allowed' : 'pointer',
                            }}
                        >
                            {isSaving ? 'Saving...' : 'Save World'}
                        </button>
                    </div>

                    {statusMsg && (
                        <div
                            style={{
                                padding: '8px 10px',
                                borderRadius: '4px',
                                fontSize: '12px',
                                fontWeight: 'bold',
                                background: statusMsg.startsWith('✅') ? 'rgba(22, 163, 74, 0.15)' : 'rgba(220, 38, 38, 0.15)',
                                border: `1px solid ${statusMsg.startsWith('✅') ? '#16a34a' : '#dc2626'}`,
                                color: statusMsg.startsWith('✅') ? '#4ade80' : '#f87171',
                            }}
                        >
                            {statusMsg}
                        </div>
                    )}

                    <div>
                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', color: 'var(--dev-text-muted, #9ca3af)', marginBottom: '4px' }}>
                            World Name
                        </label>
                        <input
                            type="text"
                            value={currentWorld.name || ''}
                            onChange={(e) => handleUpdateField('name', e.target.value)}
                            placeholder="Enter world name..."
                            style={{
                                width: '100%',
                                background: 'var(--input-bg, #111827)',
                                color: 'var(--input-text, #f3f4f6)',
                                border: '1px solid var(--input-border, #4b5563)',
                                padding: '6px 8px',
                                borderRadius: '4px',
                                fontSize: '13px',
                                boxSizing: 'border-box',
                            }}
                        />
                    </div>
                    <div>
                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', color: 'var(--dev-text-muted, #9ca3af)', marginBottom: '4px' }}>
                            Description
                        </label>
                        <textarea
                            value={currentWorld.description || ''}
                            onChange={(e) => handleUpdateField('description', e.target.value)}
                            placeholder="Enter world description..."
                            rows={2}
                            style={{
                                width: '100%',
                                background: 'var(--input-bg, #111827)',
                                color: 'var(--input-text, #f3f4f6)',
                                border: '1px solid var(--input-border, #4b5563)',
                                padding: '6px 8px',
                                borderRadius: '4px',
                                fontSize: '13px',
                                boxSizing: 'border-box',
                                resize: 'vertical',
                            }}
                        />
                    </div>
                </div>

                {/* Stages Section */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <h4 style={{ margin: 0, fontSize: '0.95rem', color: 'var(--dev-text, #f3f4f6)' }}>
                            Stages ({currentWorld.stages?.length || 0})
                        </h4>
                        <button
                            type="button"
                            onClick={handleAddStage}
                            style={{
                                background: 'var(--btn-primary-bg, #2563eb)',
                                color: 'var(--btn-primary-text, #ffffff)',
                                border: 'none',
                                padding: '6px 12px',
                                borderRadius: '4px',
                                fontSize: '12px',
                                fontWeight: 'bold',
                                cursor: 'pointer',
                            }}
                        >
                            + Add Stage
                        </button>
                    </div>

                    {currentWorld.stages?.map((stage: WorldStageData, sIndex: number) => (
                        <div
                            key={stage.id ?? sIndex}
                            style={{
                                background: 'var(--dev-card-bg, #111827)',
                                border: '1px solid var(--dev-border, #374151)',
                                borderRadius: '6px',
                                padding: '1rem',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '1rem',
                            }}
                        >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ fontSize: '0.8rem', fontWeight: 'bold', color: 'var(--dev-text-muted, #9ca3af)' }}>
                                    Stage #{sIndex + 1}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => handleRemoveStage(sIndex)}
                                    style={{
                                        background: 'var(--stat-down-bg, #dc2626)',
                                        color: 'var(--stat-down-text, #ffffff)',
                                        border: 'none',
                                        padding: '4px 8px',
                                        fontSize: '11px',
                                        borderRadius: '3px',
                                        cursor: 'pointer',
                                        fontWeight: 'bold',
                                    }}
                                >
                                    Delete Stage
                                </button>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', color: 'var(--dev-text-muted, #9ca3af)', marginBottom: '4px' }}>
                                        Stage Name
                                    </label>
                                    <input
                                        type="text"
                                        value={stage.name || ''}
                                        onChange={(e) => handleUpdateStage(sIndex, 'name', e.target.value)}
                                        placeholder="Stage name..."
                                        style={{
                                            width: '100%',
                                            background: 'var(--input-bg, #1f2937)',
                                            color: 'var(--input-text, #f3f4f6)',
                                            border: '1px solid var(--input-border, #4b5563)',
                                            padding: '6px 8px',
                                            borderRadius: '4px',
                                            fontSize: '13px',
                                            boxSizing: 'border-box',
                                        }}
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', color: 'var(--dev-text-muted, #9ca3af)', marginBottom: '4px' }}>
                                        Stage Type
                                    </label>
                                    <select
                                        value={stage.stageType || 'normal'}
                                        onChange={(e) =>
                                            handleUpdateStage(sIndex, 'stageType', e.target.value as WorldStageType)
                                        }
                                        style={{
                                            width: '100%',
                                            background: 'var(--input-bg, #1f2937)',
                                            color: 'var(--input-text, #f3f4f6)',
                                            border: '1px solid var(--input-border, #4b5563)',
                                            padding: '6px 8px',
                                            borderRadius: '4px',
                                            fontSize: '13px',
                                            boxSizing: 'border-box',
                                        }}
                                    >
                                        {WORLD_STAGE_TYPES.map((type) => (
                                            <option key={type} value={type}>
                                                {type.charAt(0).toUpperCase() + type.slice(1)}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', color: 'var(--dev-text-muted, #9ca3af)', marginBottom: '4px' }}>
                                    Description
                                </label>
                                <input
                                    type="text"
                                    value={stage.description || ''}
                                    onChange={(e) => handleUpdateStage(sIndex, 'description', e.target.value)}
                                    placeholder="Stage description..."
                                    style={{
                                        width: '100%',
                                        background: 'var(--input-bg, #1f2937)',
                                        color: 'var(--input-text, #f3f4f6)',
                                        border: '1px solid var(--input-border, #4b5563)',
                                        padding: '6px 8px',
                                        borderRadius: '4px',
                                        fontSize: '13px',
                                        boxSizing: 'border-box',
                                    }}
                                />
                            </div>

                            <div style={{ display: 'flex', gap: '2rem', alignItems: 'center' }}>
                                <div style={{ flex: 1 }}>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', color: 'var(--dev-text-muted, #9ca3af)', marginBottom: '4px' }}>
                                        Clears Required
                                    </label>
                                    <input
                                        type="number"
                                        min={1}
                                        value={stage.clearsRequired ?? 1}
                                        onChange={(e) =>
                                            handleUpdateStage(sIndex, 'clearsRequired', parseInt(e.target.value, 10) || 1)
                                        }
                                        style={{
                                            width: '100%',
                                            background: 'var(--input-bg, #1f2937)',
                                            color: 'var(--input-text, #f3f4f6)',
                                            border: '1px solid var(--input-border, #4b5563)',
                                            padding: '6px 8px',
                                            borderRadius: '4px',
                                            fontSize: '13px',
                                            boxSizing: 'border-box',
                                        }}
                                    />
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingTop: '18px' }}>
                                    <input
                                        type="checkbox"
                                        id={`boss-hp-${sIndex}`}
                                        checked={stage.hasBossHealthBar || false}
                                        onChange={(e) => handleUpdateStage(sIndex, 'hasBossHealthBar', e.target.checked)}
                                        style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                                    />
                                    <label htmlFor={`boss-hp-${sIndex}`} style={{ fontSize: '0.8125rem', color: 'var(--dev-text, #f3f4f6)', cursor: 'pointer' }}>
                                        Has Boss Health Bar
                                    </label>
                                </div>
                            </div>

                            <RecommendedStatsMatrix
                                stats={stage.recommendedFleetStats || {}}
                                onChange={(statKey, val) =>
                                    handleUpdateStageRecommendedStats(sIndex, statKey, val)
                                }
                                onBatchChange={(newStats) =>
                                    handleBatchUpdateStageRecommendedStats(sIndex, newStats)
                                }
                            />

                            {/* Integrated Stage Map Graph Editor */}
                            <StageMapEditor
                                nodes={stage.nodes || []}
                                bridges={stage.bridges || []}
                                onChange={(newNodes, newBridges) => {
                                    handleUpdateStageMap(sIndex, newNodes, newBridges);
                                }}
                            />
                        </div>
                    ))}
                    {isVectorExporterOpen && (
                        <div
                            onClick={() => setIsVectorExporterOpen(false)}
                            style={{
                                position: 'fixed',
                                top: `${NAV_BAR_HEIGHT}px`,
                                left: 0,
                                right: 0,
                                bottom: 0,
                                zIndex: 1000,
                                backgroundColor: 'rgba(0, 0, 0, 0.72)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                padding: '20px',
                                boxSizing: 'border-box',
                            }}
                        >
                            <div
                                onClick={(e) => e.stopPropagation()}
                                style={{
                                    width: 'min(1440px, 96vw)',
                                    height: `min(920px, calc(92vh - ${NAV_BAR_HEIGHT}px))`,
                                    maxHeight: '100%',
                                    backgroundColor: '#12151a',
                                    border: '1px solid #2c3340',
                                    borderRadius: '8px',
                                    overflow: 'hidden',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    boxShadow: '0 20px 50px rgba(0, 0, 0, 0.75)',
                                    boxSizing: 'border-box',
                                }}
                            >
                                <div
                                    style={{
                                        height: '40px',
                                        backgroundColor: '#1b2028',
                                        borderBottom: '1px solid #2c3340',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        padding: '0 14px',
                                        flexShrink: 0,
                                    }}
                                >
                                    <span style={{ fontSize: '12px', fontWeight: 'bold', color: '#e6edf3' }}>
                                        World #{currentWorldIndex} — Vector KML Exporter
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => setIsVectorExporterOpen(false)}
                                        style={{
                                            backgroundColor: '#262d38',
                                            color: '#e6edf3',
                                            border: '1px solid #2c3340',
                                            borderRadius: '4px',
                                            padding: '4px 10px',
                                            fontSize: '12px',
                                            fontWeight: 600,
                                            cursor: 'pointer',
                                        }}
                                    >
                                        Close
                                    </button>
                                </div>
                                <div style={{ flex: 1, minHeight: 0, width: '100%' }}>
                                    <TrueVectorKmlExporter />
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

interface WorldSidebarNavigatorProps {
    worlds: WorldTemplateData[];
    worldDrafts: Record<number, WorldTemplateData>;
    currentWorldIndex: number;
    handleSelectWorld: (id: number) => void;
    handleCreateNewWorld: () => void;
    handleVectorExporterOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

export function WorldSidebarNavigator({
    worlds,
    worldDrafts,
    currentWorldIndex,
    handleSelectWorld,
    handleCreateNewWorld,
    handleVectorExporterOpen
}: WorldSidebarNavigatorProps) {
    const [searchTerm, setSearchTerm] = useState('');

    const filteredWorlds = useMemo(() => {
        const allWorldMap = new Map<number, WorldTemplateData>();
        worlds.forEach((w) => allWorldMap.set(w.id, w));
        Object.values(worldDrafts).forEach((w) => allWorldMap.set(w.id, w));

        const normalizedQuery = searchTerm.trim().toLowerCase();

        return Array.from(allWorldMap.values())
            .sort((a, b) => a.id - b.id)
            .filter(
                (w) =>
                    !normalizedQuery ||
                    w.name?.toLowerCase().includes(normalizedQuery) ||
                    String(w.id).includes(normalizedQuery)
            );
    }, [worlds, worldDrafts, searchTerm]);

    return (
        <div
            style={{
                width: '240px',
                minWidth: '240px',
                background: 'var(--dev-panel-bg, #1f2937)',
                border: '1px solid var(--dev-border, #374151)',
                borderRadius: '6px',
                padding: '1rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '1rem',
                height: 'fit-content',
            }}
        >
            <h2 style={{ margin: 0, fontSize: '1rem', color: 'var(--dev-text, #f3f4f6)' }}>
                World Database
            </h2>

            {/* Search & Filters */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <input
                    type="text"
                    placeholder="Search world..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    style={{
                        width: '100%',
                        background: 'var(--input-bg, #111827)',
                        color: 'var(--input-text, #f3f4f6)',
                        border: '1px solid var(--input-border, #4b5563)',
                        padding: '6px 8px',
                        borderRadius: '4px',
                        fontSize: '0.875rem',
                        boxSizing: 'border-box',
                    }}
                />
                <button
                    type="button"
                    onClick={handleCreateNewWorld}
                    style={{
                        width: '100%',
                        background: 'var(--btn-secondary-bg, #374151)',
                        color: 'var(--btn-secondary-text, #ffffff)',
                        border: '1px solid var(--dev-border, #4b5563)',
                        padding: '6px',
                        borderRadius: '4px',
                        fontSize: '12px',
                        fontWeight: 'bold',
                        cursor: 'pointer',
                    }}
                >
                    + New World
                </button>
            </div>

            {/* World Cards List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '600px', overflowY: 'auto' }}>
                {filteredWorlds.length === 0 ? (
                    <span style={{ fontSize: '0.75rem', color: 'var(--dev-text-muted, #9ca3af)', textAlign: 'center', padding: '0.75rem 0' }}>
                        No matching worlds found.
                    </span>
                ) : (
                    filteredWorlds.map((world) => {
                        const isSelected = currentWorldIndex === world.id;
                        const hasUnsavedDraft = Boolean(worldDrafts[world.id]);

                        return (
                            <div
                                key={world.id}
                                onClick={() => handleSelectWorld(world.id)}
                                style={{
                                    background: isSelected ? 'var(--dev-accent-bg, #2563eb)' : 'var(--dev-card-bg, #111827)',
                                    border: `1px solid ${isSelected ? 'var(--dev-accent-border, #3b82f6)' : 'var(--dev-border, #374151)'}`,
                                    padding: '8px 10px',
                                    borderRadius: '4px',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '2px',
                                    transition: 'background 0.15s ease',
                                }}
                            >
                                <span
                                    style={{
                                        fontSize: '0.8125rem',
                                        fontWeight: 'bold',
                                        color: isSelected ? '#ffffff' : 'var(--dev-text, #f3f4f6)',
                                    }}
                                >
                                    World #{world.id} {world.name ? `- ${world.name}` : ''}
                                </span>
                                <span
                                    style={{
                                        fontSize: '0.7rem',
                                        color: isSelected ? '#e5e7eb' : 'var(--dev-text-muted, #9ca3af)',
                                        whiteSpace: 'nowrap',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                    }}
                                >
                                    {world.stages?.length || 0} Stages
                                </span>
                                {hasUnsavedDraft && (
                                    <span
                                        style={{
                                            fontSize: '0.65rem',
                                            fontWeight: 'bold',
                                            color: isSelected ? '#fef2f2' : 'var(--boss-tag-text, #ef4444)',
                                            background: isSelected ? 'rgba(0, 0, 0, 0.25)' : 'rgba(239, 68, 68, 0.1)',
                                            padding: '1px 6px',
                                            borderRadius: '3px',
                                            width: 'fit-content',
                                            marginTop: '2px',
                                        }}
                                    >
                                        Draft
                                    </span>
                                )}
                            </div>
                        );
                    })
                )}
                <button
                            type="button"
                            onClick={() => handleVectorExporterOpen(true)}
                            style={{
                                background: 'var(--btn-secondary-bg, #374151)',
                                color: '#ffffff',
                                border: '1px solid var(--dev-border, #4b5563)',
                                padding: '6px 12px',
                                borderRadius: '4px',
                                fontSize: '12px',
                                fontWeight: 'bold',
                                cursor: 'pointer',
                            }}
                        >
                            Vector KML Exporter
                        </button>
            </div>
        </div>
    );
}

interface StageMapEditorProps {
    nodes?: MapNode[];
    bridges?: MapBridge[];
    onChange: (nodes: MapNode[], bridges: MapBridge[]) => void;
}

// Helper to convert index 1 -> "A", 2 -> "B", etc.
function getAlphabetCode(index: number): string {
    let code = '';
    let num = index;
    while (num > 0) {
        let modulo = (num - 1) % 26;
        code = String.fromCharCode(65 + modulo) + code;
        num = Math.floor((num - modulo) / 26);
    }
    return code || 'A';
}

export function StageMapEditor({ nodes = [], bridges = [], onChange }: StageMapEditorProps) {
    const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
    const [connectingFromId, setConnectingFromId] = useState<string | null>(null);
    const [draggingId, setDraggingId] = useState<string | null>(null);
    const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
    const [isMinimized, setIsMinimized] = useState<boolean>(false);

    const canvasRef = useRef<HTMLDivElement>(null);

    // Image handling
    const [bgImageUrl, setBgImageUrl] = useState<string | null>(null);
    const [bgImageSize, setBgImageSize] = useState<{ width: number; height: number } | null>(null);
    const [viewScale, setViewScale] = useState<number>(0.5);
    const [isDragOverBg, setIsDragOverBg] = useState<boolean>(false);

    useEffect(() => {
        if (!bgImageUrl) {
            setBgImageSize(null);
            setViewScale(1);
            return;
        }

        const img = new Image();
        img.onload = () => {
            const naturalW = img.naturalWidth || 800;
            const naturalH = img.naturalHeight || 600;
            setBgImageSize({ width: naturalW, height: naturalH });

            const containerW = canvasRef.current?.clientWidth || naturalW;
            const initialScale = containerW > 0 && naturalW > containerW
                ? Math.max(0.25, Math.min(1, containerW / naturalW))
                : 1;
            setViewScale(initialScale);
        };
        img.src = bgImageUrl;
    }, [bgImageUrl]);

    const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
        const items = Array.from(e.dataTransfer.items || []);
        const hasImage = items.some(
            (item) => item.kind === 'file' && (item.type === 'image/png' || item.type === 'image/jpeg')
        );
        if (!hasImage) return;

        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = 'copy';
        if (!isDragOverBg) setIsDragOverBg(true);
    };

    const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
        if (e.currentTarget.contains(e.relatedTarget as Node)) return;
        setIsDragOverBg(false);
    };

    const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragOverBg(false);

        const file = Array.from(e.dataTransfer.files || []).find(
            (f) => f.type === 'image/png' || f.type === 'image/jpeg'
        );
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (ev) => {
            if (typeof ev.target?.result === 'string') {
                setBgImageUrl(ev.target.result);
            }
        };
        reader.readAsDataURL(file);
    };

    const handleAddNode = () => {
        const safeNodes = Array.isArray(nodes) ? nodes : [];
        const nextIdNum = safeNodes.length > 0 ? Math.max(...safeNodes.map(n => parseInt(n.id, 10) || 0)) + 1 : 1;
        const nextIndex = safeNodes.length > 0 ? Math.max(...safeNodes.map(n => n.nodeIndex || 0)) + 1 : 1;
        const idStr = String(nextIdNum);
        const alphaCode = getAlphabetCode(nextIndex);
        const isFirstNode = safeNodes.length === 0;

        const newNode: MapNode = {
            id: idStr,
            nodeCode: alphaCode,
            nodeType: isFirstNode ? 'start' : 'normal',
            ...(isFirstNode ? {} : { encounterPool: '' }),
            nodeIndex: nextIndex,
            isStart: isFirstNode,
            x: Math.round(60 + (safeNodes.length * 40) % 300),
            y: Math.round(60 + (safeNodes.length * 30) % 180),
        };
        onChange([...safeNodes, newNode], bridges || []);
        setSelectedNodeId(idStr);
    };

    const handleDeleteNode = (id: string) => {
        const safeNodes = Array.isArray(nodes) ? nodes : [];
        const safeBridges = Array.isArray(bridges) ? bridges : [];

        const updatedNodes = safeNodes.filter(n => n.id !== id);
        const updatedBridges = safeBridges.filter(b => b.from !== id && b.to !== id);
        onChange(updatedNodes, updatedBridges);
        if (selectedNodeId === id) setSelectedNodeId(null);
        if (connectingFromId === id) setConnectingFromId(null);
    };

    const handleUpdateNodeField = <K extends keyof MapNode>(
        id: string,
        field: K,
        value: MapNode[K]
    ) => {
        const safeNodes = Array.isArray(nodes) ? nodes : [];
        const safeBridges = Array.isArray(bridges) ? bridges : [];

        // Enforce strict index uniqueness
        if (field === 'nodeIndex') {
            const requestedIndex = Number(value) || 1;
            const exists = safeNodes.some(n => n.id !== id && n.nodeIndex === requestedIndex);
            if (exists) return;
        }

        const updatedNodes = safeNodes.map(n => {
            if (n.id === id) {
                const updated = { ...n, [field]: value };

                // If index changes and code wasn't manually overridden or you want smart sync, 
                // but since code is fully editable, we only auto-set code on creation or let user edit freely.
                if (field === 'nodeIndex' && !updated.nodeCode) {
                    updated.nodeCode = getAlphabetCode(Number(value) || 1);
                }

                if (field === 'nodeType') {
                    if (value !== 'routing') {
                        delete updated.routeMode;
                    } else if (!updated.routeMode) {
                        updated.routeMode = 'auto';
                    }

                    // Clear encounterPool if node type is neither normal nor boss
                    if (value !== 'normal' && value !== 'boss') {
                        delete updated.encounterPool;
                    } else if (!updated.encounterPool) {
                        updated.encounterPool = '';
                    }
                }
                return updated;
            }
            if (field === 'isStart' && value === true) {
                return { ...n, isStart: false };
            }
            return n;
        });
        onChange(updatedNodes, safeBridges);
    };

    // Helper to update individual bridge condition fields
    const handleUpdateBridgeCondition = (fromId: string, toId: string, newCondition: string) => {
        const safeBridges = Array.isArray(bridges) ? bridges : [];
        const updatedBridges = safeBridges.map(b => {
            if (b.from === fromId && b.to === toId) {
                return { ...b, condition: newCondition };
            }
            return b;
        });
        onChange(nodes || [], updatedBridges);
    };

    const baseWidth = bgImageSize ? bgImageSize.width : 1000;
    const baseHeight = bgImageSize ? bgImageSize.height : 400;
    const scaledWidth = Math.max(120, Math.round(baseWidth * viewScale));
    const scaledHeight = Math.max(120, Math.round(baseHeight * viewScale));

    const handleNodeInteract = (node: MapNode, e: React.PointerEvent) => {
        e.stopPropagation();
        const safeNodes = Array.isArray(nodes) ? nodes : [];
        const safeBridges = Array.isArray(bridges) ? bridges : [];

        if (connectingFromId) {
            if (connectingFromId !== node.id) {
                const exists = safeBridges.some(b => b.from === connectingFromId && b.to === node.id);
                if (!exists) {
                    // Check how many outgoing bridges this source node already has
                    const existingOutgoingCount = safeBridges.filter(b => b.from === connectingFromId).length;

                    // If this will be the 2nd (or more) outgoing bridge, default its condition label
                    const newBridge: MapBridge = {
                        from: connectingFromId,
                        to: node.id,
                        condition: existingOutgoingCount >= 1 ? 'condition' : 'default'
                    };
                    onChange(safeNodes, [...safeBridges, newBridge]);
                }
            }
            setConnectingFromId(null);
            setSelectedNodeId(node.id);
            return;
        }

        if (!canvasRef.current) return;
        const rect = canvasRef.current.getBoundingClientRect();
        const pointerX = (e.clientX - rect.left) / viewScale;
        const pointerY = (e.clientY - rect.top) / viewScale;
        setDraggingId(node.id);
        setSelectedNodeId(node.id);
        setDragOffset({
            x: pointerX - node.x,
            y: pointerY - node.y
        });
    };

    const handlePointerMove = (e: React.PointerEvent) => {
        if (!draggingId || !canvasRef.current) return;
        const safeNodes = Array.isArray(nodes) ? nodes : [];
        const safeBridges = Array.isArray(bridges) ? bridges : [];

        const rect = canvasRef.current.getBoundingClientRect();
        const pointerX = (e.clientX - rect.left) / viewScale;
        const pointerY = (e.clientY - rect.top) / viewScale;
        const newX = Math.round(Math.max(24, Math.min(baseWidth - 24, pointerX - dragOffset.x)));
        const newY = Math.round(Math.max(24, Math.min(baseHeight - 24, pointerY - dragOffset.y)));

        const updatedNodes = safeNodes.map(n => n.id === draggingId ? { ...n, x: newX, y: newY } : n);
        onChange(updatedNodes, safeBridges);
    };

    const handlePointerUp = () => {
        setDraggingId(null);
    };

    const handleRemoveBridge = (from: string, to: string) => {
        const safeNodes = Array.isArray(nodes) ? nodes : [];
        const safeBridges = Array.isArray(bridges) ? bridges : [];
        const updatedBridges = safeBridges.filter(b => !(b.from === from && b.to === to));
        onChange(safeNodes, updatedBridges);
    };

    const handleReverseBridge = (from: string, to: string) => {
        const safeNodes = Array.isArray(nodes) ? nodes : [];
        const safeBridges = Array.isArray(bridges) ? bridges : [];

        const reverseExists = safeBridges.some(b => b.from === to && b.to === from);
        const updatedBridges = safeBridges.map(b => {
            if (b.from === from && b.to === to) {
                return reverseExists ? null : { from: to, to: from, condition: b.condition };
            }
            return b;
        }).filter(Boolean) as MapBridge[];

        onChange(safeNodes, updatedBridges);
    };

    const safeNodes = Array.isArray(nodes) ? nodes : [];
    const safeBridges = Array.isArray(bridges) ? bridges : [];
    const selectedNode = safeNodes.find(n => n.id === selectedNodeId);

    // Count how many outgoing bridges the selected node has
    const selectedOutgoingBridges = selectedNode ? safeBridges.filter(b => b.from === selectedNode.id) : [];
    const hasMultipleOutgoing = selectedOutgoingBridges.length > 1;

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: isMinimized ? 0 : '1rem', background: 'var(--dev-panel-bg, #1f2937)', border: '1px solid var(--dev-border, #374151)', borderRadius: '6px', padding: '1rem' }}>
            <div
                onClick={() => setIsMinimized(prev => !prev)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setIsMinimized(prev => !prev);
                    }
                }}
                style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    cursor: 'pointer',
                    userSelect: 'none'
                }}
            >
                <h5 style={{ margin: 0, fontSize: '0.875rem', color: 'var(--dev-text, #f3f4f6)' }}>
                    {isMinimized ? '▸ ' : '▾ '}Stage Map Graph Editor
                </h5>
                {!isMinimized && (
                    <div style={{ display: 'flex', gap: '6px' }} onClick={(e) => e.stopPropagation()}>
                        {bgImageUrl && (
                            <button
                                type="button"
                                onClick={() => setBgImageUrl(null)}
                                style={{
                                    background: 'var(--btn-secondary-bg, #374151)',
                                    color: '#f3f4f6',
                                    border: '1px solid var(--dev-border, #4b5563)',
                                    padding: '4px 8px',
                                    borderRadius: '4px',
                                    fontSize: '11px',
                                    fontWeight: 'bold',
                                    cursor: 'pointer',
                                }}
                            >
                                Clear BG
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={handleAddNode}
                            style={{ background: 'var(--btn-primary-bg, #2563eb)', color: '#ffffff', border: 'none', padding: '4px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold', cursor: 'pointer' }}
                        >
                            + Add Node
                        </button>
                    </div>
                )}
            </div>

            {!isMinimized && (
                <>
                    {/* Scale Controls */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px', color: 'var(--dev-text-muted, #9ca3af)' }}>
                        <span>Scale:</span>
                        <button
                            type="button"
                            onClick={() => setViewScale(s => Math.max(0.2, Number((s - 0.1).toFixed(2))))}
                            style={{ background: 'var(--btn-secondary-bg, #374151)', color: '#f3f4f6', border: '1px solid var(--dev-border, #4b5563)', padding: '2px 7px', borderRadius: '4px', fontSize: '11px', cursor: 'pointer' }}
                        >
                            -
                        </button>
                        <input
                            type="range"
                            min={0.2}
                            max={3}
                            step={0.05}
                            value={viewScale}
                            onChange={(e) => setViewScale(parseFloat(e.target.value) || 1)}
                            style={{ width: '120px', cursor: 'pointer' }}
                        />
                        <button
                            type="button"
                            onClick={() => setViewScale(s => Math.min(3, Number((s + 0.1).toFixed(2))))}
                            style={{ background: 'var(--btn-secondary-bg, #374151)', color: '#f3f4f6', border: '1px solid var(--dev-border, #4b5563)', padding: '2px 7px', borderRadius: '4px', fontSize: '11px', cursor: 'pointer' }}
                        >
                            +
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewScale(1)}
                            style={{ background: 'var(--btn-secondary-bg, #374151)', color: '#f3f4f6', border: '1px solid var(--dev-border, #4b5563)', padding: '2px 7px', borderRadius: '4px', fontSize: '11px', cursor: 'pointer' }}
                        >
                            100%
                        </button>
                        <span>{Math.round(viewScale * 100)}% ({scaledWidth} × {scaledHeight}px)</span>
                    </div>

                    {/* Interactive Graph Canvas Wrapper */}
                    <div
                        onDragOver={handleDragOver}
                        onDragLeave={handleDragLeave}
                        onDrop={handleDrop}
                        style={{
                            position: 'relative',
                            width: '100%',
                            maxHeight: '1200px',
                            backgroundColor: 'var(--input-bg, #111827)',
                            border: `1px solid ${isDragOverBg ? '#3b82f6' : 'var(--input-border, #4b5563)'}`,
                            borderRadius: '4px',
                            overflow: 'auto',
                        }}
                    >
                        <div
                            ref={canvasRef}
                            onPointerMove={handlePointerMove}
                            onPointerUp={handlePointerUp}
                            style={{
                                position: 'relative',
                                width: `${scaledWidth}px`,
                                height: `${scaledHeight}px`,
                                cursor: draggingId ? 'grabbing' : 'default'
                            }}
                        >
                            <div
                                style={{
                                    position: 'relative',
                                    width: `${baseWidth}px`,
                                    height: `${baseHeight}px`,
                                    transform: `scale(${viewScale})`,
                                    transformOrigin: 'top left',
                                }}
                            >
                                {bgImageUrl && (
                                    <img
                                        src={bgImageUrl}
                                        alt="Stage map background"
                                        draggable={false}
                                        style={{
                                            position: 'absolute',
                                            top: 0,
                                            left: 0,
                                            width: `${baseWidth}px`,
                                            height: `${baseHeight}px`,
                                            maxWidth: 'none',
                                            pointerEvents: 'none',
                                            userSelect: 'none',
                                            zIndex: 0,
                                        }}
                                    />
                                )}
                                <svg style={{ position: 'absolute', top: 0, left: 0, width: `${baseWidth}px`, height: `${baseHeight}px`, pointerEvents: 'auto' }}>
                                    <defs>
                                        <marker
                                            id="arrow"
                                            viewBox="0 0 10 10"
                                            refX="20"
                                            refY="5"
                                            markerWidth="6"
                                            markerHeight="6"
                                            orient="auto-start-reverse"
                                        >
                                            <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--dev-border, #4b5563)" />
                                        </marker>
                                    </defs>
                                    {safeBridges.map((bridge, idx) => {
                                        const fromNode = safeNodes.find(n => n.id === bridge.from);
                                        const toNode = safeNodes.find(n => n.id === bridge.to);
                                        if (!fromNode || !toNode) return null;

                                        return (
                                            <g key={idx}>
                                                <line
                                                    x1={fromNode.x}
                                                    y1={fromNode.y}
                                                    x2={toNode.x}
                                                    y2={toNode.y}
                                                    stroke="transparent"
                                                    strokeWidth="16"
                                                    style={{ cursor: 'pointer' }}
                                                    onClick={() => handleRemoveBridge(bridge.from, bridge.to)}
                                                >
                                                    <title>{`Remove bridge ${fromNode.nodeCode} -> ${toNode.nodeCode}`}</title>
                                                </line>
                                                <line
                                                    x1={fromNode.x}
                                                    y1={fromNode.y}
                                                    x2={toNode.x}
                                                    y2={toNode.y}
                                                    stroke="var(--dev-border, #9ca3af)"
                                                    strokeWidth="3"
                                                    markerEnd="url(#arrow)"
                                                    style={{ pointerEvents: 'none' }}
                                                />
                                            </g>
                                        );
                                    })}
                                </svg>

                                {safeNodes.map(node => {
                                    const isSelected = selectedNodeId === node.id;
                                    const isConnecting = connectingFromId === node.id;

                                    return (
                                        <div
                                            key={node.id}
                                            onPointerDown={(e) => handleNodeInteract(node, e)}
                                            onContextMenu={(e) => {
                                                e.preventDefault();
                                                handleDeleteNode(node.id);
                                            }}
                                            style={{
                                                position: 'absolute',
                                                left: `${node.x - 24}px`,
                                                top: `${node.y - 24}px`,
                                                width: '48px',
                                                height: '48px',
                                                borderRadius: '50%',
                                                background: node.isStart ? 'var(--dev-accent-bg, #2563eb)' : 'var(--dev-card-bg, #374151)',
                                                border: `2px solid ${isConnecting ? '#f59e0b' : isSelected ? '#3b82f6' : 'var(--dev-border, #4b5563)'}`,
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                color: '#ffffff',
                                                fontSize: '12px',
                                                fontWeight: 'bold',
                                                cursor: connectingFromId ? 'crosshair' : 'grab',
                                                userSelect: 'none',
                                                zIndex: 10,
                                                boxShadow: isSelected ? '0 0 0 2px rgba(59, 130, 246, 0.4)' : 'none'
                                            }}
                                            title={`Node ${node.nodeCode} (Index #${node.nodeIndex}) - Type: ${node.nodeType}`}
                                        >
                                            {node.nodeCode || '?'}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {/* Selected Node Properties Inspector */}
                    {selectedNode ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', background: 'var(--dev-card-bg, #111827)', padding: '0.75rem', borderRadius: '4px', border: '1px solid var(--dev-border, #374151)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ fontSize: '0.75rem', fontWeight: 'bold', color: 'var(--dev-text-muted, #9ca3af)' }}>
                                    Editing Node {selectedNode.nodeCode} {connectingFromId === selectedNode.id ? '(Click target node for bridge)' : ''}
                                </span>
                                <div style={{ display: 'flex', gap: '6px' }}>
                                    <button
                                        type="button"
                                        onClick={() => setConnectingFromId(connectingFromId === selectedNode.id ? null : selectedNode.id)}
                                        style={{ background: connectingFromId === selectedNode.id ? '#f59e0b' : 'var(--btn-secondary-bg, #374151)', color: '#ffffff', border: 'none', padding: '2px 6px', fontSize: '10px', borderRadius: '3px', cursor: 'pointer' }}
                                    >
                                        {connectingFromId === selectedNode.id ? 'Cancel Bridge' : 'Connect Bridge'}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleDeleteNode(selectedNode.id)}
                                        style={{ background: 'var(--stat-down-bg, #dc2626)', color: '#ffffff', border: 'none', padding: '2px 6px', fontSize: '10px', borderRadius: '3px', cursor: 'pointer' }}
                                    >
                                        Delete Node
                                    </button>
                                </div>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', color: 'var(--dev-text-muted, #9ca3af)' }}>Node Code</label>
                                    <input
                                        type="text"
                                        value={selectedNode.nodeCode}
                                        onChange={(e) => handleUpdateNodeField(selectedNode.id, 'nodeCode', e.target.value)}
                                        style={{ width: '100%', background: 'var(--input-bg, #1f2937)', color: '#f3f4f6', border: '1px solid var(--input-border, #4b5563)', padding: '4px', fontSize: '11px', borderRadius: '3px', boxSizing: 'border-box' }}
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', color: 'var(--dev-text-muted, #9ca3af)' }}>Node Type</label>
                                    <select
                                        value={selectedNode.nodeType}
                                        onChange={(e) => handleUpdateNodeField(selectedNode.id, 'nodeType', e.target.value as WorldNodeType)}
                                        style={{ width: '100%', background: 'var(--input-bg, #1f2937)', color: '#f3f4f6', border: '1px solid var(--input-border, #4b5563)', padding: '4px', fontSize: '11px', borderRadius: '3px', boxSizing: 'border-box' }}
                                    >
                                        {WORLD_NODE_TYPES.map((type) => (
                                            <option key={type} value={type}>
                                                {type}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', color: 'var(--dev-text-muted, #9ca3af)' }}>Index (Unique)</label>
                                    <input
                                        type="number"
                                        min={1}
                                        value={selectedNode.nodeIndex}
                                        onChange={(e) => handleUpdateNodeField(selectedNode.id, 'nodeIndex', parseInt(e.target.value) || 1)}
                                        style={{ width: '100%', background: 'var(--input-bg, #1f2937)', color: '#f3f4f6', border: '1px solid var(--input-border, #4b5563)', padding: '4px', fontSize: '11px', borderRadius: '3px', boxSizing: 'border-box' }}
                                    />
                                </div>
                            </div>

                            {selectedNode.nodeType === 'routing' && (
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', color: 'var(--dev-text-muted, #9ca3af)', marginBottom: '4px' }}>Route Mode</label>
                                    <select
                                        value={selectedNode.routeMode || 'auto'}
                                        onChange={(e) => handleUpdateNodeField(selectedNode.id, 'routeMode', e.target.value as 'auto' | 'manual')}
                                        style={{ width: '100%', background: 'var(--input-bg, #1f2937)', color: '#f3f4f6', border: '1px solid var(--input-border, #4b5563)', padding: '4px', fontSize: '11px', borderRadius: '3px', boxSizing: 'border-box' }}
                                    >
                                        <option value="auto">Auto (Default)</option>
                                        <option value="manual">Manual</option>
                                    </select>
                                </div>
                            )}

                            {/* Encounter Pool Field (Only shown for 'normal' and 'boss' node types) */}
                            {(selectedNode.nodeType === 'normal' || selectedNode.nodeType === 'boss') && (
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', color: 'var(--dev-text-muted, #9ca3af)' }}>Encounter Pool</label>
                                    <input
                                        type="text"
                                        value={selectedNode.encounterPool || ''}
                                        placeholder="Stage_1_1_Normal_Node_A"
                                        onChange={(e) => handleUpdateNodeField(selectedNode.id, 'encounterPool', e.target.value)}
                                        style={{ width: '100%', background: 'var(--input-bg, #1f2937)', color: '#f3f4f6', border: '1px solid var(--input-border, #4b5563)', padding: '4px', fontSize: '11px', borderRadius: '3px', boxSizing: 'border-box' }}
                                    />
                                </div>
                            )}

                            {/* Bridges Direction & Routing Conditions */}
                            <div style={{ borderTop: '1px solid var(--dev-border, #374151)', paddingTop: '0.5rem', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                <span style={{ fontSize: '0.7rem', fontWeight: 'bold', color: 'var(--dev-text-muted, #9ca3af)' }}>Bridges (To/From Direction)</span>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '150px', overflowY: 'auto' }}>
                                    {safeBridges.filter(b => b.from === selectedNode.id || b.to === selectedNode.id).length === 0 ? (
                                        <span style={{ fontSize: '0.65rem', color: '#6b7280', fontStyle: 'italic' }}>No bridges connected to this node.</span>
                                    ) : (
                                        safeBridges
                                            .filter(b => b.from === selectedNode.id || b.to === selectedNode.id)
                                            .map((b, bIdx) => {
                                                const isOutgoing = b.from === selectedNode.id;
                                                const targetId = isOutgoing ? b.to : b.from;
                                                const targetNode = safeNodes.find(n => n.id === targetId);

                                                // Check if this outgoing bridge is part of a node with >1 outgoing bridges
                                                const isMultiOutgoing = isOutgoing && hasMultipleOutgoing;

                                                return (
                                                    <div key={bIdx} style={{ display: 'flex', flexDirection: 'column', gap: '4px', background: 'var(--input-bg, #111827)', padding: '6px', borderRadius: '4px', fontSize: '10px' }}>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                            <span style={{ color: '#f3f4f6', fontWeight: 'bold' }}>
                                                                {isOutgoing ? `-> Out to Node ${targetNode?.nodeCode || targetId}` : `<- In from Node ${targetNode?.nodeCode || targetId}`}
                                                            </span>
                                                            {/* Routing Condition input shown ONLY for outgoing bridges when node has >1 outgoing */}
                                                            {isMultiOutgoing && (
                                                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px' }}>
                                                                    <span style={{ fontSize: '0.65rem', color: '#9ca3af', minWidth: '55px' }}>Condition:</span>
                                                                    <input
                                                                        type="text"
                                                                        value={b.condition ?? (selectedOutgoingBridges.indexOf(b) === 0 ? 'default' : 'condition')}
                                                                        onChange={(e) => handleUpdateBridgeCondition(b.from, b.to, e.target.value)}
                                                                        placeholder="e.g. flagship_cv or default"
                                                                        style={{ flex: 1, background: '#1f2937', color: '#f3f4f6', border: '1px solid #4b5563', padding: '2px 4px', fontSize: '10px', borderRadius: '3px' }}
                                                                    />
                                                                </div>
                                                            )}
                                                            <div style={{ display: 'flex', gap: '4px' }}>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleReverseBridge(b.from, b.to)}
                                                                    style={{ background: '#2563eb', color: '#ffffff', border: 'none', padding: '1px 4px', fontSize: '9px', borderRadius: '2px', cursor: 'pointer' }}
                                                                    title="Reverse bridge direction"
                                                                >
                                                                    Reverse
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleRemoveBridge(b.from, b.to)}
                                                                    style={{ background: '#dc2626', color: '#ffffff', border: 'none', padding: '1px 4px', fontSize: '9px', borderRadius: '2px', cursor: 'pointer' }}
                                                                >
                                                                    Remove
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            })
                                    )}
                                </div>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <input
                                    type="checkbox"
                                    id={`is-start-${selectedNode.id}`}
                                    checked={!!selectedNode.isStart}
                                    onChange={(e) => handleUpdateNodeField(selectedNode.id, 'isStart', e.target.checked)}
                                />
                                <label htmlFor={`is-start-${selectedNode.id}`} style={{ fontSize: '0.75rem', color: 'var(--dev-text, #f3f4f6)', cursor: 'pointer' }}>
                                    Set as Start Node
                                </label>
                            </div>
                        </div>
                    ) : (
                        <div style={{ fontSize: '0.75rem', color: 'var(--dev-text-muted, #9ca3af)', textAlign: 'center', padding: '0.5rem' }}>
                            Click a node to configure codes, types, encounter pools, and directed bridges, or right-click to delete.
                        </div>
                    )}
                </>
            )}
        </div>
    );
}

import React from 'react';
import {
    STAT_LABELS,
    type DisplayStatKey,
    type StatsMap,
} from '@deephorizon/shared';
import { IncrementalInput } from '../../shared_components/IncrementalInput';
import { TrueVectorKmlExporter } from "./TrueVectorKmlExporter";

const ORDERED_DISPLAY_STAT_KEYS: readonly DisplayStatKey[] = (() => {
    const seen = new Set<DisplayStatKey>();
    const ordered: DisplayStatKey[] = [];

    for (const tab of STAT_MATRIX_TABS) {
        for (const key of tab.keys) {
            if (!seen.has(key)) {
                seen.add(key);
                ordered.push(key);
            }
        }
    }

    for (const key of Object.keys(STAT_LABELS) as DisplayStatKey[]) {
        if (!seen.has(key)) {
            seen.add(key);
            ordered.push(key);
        }
    }

    return ordered;
})();

const EXTRA_DISPLAY_STAT_KEYS: readonly DisplayStatKey[] = (() => {
    const tabKeys = new Set<DisplayStatKey>(
        STAT_MATRIX_TABS.flatMap((tab) => [...tab.keys])
    );
    return (Object.keys(STAT_LABELS) as DisplayStatKey[]).filter(
        (key) => !tabKeys.has(key)
    );
})();

const sanitizeStatsMap = (raw: StatsMap): StatsMap => {
    const cleaned: StatsMap = {};
    for (const key of ORDERED_DISPLAY_STAT_KEYS) {
        const val = raw[key];
        if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
            cleaned[key] = val;
        }
    }
    return cleaned;
};

interface RecommendedStatsMatrixProps {
    stats: StatsMap;
    onChange: (name: DisplayStatKey, value: number) => void;
    onBatchChange?: (newStats: StatsMap) => void;
    title?: string;
    baselineStats?: StatsMap;
}
export function RecommendedStatsMatrix({
    stats,
    onChange,
    onBatchChange,
    title = 'Recommended Fleet Stats',
    baselineStats,
}: RecommendedStatsMatrixProps) {
    const [isMinimized, setIsMinimized] = React.useState(false);
    const [showCustomTray, setShowCustomTray] = React.useState(false);
    const [customDelta, setCustomDelta] = React.useState(0);

    const baselineRef = React.useRef<StatsMap>(
        baselineStats && Object.keys(baselineStats).length > 0
            ? sanitizeStatsMap(baselineStats)
            : sanitizeStatsMap(stats)
    );
    const effectiveBaseline = baselineRef.current;

    const commitBatch = (nextStats: StatsMap) => {
        const sanitized = sanitizeStatsMap(nextStats);
        if (onBatchChange) {
            onBatchChange(sanitized);
            return;
        }
        ORDERED_DISPLAY_STAT_KEYS.forEach((key) => {
            onChange(key, sanitized[key] ?? 0);
        });
    };

    const adjustAllStats = (delta: number) => {
        if (!Number.isFinite(delta)) return;
        const updated: StatsMap = { ...sanitizeStatsMap(stats) };

        ORDERED_DISPLAY_STAT_KEYS.forEach((statKey) => {
            const currentValue = updated[statKey] ?? 0;
            if (currentValue === 0 && delta < 0) return;
            const nextVal = currentValue + delta;
            if (nextVal >= 0) {
                updated[statKey] = nextVal;
            } else {
                delete updated[statKey];
            }
        });

        commitBatch(updated);
    };

    const resetToBaseline = () => {
        const restored: StatsMap = {};
        ORDERED_DISPLAY_STAT_KEYS.forEach((statKey) => {
            const fallbackValue = effectiveBaseline[statKey] ?? 0;
            if (fallbackValue >= 0) {
                restored[statKey] = fallbackValue;
            }
        });

        commitBatch(restored);
    };

    const handleStatChange = (statKey: DisplayStatKey, rawVal: number) => {
        if (!Number.isFinite(rawVal)) return;
        if (rawVal < 0) {
            const next: StatsMap = { ...sanitizeStatsMap(stats) };
            delete next[statKey];
            if (onBatchChange) {
                onBatchChange(next);
            } else {
                onChange(statKey, 0);
            }
            return;
        }
        onChange(statKey, rawVal);
    };

    const MATRIX_STYLES = {
        card: {
            background: '#20202e',
            padding: '10px 10px',
            borderRadius: '4px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
        } as React.CSSProperties,

        groupSection: {
            marginBottom: '16px',
        } as React.CSSProperties,

        groupHeading: {
            fontSize: '12px',
            fontWeight: 'bold' as const,
            color: '#a0aec0',
            margin: '0 0 8px 0',
            textTransform: 'uppercase' as const,
            letterSpacing: '0.04em',
        } as React.CSSProperties,

        grid: {
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: '10px',
        } as React.CSSProperties,

        label: {
            fontSize: '14px',
            color: '#e2e8f0',
        } as React.CSSProperties,

        btn: {
            background: '#2d3748',
            color: '#e2e8f0',
            border: '1px solid #4a5568',
            padding: '4px 8px',
            fontSize: '11px',
            borderRadius: '3px',
            cursor: 'pointer',
            fontWeight: 'bold' as const,
            transition: 'background 0.1s ease',
            whiteSpace: 'nowrap' as const,
        } as React.CSSProperties,

        inlineInput: {
            width: '48px',
            background: '#0f0f13',
            color: '#fff',
            border: '1px solid #4a5568',
            fontSize: '11px',
            padding: '2px',
            textAlign: 'center' as const,
        } as React.CSSProperties,
    };

    const renderStatCard = (statKey: DisplayStatKey) => (
        <div key={statKey} style={MATRIX_STYLES.card}>
            <span style={MATRIX_STYLES.label}>{STAT_LABELS[statKey]}:</span>
            <div>
                <IncrementalInput
                    value={stats[statKey] ?? 0}
                    onChange={(val) => handleStatChange(statKey, val)}
                    baselineValue={effectiveBaseline[statKey] ?? 0}
                />
            </div>
        </div>
    );

    return (
        <div style={{ width: '100%', minWidth: '700px' }}>
            <h4
                onClick={() => {
                    setIsMinimized((prev) => {
                        if (!prev) setShowCustomTray(false);
                        return !prev;
                    });
                }}
                style={{
                    margin: isMinimized ? '25px 0 0 0' : '25px 0 10px 0',
                    color: '#63b3ed',
                    borderBottom: isMinimized ? 'none' : '1px solid #2d3748',
                    paddingBottom: isMinimized ? 0 : '5px',
                    cursor: 'pointer',
                    userSelect: 'none',
                }}
            >
                {isMinimized ? '▸ ' : '▾ '}
                {title}
            </h4>

            {!isMinimized && (
                <>
                    <div
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'flex-end',
                            padding: '0 10px 10px 10px',
                            gap: '15px',
                        }}
                    >
                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                                position: 'relative' as const,
                            }}
                        >
                            <span style={{ fontSize: '11px', color: '#718096', whiteSpace: 'nowrap' }}>
                                Batch Adjust:
                            </span>
                            <button
                                type="button"
                                style={MATRIX_STYLES.btn}
                                onClick={() => adjustAllStats(5)}
                            >
                                +5
                            </button>
                            <button
                                type="button"
                                style={MATRIX_STYLES.btn}
                                onClick={() => adjustAllStats(10)}
                            >
                                +10
                            </button>
                            <button
                                type="button"
                                style={{
                                    ...MATRIX_STYLES.btn,
                                    background: showCustomTray ? '#4a5568' : '#1a202c',
                                    color: '#cbd5e0',
                                }}
                                onClick={() => setShowCustomTray(!showCustomTray)}
                            >
                                {showCustomTray ? '✕ Close Custom' : '+X Custom'}
                            </button>
                            <button
                                type="button"
                                style={{
                                    ...MATRIX_STYLES.btn,
                                    background: '#742a2a',
                                    borderColor: '#9b2c2c',
                                    color: '#fff',
                                }}
                                onClick={resetToBaseline}
                                title="Reset all recommended stats to baseline"
                            >
                                ↺ Reset to Base
                            </button>

                            {showCustomTray && (
                                <div
                                    style={{
                                        position: 'absolute',
                                        top: '110%',
                                        right: 0,
                                        background: '#1a1a24',
                                        border: '1px solid #4a5568',
                                        padding: '8px',
                                        borderRadius: '4px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '8px',
                                        zIndex: 10,
                                        boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
                                    }}
                                >
                                    <span style={{ fontSize: '11px', color: '#cbd5e0' }}>Delta:</span>
                                    <input
                                        type="number"
                                        value={customDelta}
                                        onChange={(e) => setCustomDelta(Number(e.target.value))}
                                        style={MATRIX_STYLES.inlineInput}
                                    />
                                    <button
                                        type="button"
                                        style={{
                                            ...MATRIX_STYLES.btn,
                                            background: '#2c7a7b',
                                            padding: '2px 6px',
                                        }}
                                        onClick={() => {
                                            adjustAllStats(customDelta);
                                            setShowCustomTray(false);
                                        }}
                                    >
                                        Apply
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>

                    <div>
                        {STAT_MATRIX_TABS.map((tab) => (
                            <div key={tab.id} style={MATRIX_STYLES.groupSection}>
                                <div style={MATRIX_STYLES.groupHeading}>{tab.label}</div>
                                <div style={MATRIX_STYLES.grid}>
                                    {tab.keys.map((statKey) => renderStatCard(statKey))}
                                </div>
                            </div>
                        ))}

                        {EXTRA_DISPLAY_STAT_KEYS.length > 0 && (
                            <div style={MATRIX_STYLES.groupSection}>
                                <div style={MATRIX_STYLES.groupHeading}>Other Stats</div>
                                <div style={MATRIX_STYLES.grid}>
                                    {EXTRA_DISPLAY_STAT_KEYS.map((statKey) => renderStatCard(statKey))}
                                </div>
                            </div>
                        )}
                    </div>
                </>
            )}
        </div>
    );
}