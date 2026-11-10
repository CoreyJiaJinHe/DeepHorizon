import React, { useState, useEffect, useMemo } from 'react';
import { EquipmentItemManager } from './EquipmentItemManager';
import { EvolutionLinksManager } from './EvolutionLinksManager'
import {
    type Nationality,
    type EquipmentData,
    type EquipmentFamilyData,
    type EvolutionLink,
} from "@deephorizon/shared"
import styles from './EquipmentCreatorPanel.module.css';
import {
    type SchemaConfig
} from '../types';

interface EquipmentCreatorPanelProps {
    apiUrl: string;
}

export function EquipmentCreatorPanel({ apiUrl }: EquipmentCreatorPanelProps) {

    const [statusMsg, setStatusMsg] = useState('');
    const [equipmentFamilyList, setEquipmentFamilyList] = useState<EquipmentFamilyData[]>([]);
    const [localDrafts, setLocalDrafts] = useState<EquipmentFamilyData[]>([]);

    const [schema, setSchema] = useState<SchemaConfig>({
        shipTypes: [],
        nationalities: [],
        speeds: [],
        ranges: [],
        equipBehaviorKeyTypes: [],
        equipmentTypes: [],
        equipmentTemplates: [],
        resourceTypes: []
    });

    const [equipmentData, setEquipmentData] = useState<EquipmentFamilyData>({
        groupCode: '',
        type: 'none',
        behaviorKey: 'none',
        range: undefined,
        speed: undefined,
        serviceYear: 1900,
        nationality: 'Unknown' as Nationality,
        items: [],
        evolutionLinks: []
    });
    
    const handleCreateNewDraft = () => {
        const newDraft: EquipmentFamilyData = {
            groupCode: 'new_equipment_family',
            type: equipmentData.type || schema.equipmentTypes[0] || 'none',
            behaviorKey: 'none',
            range: undefined,
            speed: undefined,
            serviceYear: 1900,
            nationality: (schema.nationalities[0] || 'Unknown') as Nationality,
            items: [],
            evolutionLinks: [],
            isUnsaved: true
        };

        setLocalDrafts(prev => [newDraft, ...prev]);
        setEquipmentData(newDraft);
        setStatusMsg('Initialized new in-memory workspace draft.');
    };

    useEffect(() => {
        const fetchSchemaData = async () => {
            try {
                const res = await fetch(`${apiUrl}/dev/api/dev-metadata`);
                if (res.ok) {
                    const data = await res.json();
                    setSchema(data);
                    console.log(schema)
                    setEquipmentData((prev: any) => ({
                        ...prev,
                        type: data.equipmentTypes[0] || '',
                        nationality: data.nationalities[0] || '',
                        range: data.ranges[0] || ''
                    }));
                    // console.log("Behavior Keys")
                    // console.log(schema.equipBehaviorKeyTypes)
                }
            } catch (err) {
                console.error("Critical failure compiling base developer schema registry hooks", err);
            }
        };
        fetchSchemaData();
    }, [apiUrl]);


    useEffect(() => {
        if (!equipmentData.type) return;

        const fetchEquipment = async () => {
            try {
                const res = await fetch(`${apiUrl}/dev/api/get-equipment?type=${encodeURIComponent(equipmentData.type)}`);
                if (res.ok) {
                    const data = await res.json();
                    // Assuming your grabShipJsonSeed response envelope houses the payload array inside data or success property structures
                    console.log(data)
                    if (data.success && Array.isArray(data.equipment)) {
                        setEquipmentFamilyList(data.equipment);
                    } else if (Array.isArray(data)) {
                        setEquipmentFamilyList(data);
                    } else {
                        setEquipmentFamilyList([]);
                    }
                } else {
                    setEquipmentFamilyList([]);
                }
            } catch (err) {
                console.error("Failed downloading live equipment configuration registry items", err);
                setEquipmentFamilyList([]);
            }
            console.log(equipmentFamilyList);
        };
        fetchEquipment();
    }, [apiUrl, equipmentData.type]);

    const handleLoadEquipmentToWorkspace = (family: EquipmentFamilyData) => {
        // Rehydrate state + restore transient UI block flags for nested equipment items
        const hydratedItems: EquipmentData[] = (family.items || []).map((item) => ({
            ...item,
            baseStats: item.baseStats || {},
            recipeCosts: item.recipeCosts || {},
            upgradeTiers: item.upgradeTiers || [],
            fodderCosts: item.fodderCosts || [],
        }));

        setEquipmentData({
            ...family,
            items: hydratedItems,
            evolutionLinks: family.evolutionLinks || [],
            behaviorKey: family.behaviorKey || 'none',
            range: family.range ?? undefined,
            speed: family.speed ?? undefined,
        });

        setStatusMsg(`Loaded ${family.groupCode} equipment family into workspace.`);
    };

    // Handlers for Items
    const handleSetItems = (updater: (prevItems: EquipmentData[]) => EquipmentData[]) => {
        setEquipmentData((prev) => ({
            ...prev,
            items: updater(prev.items || [])
        }));
    };

    const handleRemoveEquipment = (vIdx: number) => {
        setEquipmentData((prev) => ({
            ...prev,
            items: prev.items.filter((_, idx: number) => idx !== vIdx)
        }));
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value, type } = e.target;
        let parsedValue: string | number = type === 'number' ? Number(value) : value;

        // Sanitize the "code" field to use underscores and lowercase letters
        if (name === 'groupCode' && typeof parsedValue === 'string') {
            parsedValue = parsedValue
                .replace(/\s+/g, '_')
                .toLowerCase();
        }

        setEquipmentData((prev) => ({
            ...prev,
            [name]: parsedValue
        }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setStatusMsg('Compiling layout to target unified schema...');

        // Map evolution codes seamlessly into: `${groupCode}_${itemSubCode}`
        // Clean links: Avoid double prefixing if code already starts with groupCode
        const rawEvolutionLinks = equipmentData.evolutionLinks ?? [];
        const groupCode = equipmentData.groupCode.toLowerCase();
        // console.log("RawEvolutionLinks",rawEvolutionLinks)
        const finalizedEvolutionLinks: EvolutionLink[] = rawEvolutionLinks
            .map((link) => {
                const formatCode = (code: string) => {
                    if (!code) return '';
                    return code.startsWith(groupCode) ? code : `${groupCode}_${code}`;
                };
                return {
                    from: formatCode(link.from),
                    to: formatCode(link.to),
                    ...(link.fodderCosts && Object.keys(link.fodderCosts).length > 0 && { fodderCosts: link.fodderCosts }),
                    ...(link.resourceCosts && Object.keys(link.resourceCosts).length > 0 && { resourceCosts: link.resourceCosts })
                };
            })
            .filter((l) => l.from !== '' && l.to !== '');

        // console.log("finalizedLinks", finalizedEvolutionLinks)

        // Map component form fields to accurate API fields
        // 2. Map directly into the strict Version 2 contract
        const finalPayload: EquipmentFamilyData = {
            groupCode: equipmentData.groupCode.toLowerCase(),
            type: equipmentData.type,
            serviceYear: equipmentData.serviceYear,
            nationality: equipmentData.nationality,
            items: equipmentData.items,

            // Inline conditional assignment: completely omitted from JSON serialization if empty/false
            ...(equipmentData.behaviorKey && equipmentData.behaviorKey !== 'none' && { behaviorKey: equipmentData.behaviorKey }),
            ...(equipmentData.range && equipmentData.range.trim() !== '' && { range: equipmentData.range }),
            ...(equipmentData.speed && equipmentData.speed.trim() !== '' && { speed: equipmentData.speed }),
            ...(finalizedEvolutionLinks.length > 0 && { evolutionLinks: finalizedEvolutionLinks })
        };

        console.log("Submitting V2 Payload:", finalPayload);

        try {
            const response = await fetch(`${apiUrl}/dev/api/write-equipment`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(finalPayload)
            });
            if (response.ok) {
                setStatusMsg('✅ Configuration written successfully.');
                
                // Preserve/maintain the isUnsaved flag immutably in state since final external confirmation occurs outside
                if (equipmentData.isUnsaved) {
                    setEquipmentData((prev: any) => ({
                        ...prev,
                        isUnsaved: true
                    }));
                    setEquipmentFamilyList((prevList: any[]) =>
                        prevList.map((fam: any) =>
                            fam.groupCode === finalPayload.groupCode
                                ? { ...fam, isUnsaved: true }
                                : fam
                        )
                    );
                }

            } else {
                setStatusMsg('❌ Host pipeline rejected configuration data.');
            }
        } catch {
            setStatusMsg('❌ Local connection failure.');
        }
    };


    // For debouncing the search input
    const [searchVal, setSearchVal] = useState('');
    const [equipmentSearchTerm, setEquipmentSearchTerm] = useState('');

    // For bypassing the type filter restriction
    const [showAllTypes, setShowAllTypes] = useState(false);

    // Debounce effect: Updates the filtered term 300ms after the user stops typing
    useEffect(() => {
        const handler = setTimeout(() => {
            setEquipmentSearchTerm(searchVal);
        }, 300); // 300ms window

        return () => clearTimeout(handler);
    }, [searchVal]);

    // Simple fuzzy matching helper: checks if all characters of 'query' 
    // appear sequentially within 'targetStr'
    // const fuzzyMatch = (query: string, targetStr: string | undefined | null): boolean => {
    //     if (!targetStr) return false;
    //     const target = targetStr.toLowerCase();
    //     const search = query.toLowerCase();

    //     let searchIdx = 0;
    //     for (let targetIdx = 0; targetIdx < target.length; targetIdx++) {
    //         if (target[targetIdx] === search[searchIdx]) {
    //             searchIdx++;
    //         }
    //         // Move this check to the moment it matches so we don't drop out of the loop early
    //         if (searchIdx === search.length) {
    //             return true;
    //         }
    //     }
    //     return false;
    // };

    const filteredEquipmentFamilies = useMemo(() => {
        return equipmentFamilyList.filter((family) => {
            // 1. Handle Type Filter (Enforced ONLY if showAllTypes is false AND equipmentData.type is not empty)
            if (!showAllTypes && equipmentData.type && equipmentData.type.trim() !== '') {
                if (family.type !== equipmentData.type) {
                    return false;
                }
            }

            // 2. Handle Search Filter (Driven by the delayed debounced term)
            const query = equipmentSearchTerm.trim().toLowerCase();
            if (!query) return true;

            const matchesGroupCode = family.groupCode?.toLowerCase().includes(query);
            const matchesNestedItems = Array.isArray(family.items) && family.items.some((item: { name: string; code: string; }) => {
                const matchesName = item.name?.toLowerCase().includes(query);
                const matchesCode = item.code?.toLowerCase().includes(query);
                return matchesName || matchesCode;
            });

            return matchesGroupCode || matchesNestedItems;
        });
    }, [equipmentFamilyList, equipmentData.type, equipmentSearchTerm, showAllTypes]);

    return (
        <div className={styles.equipmentCreatorRoot}>
            <div className={styles.equipmentCreatorHeader}>
                <h3 className={styles.equipmentCreatorTitle}>⚙️ Equipment Family Creator Panel</h3>

                {/* Header Action Matrix Row */}
                {/* <div className={styles.equipmentCreatorHeaderActions}>
                    <label className={styles.equipmentCreatorFilterLabel}>
                        <span className={styles.equipmentCreatorFilterText}>Filter Context:</span>
                        <select
                            name="type"
                            value={equipmentData.type}
                            onChange={handleInputChange}
                            className={styles.equipmentCreatorFilterSelect}
                        >
                            {schema.equipmentTypes.map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                    </label>
                </div> */}
            </div>
            <div className={styles.equipmentCreatorMainContainer}>
                {/* Left Side Repository Structural Output Block */}
                <div className={styles.equipmentCreatorSidebar}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', }}>
                        <h4 className={styles.equipmentCreatorSidebarHeading} style={{ margin: 0 }}>
                            Existing Equipment Families <select
                                name="type"
                                value={equipmentData.type}
                                onChange={handleInputChange}
                                className={styles.equipmentCreatorFilterSelect}
                            >
                                {schema.equipmentTypes.map(t => (
                                    <option key={t} value={t}>{t}</option>
                                ))}
                            </select>
                        </h4>
                    </div>
                    {/* Search Controls Row */}
                    <div className={styles.equipmentCreatorControlsRow}>
                        <input
                            type="text"
                            className={styles.equipmentCreatorSearchInput}
                            placeholder="Search by item name or code..."
                            value={searchVal} // Blazing fast raw typing state
                            onChange={(e) => setSearchVal(e.target.value)}
                        />
                        <label className={styles.equipmentCreatorCheckboxLabel}>
                            <input
                                type="checkbox"
                                checked={showAllTypes}
                                onChange={(e) => setShowAllTypes(e.target.checked)}
                            />
                            <span>Show All</span>
                        </label>
                    </div>

                    {/* List Body */}
                    <div className={styles.equipmentCreatorFamilyList}>
                        {/* Static Create New Family Card at the top */}
                    <div
                        className={styles.equipmentCreatorFamilyCard}
                        style={{
                            border: '2px dashed var(--dev-border, #4b5563)',
                            backgroundColor: 'var(--dev-panel-bg, #1f2937)',
                            cursor: 'pointer',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: '1rem',
                            textAlign: 'center'
                        }}
                        onClick={handleCreateNewDraft}
                        >
                            <div style={{ fontWeight: 'bold', color: 'var(--dev-text-heading, #63b3ed)', fontSize: '1rem' }}>
                                + Create New Equipment Family
                            </div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--dev-text-muted, #9ca3af)', marginTop: '0.25rem' }}>
                                Click to add an unpersisted working draft card
                            </div>
                        </div>

                        {/* Render Local In-Memory Drafts First */}
                        {localDrafts.map((draft, index) => (
                            <div
                                key={`draft-${draft.groupCode || index}`}
                                className={styles.equipmentCreatorFamilyCard}
                                style={{ borderLeft: '4px solid #f59e0b' }}
                                onClick={() => {
                                    setEquipmentData(draft);
                                    setStatusMsg(`Loaded draft ${draft.groupCode} into workspace.`);
                                }}
                            >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <div className={styles.equipmentCreatorFamilyCardTitle}>
                                        {draft.groupCode || 'Unnamed Draft'}
                                    </div>
                                    
                                </div>
                                    {draft.isUnsaved && (
                                        <span style={{ fontSize: '0.65rem', backgroundColor: '#f59e0b', color: '#111827', padding: '0.125rem 0.375rem', borderRadius: '0.25rem', fontWeight: 'bold' }}>
                                            UNSAVED DRAFT
                                        </span>
                                    )}
                                <div className={styles.equipmentCreatorFamilyCardDetails}>
                                    <span>🌍 Nationality: {draft.nationality || '??'}</span>
                                    <span>Service Year: {draft.serviceYear || '??'}</span>
                                    <span># of Items: {Array.isArray(draft.items) ? draft.items.length : 0}</span>
                                </div>
                            </div>
                        ))}

                        {/* Render Server-Fetched Filtered Families */}
                        {filteredEquipmentFamilies.length === 0 && localDrafts.length === 0 ? (
                            <div className={styles.equipmentCreatorEmptyState}>
                                No profiles mapped under these filter criteria.
                            </div>
                        ) : (
                            filteredEquipmentFamilies.map((equipmentFamily, index) => (
                                <div
                                    key={equipmentFamily.groupCode || index}
                                    className={styles.equipmentCreatorFamilyCard}
                                    onClick={() => handleLoadEquipmentToWorkspace(equipmentFamily)}
                                >
                                    <div className={styles.equipmentCreatorFamilyCardTitle}>
                                        {equipmentFamily.groupCode || 'Unnamed Equipment Family'}
                                    </div>
                                    <div className={styles.equipmentCreatorFamilyCardDetails}>
                                        <span>🌍 Nationality: {equipmentFamily.nationality || '??'}</span>
                                        <span>Service Year: {equipmentFamily.serviceYear || '??'}</span>
                                        <span># of Items: {Array.isArray(equipmentFamily.items) ? equipmentFamily.items.length : 0}</span>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                <form onSubmit={handleSubmit} className={styles.equipmentCreatorForm}>
                    <div className={styles.equipmentCreatorInnerRow}>
                        <div className={styles.equipmentCreatorCoreSettings}>
                            {/* Family Master Globals */}
                            <div className={styles.equipmentCreatorFormLabelGroup}>
                                <label className={styles.equipmentCreatorFormLabelGroup}>
                                    <span>Family/Group Code:</span>
                                    <input
                                        type="text"
                                        name="groupCode"
                                        value={(equipmentData.groupCode || '').replace(/\s+/g, '_').toLowerCase()}
                                        onChange={handleInputChange}
                                        placeholder="wpn_dd_127mm or wpn_ic_dahlgren"
                                        required
                                        className={styles.equipmentCreatorInput}
                                    />
                                </label>
                                <label className={styles.equipmentCreatorFormLabelGroup}>
                                    <span>Equipment Type:</span>
                                    <select
                                        name="type"
                                        value={equipmentData.type}
                                        onChange={handleInputChange}
                                        required
                                        className={styles.equipmentCreatorSelect}
                                    >
                                        {equipmentData.type === 'none' && <option value="">-- Select Type --</option>}
                                        {schema.equipmentTypes.map(t => (
                                            <option key={t} value={t}>
                                                {t}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                                <label className={styles.equipmentCreatorFormLabelGroup}>
                                    <span>Behavior Key:</span>
                                    <select
                                        name="behaviorKey"
                                        value={equipmentData.behaviorKey}
                                        onChange={handleInputChange}
                                        className={styles.equipmentCreatorSelect}
                                    >
                                        {schema.equipBehaviorKeyTypes.map(n => <option key={n} value={n}>{n}</option>)}
                                    </select>
                                </label>
                                <label className={styles.equipmentCreatorFormLabelGroup}>
                                    <span>Range:</span>
                                    <input
                                        type="text"
                                        name="range"
                                        value={equipmentData.range || ''}
                                        onChange={handleInputChange}
                                        // required
                                        className={styles.equipmentCreatorInput}
                                    />
                                </label>
                                <label className={styles.equipmentCreatorFormLabelGroup}>
                                    <span>Service Year:</span>
                                    <input
                                        type="number"
                                        name="serviceYear"
                                        value={equipmentData.serviceYear}
                                        onChange={handleInputChange}
                                        required
                                        className={styles.equipmentCreatorInput}
                                    />
                                </label>
                                <label className={styles.equipmentCreatorFormLabelGroup}>
                                    <span>Nationality:</span>
                                    <select
                                        name="nationality"
                                        value={equipmentData.nationality}
                                        onChange={handleInputChange}
                                        className={styles.equipmentCreatorSelect}
                                    >
                                        {schema.nationalities.map(n => <option key={n} value={n}>{n}</option>)}
                                    </select>
                                </label>

                                <hr className={styles.equipmentCreatorDivider} />

                                {/* Evolution Links Node Manager */}
                                <div className={styles.equipmentCreatorEvolutionLinks}>
                                    <EvolutionLinksManager
                                        schema={schema}
                                        evolutionLinks={equipmentData.evolutionLinks || []}
                                        equipmentFamily={equipmentData}
                                        availableItems={equipmentData.items || []}
                                        onUpdateLinks={(nextLinks) => setEquipmentData((prev) => ({ ...prev, evolutionLinks: nextLinks }))}
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Items Manager Panel Layout */}
                        <div className={styles.equipmentCreatorItemsLayer}>
                            <h4 className={styles.equipmentCreatorItemsHeading}>
                                Equipment Items Layer
                            </h4>
                            <EquipmentItemManager
                                equipmentData={equipmentData.items}
                                equipmentFamily={equipmentData as any}
                                schema={schema}
                                setEquipmentData={handleSetItems}
                                handleRemoveEquipment={handleRemoveEquipment}
                            />
                        </div>
                    </div>
                    <div className={styles.equipmentCreatorFooter}>
                        <span className={styles.equipmentCreatorStatus}>{statusMsg}</span>
                        <button type="submit" className={styles.equipmentCreatorSubmitBtn}>
                            Assemble & Write Unified Class configuration
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}