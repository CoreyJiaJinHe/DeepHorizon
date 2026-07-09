import React, { useState, useEffect } from 'react';
import { EquipmentItemManager } from './EquipmentItemManager';
import { EvolutionLinksManager } from './EvolutionLinksManager'
import { type Nationality } from "@deephorizon/shared"
import styles from './EquipmentCreatorPanel.module.css';
import { type EquipmentData, type EquipmentFamilyData, type EvolutionLink, type SchemaConfig } from './types'

interface EquipmentCreatorPanelProps {
    apiUrl: string;
}

export function EquipmentCreatorPanel({ apiUrl }: EquipmentCreatorPanelProps) {

    const [statusMsg, setStatusMsg] = useState('');
    const [equipmentFamilyList, setEquipmentFamilyList] = useState<any[]>([]);

    const [schema, setSchema] = useState<SchemaConfig>({
        nationalities: [],
        speeds: [],
        ranges: [],
        equipBehaviorKeyTypes: [],
        equipmentTypes: [],
        equipmentTemplates: [],
        resourceTypes: []
    });

    const [equipmentData, setEquipmentData] = useState({
        groupCode: '',
        type: '',
        behaviorKey: 'none',
        range: '',
        speed: '',
        serviceYear: 1900,
        nationality: 'Unknown' as Nationality,
        items: [] as EquipmentData[],
        evolutionLinks: [] as EvolutionLink[]
    });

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
    const doNothingCurrently = async () => { }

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

        const groupCodePrefix = equipmentData.groupCode;
        // Map evolution codes seamlessly into: `${groupCode}_${itemSubCode}`
        const finalizedEvolutionLinks: EvolutionLink[] = equipmentData.evolutionLinks
            .map((link) => ({
                from: link.from ? `${groupCodePrefix}_${link.from}` : '',
                to: link.to ? `${groupCodePrefix}_${link.to}` : ''
            }))
            .filter((l) => l.from !== '' && l.to !== '');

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
            const response = await fetch(`${apiUrl}/dev/api/equipment`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(finalPayload)
            });
            if (response.ok) {
                setStatusMsg('✅ Configuration written successfully.');
            } else {
                setStatusMsg('❌ Host pipeline rejected configuration data.');
            }
        } catch {
            setStatusMsg('❌ Local connection failure.');
        }
    };


    const inputStyle = { width: '100%', padding: '6px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568', boxSizing: 'border-box' } as const;
    const selectStyle = { ...inputStyle, height: '31px' } as const;
    return (
        <div className={styles.equipmentCreatorRoot}>
            <div className={styles.equipmentCreatorHeader}>
                <h3 className={styles.equipmentCreatorTitle}>⚙️ Equipment Family Creator Panel</h3>

                {/* Header Action Matrix Row */}
                <div className={styles.equipmentCreatorHeaderActions}>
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
                </div>
            </div>
            <div className={styles.equipmentCreatorMainContainer}>
                {/* Left Side Repository Structural Output Block */}
                <div className={styles.equipmentCreatorSidebar}>
                    <h4 className={styles.equipmentCreatorSidebarHeading}>
                        Existing Equipment Families ({equipmentData.type || 'None'})
                    </h4>
                    <div className={styles.equipmentCreatorFamilyList}>
                        {equipmentFamilyList.length === 0 ? (
                            <div className={styles.equipmentCreatorEmptyState}>
                                No profiles mapped under this equipment type scope.
                            </div>
                        ) : (
                            equipmentFamilyList.map((equipmentFamily, index) => (
                                <div
                                    key={equipmentFamily.groupCode || index}
                                    className={styles.equipmentCreatorFamilyCard}
                                    onClick={() => doNothingCurrently()}
                                >
                                    <div className={styles.equipmentCreatorFamilyCardTitle}>
                                        {equipmentFamily.groupCode || 'Unnamed Equipment Family'}
                                    </div>
                                    <div className={styles.equipmentCreatorFamilyCardDetails}>
                                        <span>🌍 Nationality: {equipmentFamily.nationality || '??'}</span>
                                        <span>Service Year: {equipmentFamily.serviceYear || '??'}</span>
                                        <span># of Variants: {Array.isArray(equipmentFamily.items) ? equipmentFamily.items.length : 0}</span>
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
                                        {equipmentData.type === '' && <option value="">-- Select Type --</option>}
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
                                        value={equipmentData.range}
                                        onChange={handleInputChange}
                                        required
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
                                        evolutionLinks={equipmentData.evolutionLinks || []}
                                        availableItems={equipmentData.items || []}
                                        onUpdateLinks={(nextLinks) => setEquipmentData((prev: any) => ({ ...prev, evolutionLinks: nextLinks }))}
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