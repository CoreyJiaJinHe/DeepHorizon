import type { UnifiedJsonEnemyClass } from "@deephorizon/shared/index";
import { useMemo } from "react";
import type { SchemaConfig } from "../types";

interface EnemySidebarCodexProps {
    existingEntities: UnifiedJsonEnemyClass[];
    searchTerm: string;
    setSearchTerm: (value: string) => void;
    filterType: string;
    setFilterType: (value: string) => void;
    schema: SchemaConfig;
    handleCreateNew: () => void;
    selectedEntityIndex: number | null;
    handleSelectEntity: (index: number) => void;
}

export function EnemySidebarCodex({
    existingEntities,
    searchTerm,
    setSearchTerm,
    filterType,
    setFilterType,
    schema,
    handleCreateNew,
    selectedEntityIndex,
    handleSelectEntity,
}: EnemySidebarCodexProps) {
    const filteredEntities = useMemo(() => {
        return existingEntities.filter(e => {
            const matchesSearch = e.shipClass.toLowerCase().includes(searchTerm.toLowerCase());
            const matchesType = filterType === "all" || e.shipType === filterType;
            return matchesSearch && matchesType;
        });
    }, [existingEntities, searchTerm, filterType]);

    return (
        <div style={{
            width: '30%',
            display: 'flex',
            flexDirection: 'column',
            backgroundColor: 'var(--dev-panel-bg, #1f2937)',
            borderRadius: '0.5rem',
            padding: '1rem',
            border: '1px solid var(--dev-border, #374151)',
            boxSizing: 'border-box'
        }}>
            <h2 style={{
                margin: '0 0 1rem 0',
                fontSize: '1.25rem',
                color: 'var(--dev-text-heading, #f3f4f6)'
            }}>
                Enemy Database
            </h2>

            {/* Search & Filters */}
            <div style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.5rem',
                marginBottom: '1rem'
            }}>
                <input
                    type="text"
                    placeholder="Search class name..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    style={{
                        width: '100%',
                        padding: '0.5rem',
                        backgroundColor: 'var(--input-bg, #111827)',
                        border: '1px solid var(--input-border, #4b5563)',
                        borderRadius: '0.25rem',
                        fontSize: '0.875rem',
                        color: 'var(--input-text, #fff)',
                        boxSizing: 'border-box'
                    }}
                />
                <div style={{
                    display: 'flex',
                    gap: '0.5rem'
                }}>
                    <select
                        value={filterType}
                        onChange={(e) => setFilterType(e.target.value)}
                        style={{
                            flexGrow: 1,
                            padding: '0.5rem',
                            backgroundColor: 'var(--input-bg, #111827)',
                            border: '1px solid var(--input-border, #4b5563)',
                            borderRadius: '0.25rem',
                            fontSize: '0.875rem',
                            color: 'var(--input-text, #fff)',
                            boxSizing: 'border-box'
                        }}
                    >
                        <option value="all">All Types</option>
                        {schema.shipTypes.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                    <button
                        onClick={handleCreateNew}
                        style={{
                            backgroundColor: 'var(--btn-primary-bg, #2563eb)',
                            color: 'var(--btn-primary-text, #fff)',
                            padding: '0.5rem 0.75rem',
                            borderRadius: '0.25rem',
                            fontSize: '0.875rem',
                            fontWeight: 600,
                            border: 'none',
                            cursor: 'pointer'
                        }}
                    >
                        + New
                    </button>
                </div>
            </div>

            {/* Cards List */}
            <div style={{
                display: 'flex',
                flexDirection: 'column',
                overflowY: 'auto',
                gap: '0.5rem',
                flexGrow: 1,
            }}>
                {filteredEntities.map((entity, idx) => {
                    const isSelected = selectedEntityIndex === idx;
                    return (
                        <div
                            key={idx}
                            onClick={() => handleSelectEntity(idx)}
                            style={isSelected ? {
                                padding: '0.75rem',
                                border: '1px solid var(--dev-card-selected-border, #3b82f6)',
                                borderRadius: '0.25rem',
                                cursor: 'pointer',
                                backgroundColor: 'var(--dev-card-selected-bg, #1e3a8a)'
                            } : {
                                padding: '0.75rem',
                                border: '1px solid var(--dev-card-border, #4b5563)',
                                borderRadius: '0.25rem',
                                cursor: 'pointer',
                                backgroundColor: 'var(--dev-card-bg, #374151)'
                            }}
                        >
                            <div style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'flex-start'
                            }}>
                                <div>
                                    <h3 style={{
                                        fontWeight: 'bold',
                                        fontSize: '1rem',
                                        color: 'var(--dev-card-title, #93c5fd)',
                                        margin: 0
                                    }}>
                                        {entity.shipClass || "Unnamed Class"}
                                    </h3>
                                    <p style={{
                                        fontSize: '0.75rem',
                                        color: 'var(--dev-text-muted, #9ca3af)',
                                        textTransform: 'capitalize',
                                        margin: '0.25rem 0 0 0',
                                        textAlign: 'left'
                                    }}>
                                         {entity.nationality} {entity.shipType || "Unknown"}
                                    </p>
                                </div>
                                {Boolean(entity.playableStats) && (
                                    <span style={{
                                        fontSize: '0.625rem',
                                        backgroundColor: 'var(--boss-tag-bg, #7f1d1d)',
                                        color: 'var(--boss-tag-text, #fca5a5)',
                                        padding: '0.25rem 0.5rem',
                                        borderRadius: '0.25rem',
                                        fontWeight: 'bold'
                                    }}>
                                        BOSS
                                    </span>
                                )}
                            </div>
                            <div style={{
                                fontSize: '0.75rem',
                                color: 'var(--dev-text-muted, #9ca3af)',
                                marginTop: '0.5rem',
                                textAlign: 'left'
                            }}>
                                {entity.variants.length} Variant(s)
                            </div>
                        </div>
                    );
                })}
                {filteredEntities.length === 0 && (
                    <div style={{
                        textAlign: 'center',
                        color: 'var(--dev-text-muted, #6b7280)',
                        marginTop: '1rem',
                        fontSize: '0.875rem'
                    }}>
                        No enemies found.
                    </div>
                )}
            </div>
        </div>
    );
}