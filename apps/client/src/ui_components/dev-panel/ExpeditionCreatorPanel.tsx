import React, { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useDevMetadata } from "../../hooks/useDevMetadata";
import {
    CORE_RESOURCES,
    SECONDARY_CORE_RESOURCES,
    OTHER_RESOURCES,
    allResourceTypes,
    STAT_MATRIX_TABS,
    SHIP_TYPE,
    type AllResourceTypes,
    type StatsMap,
    type DisplayStatKey,
    type SchemaConfig,
    STAT_LABELS,
} from "@deephorizon/shared";
import { EquipmentTemplateBrowser } from "../shared_components/EquipmentTemplateBrowser";

interface ExpeditionCreatorPanelProps {
    apiUrl: string;
}

type CoreResourceKey = (typeof CORE_RESOURCES)[number];
type ExtraResourceKey = Exclude<AllResourceTypes, CoreResourceKey>;

interface ExpeditionPrerequisiteInput {
    requiredExpeditionTemplateId: number | null;
    requiredWorldTemplateId: number | null;
    requiredClears: number;
}

interface ExpeditionShipTypeRequirementInput {
    shipType: string;
    minimumCount: number;
}

interface ExpeditionEquipmentRequirementInput {
    equipmentTag: string;
    minimumCount: number;
}

interface ExpeditionData {
    id: string;
    worldId: number;
    code: string;
    name: string;
    description: string;
    durationMinutes: number;
    minFleetSize: number;
    maxFleetSize: number;
    fuelCostPct: number;
    ammoCostPct: number;
    isSpecial: boolean;
    baseShipExp: number;
    rewards: Partial<Record<AllResourceTypes, number>>;
    requiredStats: StatsMap;
    prerequisites: ExpeditionPrerequisiteInput[];
    shipTypeRequirements: ExpeditionShipTypeRequirementInput[];
    equipmentRequirements: ExpeditionEquipmentRequirementInput[];
}

interface GetExpeditionsResponse {
    success?: boolean;
    expeditions?: ExpeditionData[];
}

interface EquipmentTemplateItem {
    code: string;
    type?: string;
    tags?: string[];
}

const EXTRA_RESOURCE_KEYS: ExtraResourceKey[] = [
    ...SECONDARY_CORE_RESOURCES,
    ...OTHER_RESOURCES,
] as ExtraResourceKey[];

function createEmptyExpedition(id: string, worldId = 1): ExpeditionData {
    const initialRewards: Partial<Record<AllResourceTypes, number>> = {};
    CORE_RESOURCES.forEach((res) => {
        initialRewards[res] = 0;
    });

    return {
        id,
        worldId,
        code: "",
        name: "",
        description: "",
        durationMinutes: 60,
        minFleetSize: 1,
        maxFleetSize: 6,
        fuelCostPct: 0,
        ammoCostPct: 0,
        isSpecial: false,
        baseShipExp: 0,
        rewards: initialRewards,
        requiredStats: {},
        prerequisites: [],
        shipTypeRequirements: [],
        equipmentRequirements: [],
    };
}

function formatResourceLabel(key: string): string {
    return key
        .replace(/([A-Z])/g, " $1")
        .replace(/[_-]+/g, " ")
        .replace(/\b\w/g, (ch) => ch.toUpperCase())
        .trim();
}

