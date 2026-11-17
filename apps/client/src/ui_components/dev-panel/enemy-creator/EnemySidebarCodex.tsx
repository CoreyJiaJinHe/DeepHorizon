import type { SchemaConfig, UnifiedJsonEnemyClass } from "@deephorizon/shared/index";
import { useMemo } from "react";
import moduleStyles from './EnemyCreatorPanel.module.css'

const styles = {
    EnemyCreatorPanelLabel: moduleStyles.EnemyCreatorPanelLabel,
    EnemyCreatorPanelHeading2: moduleStyles.EnemyCreatorPanelHeading2,
    EnemyCreatorPanelHeading3: moduleStyles.EnemyCreatorPanelHeading3,
    EnemyCreatorPanelInput: moduleStyles.EnemyCreatorPanelInput,
    EnemySidebarCodexRoot: {
        width: '30%',
        display: 'flex',
        flexDirection: 'column' as const,
        backgroundColor: 'var(--dev-panel-bg, #1f2937)',
        borderRadius: '0.5rem',
        padding: '1rem',
        border: '1px solid var(--dev-border, #374151)',
        boxSizing: 'border-box' as const,
    },
    EnemySideBarCodexContainer: {
        display: 'flex',
        flexDirection: 'column' as const,
        gap: '0.5rem',
        marginBottom: '1rem'
    },
    EnemySidebarCodexFilterSelect: {
        flexGrow: 1,
        padding: '0.5rem',
        backgroundColor: 'var(--input-bg, #111827)',
        border: '1px solid var(--input-border, #4b5563)',
        borderRadius: '0.25rem',
        fontSize: '0.875rem',
        color: 'var(--input-text, #fff)',
        boxSizing: 'border-box' as const
    },
    EnemySidebarCodexNewButton: {
        backgroundColor: 'var(--btn-primary-bg, #2563eb)',
        color: 'var(--btn-primary-text, #fff)',
        padding: '0.5rem 0.75rem',
        borderRadius: '0.25rem',
        fontSize: '0.875rem',
        fontWeight: 600,
        border: 'none',
        cursor: 'pointer'
    },
    EnemySidebarCodexListContainer: {
        display: 'flex',
        flexDirection: 'column' as const,
        overflowY: 'auto' as const,
        gap: '0.5rem',
        flexGrow: 1,
    },
    EnemySidebarCodexCardDefault: {
        padding: '0.75rem',
        border: '1px solid var(--dev-card-border, #4b5563)',
        borderRadius: '0.25rem',
        cursor: 'pointer',
        backgroundColor: 'var(--dev-card-bg, #374151)'
    },
    EnemySidebarCodexCardSelected: {
        padding: '0.75rem',
        border: '1px solid var(--dev-card-selected-border, #3b82f6)',
        borderRadius: '0.25rem',
        cursor: 'pointer',
        backgroundColor: 'var(--dev-card-selected-bg, #1e3a8a)'
    },
    EnemySidebarCodexCardHeaderRow: {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-start' as const
    },
    EnemySidebarCodexCardTitle: {
        fontWeight: 'bold' as const,
        fontSize: '1rem',
        color: 'var(--dev-card-title, #93c5fd)',
        margin: 0
    },
    EnemySidebarCodexCardSubtitle: {
        fontSize: '0.75rem',
        color: 'var(--dev-text-muted, #9ca3af)',
        textTransform: 'capitalize' as const,
        margin: '0.25rem 0 0 0',
        textAlign: 'left' as const
    },
    EnemySidebarCodexBossTag: {
        fontSize: '0.625rem',
        backgroundColor: 'var(--boss-tag-bg, #7f1d1d)',
        color: 'var(--boss-tag-text, #fca5a5)',
        padding: '0.25rem 0.5rem',
        borderRadius: '0.25rem',
        fontWeight: 'bold' as const
    },
    EnemySidebarCodexCardVariantCount: {
        fontSize: '0.75rem',
        color: 'var(--dev-text-muted, #9ca3af)',
        marginTop: '0.5rem',
        textAlign: 'left' as const
    },
    EnemySidebarCodexEmptyState: {
        textAlign: 'center' as const,
        color: 'var(--dev-text-muted, #6b7280)',
        marginTop: '1rem',
        fontSize: '0.875rem'
    }
};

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
        <div style={styles.EnemySidebarCodexRoot}>
            <h2 className={styles.EnemyCreatorPanelHeading2}>
                Enemy Database
            </h2>

            {/* Search & Filters */}
            <div style={styles.EnemySideBarCodexContainer}>
                <input
                    type="text"
                    placeholder="Search class name..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className={styles.EnemyCreatorPanelInput}
                    style={{ fontSize: '0.875rem' }}
                />
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <select
                        value={filterType}
                        onChange={(e) => setFilterType(e.target.value)}
                        style={styles.EnemySidebarCodexFilterSelect}
                    >
                        <option value="all">All Types</option>
                        {schema.shipTypes.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                    <button
                        onClick={handleCreateNew}
                        style={styles.EnemySidebarCodexNewButton}
                    >
                        + New
                    </button>
                </div>
            </div>

            {/* Cards List */}
            <div style={styles.EnemySidebarCodexListContainer}>
                {filteredEntities.map((entity, idx) => {
                    const isSelected = selectedEntityIndex === idx;
                    // Determine if it's a draft (e.g., lacks an ID or has our draft flag)
                    const isDraft = (entity as any)._isDraft || !entity.shipClass || entity.shipClass === "New Unnamed Class";

                    return (
                        <div
                            key={idx}
                            onClick={() => handleSelectEntity(idx)}
                            style={{
                                ...(isSelected ? styles.EnemySidebarCodexCardSelected : styles.EnemySidebarCodexCardDefault),
                                borderLeft: isDraft ? '4px solid #f59e0b' : undefined // Visual indicator border for drafts
                            }}
                        >
                            <div style={styles.EnemySidebarCodexCardHeaderRow}>
                                <div>
                                    <h3 style={styles.EnemySidebarCodexCardTitle}>
                                        {entity.shipClass || "Unnamed Class"}
                                    </h3>
                                    <p style={styles.EnemySidebarCodexCardSubtitle}>
                                        {entity.nationality} {entity.shipType || "Unknown"}
                                    </p>
                                </div>
                                <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                                    {isDraft && (
                                        <span style={{ background: 'rgba(245, 158, 11, 0.2)', color: '#f59e0b', fontSize: '9px', fontWeight: 'bold', padding: '2px 5px', borderRadius: '4px', border: '1px solid #f59e0b' }}>
                                            DRAFT
                                        </span>
                                    )}
                                    {Boolean(entity.playableStats) && (
                                        <span style={styles.EnemySidebarCodexBossTag}>
                                            BOSS
                                        </span>
                                    )}
                                </div>
                            </div>
                            <div style={styles.EnemySidebarCodexCardVariantCount}>
                                {entity.variants?.length || 0} Variant(s)
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}