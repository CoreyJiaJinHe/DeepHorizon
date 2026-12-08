import type { SchemaConfig } from "@deephorizon/shared";
import { useState, type CSSProperties } from "react";

const styles: Record<string, CSSProperties> = {
    EquipmentTemplateBrowserRoot: {
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0,0,0,0.7)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
    },
    EquipmentTemplateBrowserBackdrop: {
        background: 'var(--dev-panel-bg, #1f2937)',
        border: '1px solid var(--dev-border, #4b5563)',
        borderRadius: '8px',
        width: '600px',
        maxWidth: '90vw',
        maxHeight: '85vh',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden'
    },
    EquipmentTemplateBrowserContainer: {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '1rem',
        borderBottom: '1px solid var(--dev-border, #374151)',
        backgroundColor: 'var(--dev-root-bg, #111827)'
    },
    EquipmentTemplateBrowserCloseButton: {
        background: 'transparent',
        border: 'none',
        color: 'var(--dev-text-muted, #9ca3af)',
        cursor: 'pointer',
        fontSize: '1.25rem'
    },
    EquipmentTemplateBrowserSearchInput: {
        width: '100%',
        padding: '0.75rem',
        backgroundColor: 'var(--input-bg, #111827)',
        border: '1px solid var(--input-border, #4b5563)',
        borderRadius: '0.25rem',
        color: 'var(--input-text, #ffffff)',
        boxSizing: 'border-box'
    },
    EquipmentTemplateBrowserSelectButton: {
        backgroundColor: 'var(--btn-primary-bg, #2563eb)',
        color: 'var(--btn-primary-text, #ffffff)',
        border: 'none',
        padding: '0.5rem 1rem',
        borderRadius: '0.25rem',
        cursor: 'pointer',
        fontWeight: 'bold',
        flexShrink: 0
    },
    EquipmentTemplateBrowserItemCard: {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '0.75rem',
        backgroundColor: 'var(--dev-card-bg, #374151)',
        borderRadius: '0.25rem',
        border: '1px solid var(--dev-card-border, #4b5563)'
    },
    EquipmentTemplateBrowserLabel: {
        fontSize: '0.75rem', color: 'var(--dev-text-muted, #9ca3af)'
    }
};
interface EquipmentTemplateBrowserProps {
    isOpen: boolean;
    onClose: () => void;
    onSelect: (code: string) => void;
    schema: SchemaConfig | { code: string; type: string }[];
    forAbyssal?: boolean | null;
    prioritizeKeywords?: string | null; //Keyword tokens are accepted as a single string separated by spaces, commas and pipes (aka the OR operator)
}

export function EquipmentTemplateBrowser({
    isOpen,
    onClose,
    onSelect,
    schema,
    forAbyssal = false,
    prioritizeKeywords = null,
}: EquipmentTemplateBrowserProps) {
    const [searchQuery, setSearchQuery] = useState('');

    const templateList = Array.isArray(schema) ? schema : (schema?.equipmentTemplates || []);

    if (!isOpen) return null;

    const priorityTokens = (prioritizeKeywords || '')
        .split(/[,\s|]+/)
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean);

    return (
        <div style={styles.EquipmentTemplateBrowserRoot} onClick={onClose}>
            <div style={styles.EquipmentTemplateBrowserBackdrop} onClick={(e) => e.stopPropagation()}>
                <div style={styles.EquipmentTemplateBrowserContainer}>
                    <h4 style={{ margin: 0, color: 'var(--dev-text-heading, #f3f4f6)', fontSize: '1.125rem' }}>
                        🔍 Equipment Lookup Matrix
                    </h4>
                    <button style={styles.EquipmentTemplateBrowserCloseButton}
                        type="button"
                        onClick={onClose}>
                        ✕
                    </button>
                </div>

                <div style={{ padding: '1rem', borderBottom: '1px solid var(--dev-border, #374151)' }}>
                    <input
                        type="text"
                        placeholder="Filter across names, codes, or types..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        style={styles.EquipmentTemplateBrowserSearchInput}
                    />
                </div>

                <div style={{ flex: 1, overflowY: 'auto', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {templateList
                        .filter((item: any) => {
                            const matchString = `${item?.code || ''} ${item?.name || ''} ${item?.type || ''}`.toLowerCase();
                            return matchString.includes(searchQuery.toLowerCase());
                        })
                        .sort((a: any, b: any) => {
                            if (priorityTokens.length > 0) {
                                const aHaystack = `${a?.code || ''} ${a?.name || ''} ${a?.type || ''}`.toLowerCase();
                                const bHaystack = `${b?.code || ''} ${b?.name || ''} ${b?.type || ''}`.toLowerCase();
                                const aMatches = priorityTokens.some((tok) => aHaystack.includes(tok));
                                const bMatches = priorityTokens.some((tok) => bHaystack.includes(tok));

                                if (aMatches !== bMatches) {
                                    return aMatches ? -1 : 1;
                                }
                            }

                            const aHasAby = a?.code?.includes('_aby_');
                            const bHasAby = b?.code?.includes('_aby_');

                            if (aHasAby === bHasAby) return 0;

                            if (forAbyssal) {
                                // If true, _aby_ items float to the top
                                return aHasAby ? -1 : 1;
                            } else {
                                // If false/falsy, _aby_ items sink to the bottom
                                return aHasAby ? 1 : -1;
                            }
                        })
                        .map((item: any) => (
                            <div
                                key={item.code}
                                style={styles.EquipmentTemplateBrowserItemCard}
                            >
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.25rem' }}>
                                    <label style={{ fontWeight: 'bold', color: 'var(--dev-text, #f3f4f6)' }}>
                                        {item?.name || 'Unnamed Template'}
                                    </label>
                                    <label style={styles.EquipmentTemplateBrowserLabel}>
                                        Code: <span style={{ color: 'var(--dev-card-title, #93c5fd)' }}>{item.code}</span>
                                    </label>
                                    <label style={styles.EquipmentTemplateBrowserLabel}>
                                        Type: {item?.type || 'N/A'}
                                    </label>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => onSelect(item.code)}
                                    style={styles.EquipmentTemplateBrowserSelectButton}
                                >
                                    Select
                                </button>
                            </div>
                        ))
                    }
                </div>
            </div>
        </div>
    );
}