export default function ExpeditionCreatorPanel({ apiUrl }: ExpeditionCreatorPanelProps) {
    const queryClient = useQueryClient();
    const { data: schema } = useDevMetadata(apiUrl);

    // TODO: Wire to actual backend expedition seed/list endpoint when ready.
    const { data: expeditionSeedData } = useQuery<GetExpeditionsResponse>({
        queryKey: ["dev-expeditions-json", apiUrl],
        queryFn: async () => {
            const response = await fetch(`${apiUrl}/dev/api/get-expeditions`);
            if (!response.ok) {
                return { success: true, expeditions: [] };
            }
            return response.json();
        },
        retry: false,
    });

    const loadedExpeditions: ExpeditionData[] = useMemo(() => {
        if (Array.isArray(expeditionSeedData?.expeditions) && expeditionSeedData.expeditions.length > 0) {
            return expeditionSeedData.expeditions;
        }
        const fromSchema = (schema as unknown as { expeditions?: ExpeditionData[] } | undefined)?.expeditions;
        return Array.isArray(fromSchema) ? fromSchema : [];
    }, [expeditionSeedData, schema]);

    const equipmentTemplates: EquipmentTemplateItem[] = useMemo(() => {
        const raw = (schema as unknown as { equipmentTemplates?: EquipmentTemplateItem[] } | undefined)
            ?.equipmentTemplates;
        return Array.isArray(raw) ? raw : [];
    }, [schema]);

    const shipTypeOptions: string[] = useMemo(() => {
        if (Array.isArray(SHIP_TYPE) && SHIP_TYPE.length > 0) {
            return [...SHIP_TYPE];
        }
        const fromSchema = (schema as unknown as { shipTypes?: string[] } | undefined)?.shipTypes;
        return Array.isArray(fromSchema) ? fromSchema : [];
    }, [schema]);

    const [selectedId, setSelectedId] = useState<string>("exp-1");
    const [expeditionDrafts, setExpeditionDrafts] = useState<Record<string, ExpeditionData>>({});
    const [statusMsg, setStatusMsg] = useState<string>("");
    const [selectedExtraResource, setSelectedExtraResource] = useState<ExtraResourceKey>(
        EXTRA_RESOURCE_KEYS[0] ?? (allResourceTypes[CORE_RESOURCES.length] as ExtraResourceKey)
    );
    const [activeEquipmentReqIndex, setActiveEquipmentReqIndex] = useState<number | null>(null);
    const [equipmentBrowserOpen, setEquipmentBrowserOpen] = useState<boolean>(false);

    useEffect(() => {
        if (loadedExpeditions.length > 0 && !expeditionDrafts[selectedId]) {
            const exists = loadedExpeditions.some((e) => e.id === selectedId);
            if (!exists) {
                setSelectedId(loadedExpeditions[0].id);
            }
        }
    }, [loadedExpeditions, expeditionDrafts, selectedId]);

    const allKnownIds = useMemo(() => {
        const map = new Map<string, ExpeditionData>();
        loadedExpeditions.forEach((exp) => map.set(exp.id, exp));
        Object.entries(expeditionDrafts).forEach(([id, draft]) => map.set(id, draft));
        return Array.from(map.values());
    }, [loadedExpeditions, expeditionDrafts]);

    const currentExpedition: ExpeditionData = useMemo(() => {
        const base =
            expeditionDrafts[selectedId] ??
            loadedExpeditions.find((e) => e.id === selectedId) ??
            createEmptyExpedition(selectedId || "exp-1");

        const normalizedRewards: Partial<Record<AllResourceTypes, number>> = {
            ...(base.rewards || {}),
        };
        CORE_RESOURCES.forEach((res) => {
            if (typeof normalizedRewards[res] !== "number") {
                normalizedRewards[res] = 0;
            }
        });

        return {
            ...base,
            rewards: normalizedRewards,
            requiredStats: base.requiredStats || {},
            prerequisites: Array.isArray(base.prerequisites) ? base.prerequisites : [],
            shipTypeRequirements: Array.isArray(base.shipTypeRequirements) ? base.shipTypeRequirements : [],
            equipmentRequirements: Array.isArray(base.equipmentRequirements) ? base.equipmentRequirements : [],
        };
    }, [expeditionDrafts, loadedExpeditions, selectedId]);

    const activeExtraResourceKeys: ExtraResourceKey[] = useMemo(() => {
        const keys = Object.keys(currentExpedition.rewards || {}) as AllResourceTypes[];
        return keys.filter(
            (k): k is ExtraResourceKey => !(CORE_RESOURCES as readonly string[]).includes(k)
        );
    }, [currentExpedition.rewards]);

    const availableExtraResources: ExtraResourceKey[] = useMemo(() => {
        const activeSet = new Set<string>(activeExtraResourceKeys);
        return EXTRA_RESOURCE_KEYS.filter((k) => !activeSet.has(k));
    }, [activeExtraResourceKeys]);

    useEffect(() => {
        if (
            availableExtraResources.length > 0 &&
            !availableExtraResources.includes(selectedExtraResource)
        ) {
            setSelectedExtraResource(availableExtraResources[0]);
        }
    }, [availableExtraResources, selectedExtraResource]);

    const commitExpedition = (nextExp: ExpeditionData) => {
        setExpeditionDrafts((prev) => ({
            ...prev,
            [nextExp.id]: nextExp,
        }));
    };

    const handleUpdateField = <K extends keyof ExpeditionData>(
        field: K,
        value: ExpeditionData[K]
    ) => {
        commitExpedition({
            ...currentExpedition,
            [field]: value,
        });
    };

    const handleCreateNewExpedition = () => {
        const nextNum = allKnownIds.length + 1;
        const newId = `exp-${nextNum}`;
        const created = createEmptyExpedition(newId, currentExpedition.worldId || 1);
        setSelectedId(newId);
        setStatusMsg("");
        commitExpedition(created);
    };

    const handleRewardChange = (resourceKey: AllResourceTypes, rawVal: number) => {
        const safeVal = Number.isFinite(rawVal) ? Math.max(0, rawVal) : 0;
        commitExpedition({
            ...currentExpedition,
            rewards: {
                ...currentExpedition.rewards,
                [resourceKey]: safeVal,
            },
        });
    };

    const handleAddExtraResource = () => {
        if (!selectedExtraResource) return;
        if (selectedExtraResource in (currentExpedition.rewards || {})) return;
        commitExpedition({
            ...currentExpedition,
            rewards: {
                ...currentExpedition.rewards,
                [selectedExtraResource]: 0,
            },
        });
    };

    const handleRemoveExtraResource = (resourceKey: ExtraResourceKey) => {
        const nextRewards = { ...currentExpedition.rewards };
        delete nextRewards[resourceKey];
        commitExpedition({
            ...currentExpedition,
            rewards: nextRewards,
        });
    };

    const handleRequiredStatChange = (statKey: DisplayStatKey, value: number) => {
        const nextStats: StatsMap = { ...currentExpedition.requiredStats };
        if (!Number.isFinite(value) || value <= 0) {
            delete nextStats[statKey];
        } else {
            nextStats[statKey] = value;
        }
        handleUpdateField("requiredStats", nextStats);
    };

    const handleBatchRequiredStatsChange = (newStats: StatsMap) => {
        handleUpdateField("requiredStats", newStats);
    };

    const handleAddPrerequisite = () => {
        handleUpdateField("prerequisites", [
            ...currentExpedition.prerequisites,
            {
                requiredExpeditionTemplateId: null,
                requiredWorldTemplateId: null,
                requiredClears: 1,
            },
        ]);
    };

    const handleUpdatePrerequisite = <K extends keyof ExpeditionPrerequisiteInput>(
        index: number,
        field: K,
        value: ExpeditionPrerequisiteInput[K]
    ) => {
        const next = [...currentExpedition.prerequisites];
        next[index] = { ...next[index], [field]: value };
        handleUpdateField("prerequisites", next);
    };

    const handleRemovePrerequisite = (index: number) => {
        handleUpdateField(
            "prerequisites",
            currentExpedition.prerequisites.filter((_, i) => i !== index)
        );
    };

    const handleAddShipTypeRequirement = () => {
        handleUpdateField("shipTypeRequirements", [
            ...currentExpedition.shipTypeRequirements,
            { shipType: shipTypeOptions[0] ?? "", minimumCount: 1 },
        ]);
    };

    const handleUpdateShipTypeRequirement = <K extends keyof ExpeditionShipTypeRequirementInput>(
        index: number,
        field: K,
        value: ExpeditionShipTypeRequirementInput[K]
    ) => {
        const next = [...currentExpedition.shipTypeRequirements];
        next[index] = { ...next[index], [field]: value };
        handleUpdateField("shipTypeRequirements", next);
    };

    const handleRemoveShipTypeRequirement = (index: number) => {
        handleUpdateField(
            "shipTypeRequirements",
            currentExpedition.shipTypeRequirements.filter((_, i) => i !== index)
        );
    };

    const handleAddEquipmentRequirement = () => {
        handleUpdateField("equipmentRequirements", [
            ...currentExpedition.equipmentRequirements,
            { equipmentTag: "", minimumCount: 1 },
        ]);
    };

    const handleUpdateEquipmentRequirement = <K extends keyof ExpeditionEquipmentRequirementInput>(
        index: number,
        field: K,
        value: ExpeditionEquipmentRequirementInput[K]
    ) => {
        const next = [...currentExpedition.equipmentRequirements];
        next[index] = { ...next[index], [field]: value };
        handleUpdateField("equipmentRequirements", next);
    };

    const handleRemoveEquipmentRequirement = (index: number) => {
        if (activeEquipmentReqIndex === index) {
            setActiveEquipmentReqIndex(null);
            setEquipmentBrowserOpen(false);
        }
        handleUpdateField(
            "equipmentRequirements",
            currentExpedition.equipmentRequirements.filter((_, i) => i !== index)
        );
    };

    // TODO: Replace stub endpoint with real expedition persistence route.
    const saveExpeditionMutation = useMutation<unknown, Error, ExpeditionData>({
        mutationFn: async (payload: ExpeditionData) => {
            const response = await fetch(`${apiUrl}/dev/api/write-expeditions`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
            if (!response.ok) {
                throw new Error("Expedition save endpoint stub rejected or unreachable.");
            }
            return response.json();
        },
        onSuccess: () => {
            setStatusMsg("Expedition draft saved.");
            queryClient.invalidateQueries({ queryKey: ["dev-expeditions-json", apiUrl] });
        },
        onError: (err: Error) => {
            setStatusMsg(`Stub notice: ${err.message}`);
        },
    });

    const handleSaveExpedition = () => {
        if (!currentExpedition.name.trim() || !currentExpedition.code.trim()) {
            setStatusMsg("Code and Name are required.");
            return;
        }
        setStatusMsg("");
        saveExpeditionMutation.mutate(currentExpedition);
    };

    const inputStyle: React.CSSProperties = {
        width: "100%",
        backgroundColor: "#111827",
        color: "#f3f4f6",
        border: "1px solid #4b5563",
        padding: "6px 8px",
        borderRadius: "4px",
        fontSize: "13px",
        boxSizing: "border-box",
    };

    const labelStyle: React.CSSProperties = {
        display: "block",
        fontSize: "0.75rem",
        fontWeight: "bold",
        color: "#9ca3af",
        marginBottom: "4px",
    };

    const panelStyle: React.CSSProperties = {
        display: "flex",
        flexDirection: "column",
        gap: "0.85rem",
        backgroundColor: "#1f2937",
        border: "1px solid #374151",
        padding: "1.25rem",
        borderRadius: "6px",
    };

    return (
        <div style={{ display: "flex", gap: "2rem", width: "100%", boxSizing: "border-box", color: "#f3f4f6", padding: "1rem" }}>
            {/* Expedition Navigator */}
            <div
                style={{
                    width: "240px",
                    flexShrink: 0,
                    backgroundColor: "#1f2937",
                    border: "1px solid #374151",
                    borderRadius: "6px",
                    padding: "1rem",
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.75rem",
                    alignSelf: "flex-start",
                }}
            >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <h4 style={{ margin: 0, fontSize: "0.9rem" }}>Expeditions</h4>
                    <button
                        type="button"
                        onClick={handleCreateNewExpedition}
                        style={{
                            backgroundColor: "#2563eb",
                            color: "#ffffff",
                            border: "none",
                            padding: "4px 8px",
                            borderRadius: "4px",
                            fontSize: "11px",
                            fontWeight: "bold",
                            cursor: "pointer",
                        }}
                    >
                        + New
                    </button>
                </div>

                {allKnownIds.length === 0 ? (
                    <div style={{ fontSize: "0.75rem", color: "#9ca3af" }}>
                        No seeded expeditions loaded. Using draft {currentExpedition.id}.
                    </div>
                ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                        {allKnownIds.map((exp) => {
                            const isActive = exp.id === currentExpedition.id;
                            return (
                                <button
                                    key={exp.id}
                                    type="button"
                                    onClick={() => {
                                        setSelectedId(exp.id);
                                        setStatusMsg("");
                                    }}
                                    style={{
                                        textAlign: "left",
                                        padding: "8px 10px",
                                        borderRadius: "4px",
                                        border: `1px solid ${isActive ? "#3b82f6" : "#374151"}`,
                                        backgroundColor: isActive ? "#1e3a8a" : "#111827",
                                        color: "#f3f4f6",
                                        cursor: "pointer",
                                        fontSize: "12px",
                                    }}
                                >
                                    <div style={{ fontWeight: "bold" }}>
                                        {exp.code ? `[${exp.code}] ` : ""}
                                        {exp.name || exp.id}
                                    </div>
                                    <div style={{ fontSize: "10px", color: "#9ca3af", marginTop: "2px" }}>
                                        World #{exp.worldId} · {exp.durationMinutes}m
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Main Expedition Editor */}
            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "1.5rem", paddingBottom: "2rem" }}>
                <div style={panelStyle}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <h3 style={{ margin: 0, fontSize: "1rem" }}>
                            Expedition Editor — {currentExpedition.id}
                        </h3>
                        <button
                            type="button"
                            onClick={handleSaveExpedition}
                            disabled={saveExpeditionMutation.isPending}
                            style={{
                                backgroundColor: saveExpeditionMutation.isPending ? "#4b5563" : "#16a34a",
                                color: "#ffffff",
                                border: "none",
                                padding: "6px 14px",
                                borderRadius: "4px",
                                fontSize: "12px",
                                fontWeight: "bold",
                                cursor: saveExpeditionMutation.isPending ? "not-allowed" : "pointer",
                            }}
                        >
                            {saveExpeditionMutation.isPending ? "Saving..." : "Save Expedition"}
                        </button>
                    </div>

                    {statusMsg && (
                        <div
                            style={{
                                padding: "8px 10px",
                                borderRadius: "4px",
                                fontSize: "12px",
                                backgroundColor: "#111827",
                                border: "1px solid #4b5563",
                                color: "#e5e7eb",
                            }}
                        >
                            {statusMsg}
                        </div>
                    )}

                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "1rem" }}>
                        <div>
                            <label style={labelStyle}>World ID</label>
                            <input
                                type="number"
                                min={1}
                                value={currentExpedition.worldId}
                                onChange={(e) =>
                                    handleUpdateField("worldId", parseInt(e.target.value, 10) || 1)
                                }
                                style={inputStyle}
                            />
                        </div>
                        <div>
                            <label style={labelStyle}>Code</label>
                            <input
                                type="text"
                                value={currentExpedition.code}
                                onChange={(e) => handleUpdateField("code", e.target.value)}
                                placeholder="e.g. EXP-101"
                                style={inputStyle}
                            />
                        </div>
                        <div>
                            <label style={labelStyle}>Name</label>
                            <input
                                type="text"
                                value={currentExpedition.name}
                                onChange={(e) => handleUpdateField("name", e.target.value)}
                                placeholder="Expedition name..."
                                style={inputStyle}
                            />
                        </div>
                    </div>

                    <div>
                        <label style={labelStyle}>Description</label>
                        <textarea
                            rows={2}
                            value={currentExpedition.description}
                            onChange={(e) => handleUpdateField("description", e.target.value)}
                            placeholder="Expedition briefing and notes..."
                            style={{ ...inputStyle, resize: "vertical" }}
                        />
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "1rem" }}>
                        <div>
                            <label style={labelStyle}>Duration (Minutes)</label>
                            <input
                                type="number"
                                min={1}
                                value={currentExpedition.durationMinutes}
                                onChange={(e) =>
                                    handleUpdateField(
                                        "durationMinutes",
                                        Math.max(1, parseInt(e.target.value, 10) || 1)
                                    )
                                }
                                style={inputStyle}
                            />
                        </div>
                        <div>
                            <label style={labelStyle}>Min Fleet Size</label>
                            <input
                                type="number"
                                min={1}
                                max={6}
                                value={currentExpedition.minFleetSize}
                                onChange={(e) =>
                                    handleUpdateField(
                                        "minFleetSize",
                                        Math.max(1, parseInt(e.target.value, 10) || 1)
                                    )
                                }
                                style={inputStyle}
                            />
                        </div>
                        <div>
                            <label style={labelStyle}>Max Fleet Size</label>
                            <input
                                type="number"
                                min={1}
                                max={6}
                                value={currentExpedition.maxFleetSize}
                                onChange={(e) =>
                                    handleUpdateField(
                                        "maxFleetSize",
                                        Math.max(1, parseInt(e.target.value, 10) || 1)
                                    )
                                }
                                style={inputStyle}
                            />
                        </div>
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "1rem", alignItems: "center" }}>
                        <div>
                            <label style={labelStyle}>Fuel Cost (%)</label>
                            <input
                                type="number"
                                min={0}
                                max={100}
                                value={currentExpedition.fuelCostPct}
                                onChange={(e) =>
                                    handleUpdateField(
                                        "fuelCostPct",
                                        Math.max(0, Number(e.target.value) || 0)
                                    )
                                }
                                style={inputStyle}
                            />
                        </div>
                        <div>
                            <label style={labelStyle}>Ammo Cost (%)</label>
                            <input
                                type="number"
                                min={0}
                                max={100}
                                value={currentExpedition.ammoCostPct}
                                onChange={(e) =>
                                    handleUpdateField(
                                        "ammoCostPct",
                                        Math.max(0, Number(e.target.value) || 0)
                                    )
                                }
                                style={inputStyle}
                            />
                        </div>
                        <div>
                            <label style={labelStyle}>Base Ship EXP</label>
                            <input
                                type="number"
                                min={0}
                                value={currentExpedition.baseShipExp}
                                onChange={(e) =>
                                    handleUpdateField(
                                        "baseShipExp",
                                        Math.max(0, parseInt(e.target.value, 10) || 0)
                                    )
                                }
                                style={inputStyle}
                            />
                        </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <input
                            type="checkbox"
                            id="expedition-is-special"
                            checked={currentExpedition.isSpecial}
                            onChange={(e) => handleUpdateField("isSpecial", e.target.checked)}
                            style={{ width: "16px", height: "16px", cursor: "pointer" }}
                        />
                        <label
                            htmlFor="expedition-is-special"
                            style={{ fontSize: "0.85rem", cursor: "pointer" }}
                        >
                            Is Special Expedition
                        </label>
                    </div>
                </div>

                {/* Prerequisites Section */}
                <div style={panelStyle}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <h4 style={{ margin: 0, fontSize: "0.95rem" }}>Prerequisites</h4>
                        <button
                            type="button"
                            onClick={handleAddPrerequisite}
                            style={{
                                backgroundColor: "#2563eb",
                                color: "#ffffff",
                                border: "none",
                                padding: "4px 10px",
                                borderRadius: "4px",
                                fontSize: "11px",
                                fontWeight: "bold",
                                cursor: "pointer",
                            }}
                        >
                            + Add Prerequisite
                        </button>
                    </div>

                    {currentExpedition.prerequisites.length === 0 ? (
                        <div style={{ fontSize: "0.75rem", color: "#9ca3af" }}>
                            No prerequisites configured.
                        </div>
                    ) : (
                        <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
                            {currentExpedition.prerequisites.map((prereq, idx) => (
                                <div
                                    key={idx}
                                    style={{
                                        display: "grid",
                                        gridTemplateColumns: "1fr 1fr 1fr auto",
                                        gap: "0.65rem",
                                        alignItems: "end",
                                        backgroundColor: "#111827",
                                        border: "1px solid #374151",
                                        borderRadius: "4px",
                                        padding: "0.65rem",
                                    }}
                                >
                                    <div>
                                        <label style={labelStyle}>Required Expedition ID</label>
                                        <input
                                            type="number"
                                            min={1}
                                            value={prereq.requiredExpeditionTemplateId ?? ""}
                                            placeholder="Optional ID"
                                            onChange={(e) => {
                                                const val = e.target.value.trim();
                                                handleUpdatePrerequisite(
                                                    idx,
                                                    "requiredExpeditionTemplateId",
                                                    val ? Math.max(1, parseInt(val, 10) || 1) : null
                                                );
                                            }}
                                            style={inputStyle}
                                        />
                                    </div>
                                    <div>
                                        <label style={labelStyle}>Required World ID</label>
                                        <input
                                            type="number"
                                            min={1}
                                            value={prereq.requiredWorldTemplateId ?? ""}
                                            placeholder="Optional ID"
                                            onChange={(e) => {
                                                const val = e.target.value.trim();
                                                handleUpdatePrerequisite(
                                                    idx,
                                                    "requiredWorldTemplateId",
                                                    val ? Math.max(1, parseInt(val, 10) || 1) : null
                                                );
                                            }}
                                            style={inputStyle}
                                        />
                                    </div>
                                    <div>
                                        <label style={labelStyle}>Required Clears</label>
                                        <input
                                            type="number"
                                            min={1}
                                            value={prereq.requiredClears}
                                            onChange={(e) =>
                                                handleUpdatePrerequisite(
                                                    idx,
                                                    "requiredClears",
                                                    Math.max(1, parseInt(e.target.value, 10) || 1)
                                                )
                                            }
                                            style={inputStyle}
                                        />
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => handleRemovePrerequisite(idx)}
                                        style={{
                                            backgroundColor: "#7f1d1d",
                                            color: "#fecaca",
                                            border: "none",
                                            borderRadius: "4px",
                                            padding: "7px 10px",
                                            fontSize: "11px",
                                            cursor: "pointer",
                                        }}
                                    >
                                        Remove
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Rewards Section */}
                <div style={panelStyle}>
                    <h4 style={{ margin: 0, fontSize: "0.95rem" }}>Rewards</h4>

                    <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "0.75rem" }}>
                        {CORE_RESOURCES.map((resKey) => (
                            <div
                                key={resKey}
                                style={{
                                    backgroundColor: "#111827",
                                    border: "1px solid #374151",
                                    borderRadius: "4px",
                                    padding: "0.6rem",
                                }}
                            >
                                <label style={labelStyle}>{formatResourceLabel(resKey)}</label>
                                <input
                                    type="number"
                                    min={0}
                                    value={currentExpedition.rewards[resKey] ?? 0}
                                    onChange={(e) => handleRewardChange(resKey, Number(e.target.value))}
                                    style={inputStyle}
                                />
                            </div>
                        ))}
                    </div>

                    <div
                        style={{
                            display: "flex",
                            gap: "0.75rem",
                            alignItems: "center",
                            borderTop: "1px solid #374151",
                            paddingTop: "0.85rem",
                        }}
                    >
                        <select
                            value={selectedExtraResource}
                            disabled={availableExtraResources.length === 0}
                            onChange={(e) =>
                                setSelectedExtraResource(e.target.value as ExtraResourceKey)
                            }
                            style={{ ...inputStyle, maxWidth: "320px" }}
                        >
                            {availableExtraResources.length === 0 ? (
                                <option value="">All secondary &amp; other resources added</option>
                            ) : (
                                availableExtraResources.map((resKey) => (
                                    <option key={resKey} value={resKey}>
                                        {formatResourceLabel(resKey)} ({resKey})
                                    </option>
                                ))
                            )}
                        </select>
                        <button
                            type="button"
                            disabled={availableExtraResources.length === 0}
                            onClick={handleAddExtraResource}
                            style={{
                                backgroundColor: availableExtraResources.length === 0 ? "#4b5563" : "#2563eb",
                                color: "#ffffff",
                                border: "none",
                                padding: "7px 12px",
                                borderRadius: "4px",
                                fontSize: "12px",
                                fontWeight: "bold",
                                cursor: availableExtraResources.length === 0 ? "not-allowed" : "pointer",
                            }}
                        >
                            + Add Secondary / Other Resource
                        </button>
                    </div>

                    {activeExtraResourceKeys.length > 0 && (
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "0.75rem" }}>
                            {activeExtraResourceKeys.map((resKey) => (
                                <div
                                    key={resKey}
                                    style={{
                                        backgroundColor: "#111827",
                                        border: "1px solid #374151",
                                        borderRadius: "4px",
                                        padding: "0.6rem",
                                        display: "flex",
                                        flexDirection: "column",
                                        gap: "0.4rem",
                                    }}
                                >
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                        <span style={{ fontSize: "0.75rem", fontWeight: "bold", color: "#d1d5db" }}>
                                            {formatResourceLabel(resKey)}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => handleRemoveExtraResource(resKey)}
                                            style={{
                                                backgroundColor: "#7f1d1d",
                                                color: "#fecaca",
                                                border: "none",
                                                borderRadius: "3px",
                                                padding: "1px 6px",
                                                fontSize: "10px",
                                                cursor: "pointer",
                                            }}
                                        >
                                            Remove
                                        </button>
                                    </div>
                                    <input
                                        type="number"
                                        min={0}
                                        value={currentExpedition.rewards[resKey] ?? 0}
                                        onChange={(e) =>
                                            handleRewardChange(resKey, Number(e.target.value))
                                        }
                                        style={inputStyle}
                                    />
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Ship Type & Equipment Requirements Section */}
                <div style={panelStyle}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <h4 style={{ margin: 0, fontSize: "0.95rem" }}>Ship Type Requirements</h4>
                        <button
                            type="button"
                            onClick={handleAddShipTypeRequirement}
                            style={{
                                backgroundColor: "#2563eb",
                                color: "#ffffff",
                                border: "none",
                                padding: "4px 10px",
                                borderRadius: "4px",
                                fontSize: "11px",
                                fontWeight: "bold",
                                cursor: "pointer",
                            }}
                        >
                            + Add Ship Type
                        </button>
                    </div>

                    {currentExpedition.shipTypeRequirements.length === 0 ? (
                        <div style={{ fontSize: "0.75rem", color: "#9ca3af" }}>
                            No ship type requirements configured.
                        </div>
                    ) : (
                        <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
                            {currentExpedition.shipTypeRequirements.map((req, idx) => (
                                <div
                                    key={idx}
                                    style={{
                                        display: "grid",
                                        gridTemplateColumns: "2fr 1fr auto",
                                        gap: "0.65rem",
                                        alignItems: "end",
                                        backgroundColor: "#111827",
                                        border: "1px solid #374151",
                                        borderRadius: "4px",
                                        padding: "0.65rem",
                                    }}
                                >
                                    <div>
                                        <label style={labelStyle}>Ship Type</label>
                                        <select
                                            value={req.shipType || ""}
                                            onChange={(e) =>
                                                handleUpdateShipTypeRequirement(idx, "shipType", e.target.value)
                                            }
                                            style={inputStyle}
                                        >
                                            <option value="">-- Select Ship Type --</option>
                                            {shipTypeOptions.map((st) => (
                                                <option key={st} value={st}>
                                                    {st}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label style={labelStyle}>Minimum Count</label>
                                        <input
                                            type="number"
                                            min={1}
                                            value={req.minimumCount}
                                            onChange={(e) =>
                                                handleUpdateShipTypeRequirement(
                                                    idx,
                                                    "minimumCount",
                                                    Math.max(1, parseInt(e.target.value, 10) || 1)
                                                )
                                            }
                                            style={inputStyle}
                                        />
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => handleRemoveShipTypeRequirement(idx)}
                                        style={{
                                            backgroundColor: "#7f1d1d",
                                            color: "#fecaca",
                                            border: "none",
                                            borderRadius: "4px",
                                            padding: "7px 10px",
                                            fontSize: "11px",
                                            cursor: "pointer",
                                        }}
                                    >
                                        Remove
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}

                    <div
                        style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            borderTop: "1px solid #374151",
                            paddingTop: "0.85rem",
                        }}
                    >
                        <h4 style={{ margin: 0, fontSize: "0.95rem" }}>Equipment Requirements</h4>
                        <button
                            type="button"
                            onClick={handleAddEquipmentRequirement}
                            style={{
                                backgroundColor: "#2563eb",
                                color: "#ffffff",
                                border: "none",
                                padding: "4px 10px",
                                borderRadius: "4px",
                                fontSize: "11px",
                                fontWeight: "bold",
                                cursor: "pointer",
                            }}
                        >
                            + Add Equipment Requirement
                        </button>
                    </div>

                    {currentExpedition.equipmentRequirements.length === 0 ? (
                        <div style={{ fontSize: "0.75rem", color: "#9ca3af" }}>
                            No equipment requirements configured.
                        </div>
                    ) : (
                        <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
                            {currentExpedition.equipmentRequirements.map((req, idx) => (
                                <div
                                    key={idx}
                                    style={{
                                        display: "grid",
                                        gridTemplateColumns: "2fr 1fr auto",
                                        gap: "0.65rem",
                                        alignItems: "end",
                                        backgroundColor: "#111827",
                                        border: "1px solid #374151",
                                        borderRadius: "4px",
                                        padding: "0.65rem",
                                    }}
                                >
                                    <div>
                                        <label style={labelStyle}>Equipment Template</label>
                                        <select
                                            value={req.equipmentTag || ""}
                                            onChange={(e) => {
                                                if (e.target.value === "__SEARCH__") {
                                                    setActiveEquipmentReqIndex(idx);
                                                    setEquipmentBrowserOpen(true);
                                                } else {
                                                    handleUpdateEquipmentRequirement(
                                                        idx,
                                                        "equipmentTag",
                                                        e.target.value
                                                    );
                                                }
                                            }}
                                            style={inputStyle}
                                        >
                                            <option value="">-- Unassigned --</option>
                                            <option value="__SEARCH__">🔍 Open Template Browser...</option>
                                            {/* Shows auxiliary and 'resource' in code equipment only */}
                                            {[...equipmentTemplates]
                                                .filter((template) => /aux|res/i.test(template.code))
                                                .sort((a, b) => a.code.localeCompare(b.code))
                                                .map((template) => (
                                                    <option key={template.code} value={template.code}>
                                                        {template.code}
                                                        {template.type ? ` (${template.type})` : ""}
                                                    </option>
                                                ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label style={labelStyle}>Minimum Count</label>
                                        <input
                                            type="number"
                                            min={1}
                                            value={req.minimumCount}
                                            onChange={(e) =>
                                                handleUpdateEquipmentRequirement(
                                                    idx,
                                                    "minimumCount",
                                                    Math.max(1, parseInt(e.target.value, 10) || 1)
                                                )
                                            }
                                            style={inputStyle}
                                        />
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => handleRemoveEquipmentRequirement(idx)}
                                        style={{
                                            backgroundColor: "#7f1d1d",
                                            color: "#fecaca",
                                            border: "none",
                                            borderRadius: "4px",
                                            padding: "7px 10px",
                                            fontSize: "11px",
                                            cursor: "pointer",
                                        }}
                                    >
                                        Remove
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Required Stats Section */}
                <div style={panelStyle}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <h4 style={{ margin: 0, fontSize: "0.95rem" }}>Required Stats</h4>
                        <button
                            type="button"
                            onClick={() => handleBatchRequiredStatsChange({})}
                            style={{
                                backgroundColor: "#374151",
                                color: "#f3f4f6",
                                border: "1px solid #4b5563",
                                padding: "4px 10px",
                                borderRadius: "4px",
                                fontSize: "11px",
                                cursor: "pointer",
                            }}
                        >
                            Clear Required Stats
                        </button>
                    </div>

                    {STAT_MATRIX_TABS.map((tab) => (
                        <div key={tab.id} style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                            <div
                                style={{
                                    fontSize: "0.72rem",
                                    fontWeight: "bold",
                                    color: "#9ca3af",
                                    textTransform: "uppercase",
                                }}
                            >
                                {tab.label}
                            </div>
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "0.65rem" }}>
                                {tab.keys.map((statKey) => (
                                    <div
                                        key={statKey}
                                        style={{
                                            backgroundColor: "#111827",
                                            border: "1px solid #374151",
                                            borderRadius: "4px",
                                            padding: "0.5rem 0.65rem",
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "space-between",
                                            gap: "0.5rem",
                                        }}
                                    >
                                        <span style={{ fontSize: "0.8rem", color: "#e5e7eb" }}>
                                            {STAT_LABELS[statKey] ?? String(statKey)}
                                        </span>
                                        <input
                                            type="number"
                                            min={0}
                                            value={currentExpedition.requiredStats[statKey] ?? 0}
                                            onChange={(e) =>
                                                handleRequiredStatChange(
                                                    statKey,
                                                    Number(e.target.value)
                                                )
                                            }
                                            style={{ ...inputStyle, width: "76px" }}
                                        />
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {schema && (
                <EquipmentTemplateBrowser
                    isOpen={equipmentBrowserOpen}
                    onClose={() => {
                        setEquipmentBrowserOpen(false);
                        setActiveEquipmentReqIndex(null);
                    }}
                    onSelect={(code: string) => {
                        if (activeEquipmentReqIndex !== null) {
                            handleUpdateEquipmentRequirement(
                                activeEquipmentReqIndex,
                                "equipmentTag",
                                code
                            );
                        }
                        setEquipmentBrowserOpen(false);
                        setActiveEquipmentReqIndex(null);
                    }}
                    schema={schema}
                    prioritizeKeywords={"res,aux"}
                />
            )}
        </div>
    );
}