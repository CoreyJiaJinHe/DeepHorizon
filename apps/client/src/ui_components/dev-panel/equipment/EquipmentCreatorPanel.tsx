import React, { useState, useEffect } from 'react';
import { EquipmentItemManager} from './EquipmentItemManager';
import {EvolutionLinksManager} from './EvolutionLinksManager'


import {type EquipmentData, type EquipmentFamilyData} from './types'

interface EquipmentCreatorPanelProps {
    apiUrl: string;
}

export function EquipmentCreatorPanel({ apiUrl }: EquipmentCreatorPanelProps) {

    const [statusMsg, setStatusMsg] = useState('');
    const [equipmentFamilyList, setEquipmentFamilyList] = useState<any[]>([]);

    const [schema, setSchema] = useState<{
        nationalities: string[];
        speeds: string[];
        ranges: string[];
        equipBehaviorKeyTypes: string[];
        equipmentTypes: string[];
        equipmentTemplates: { code: string; type: string, name?:string }[];
        resourceTypes: string[];
    }>({
        nationalities: [], speeds: [], ranges: [], equipBehaviorKeyTypes: [], equipmentTypes: [], equipmentTemplates: [], resourceTypes: []
    });


    const [equipmentData, setEquipmentData] = useState<any>({
        equipmentFamilyCode: '', //I need to translate this to simply groupCode
        equipmentType: '',       //same here to 'type'
        behaviorKey: 'none',         //the rest are fine.
        range: '',
        serviceYear: 1900,
        nationality: '',
        items: [],
        evolutionLinks: [] // keeps localized raw selection identifiers { from: '', to: '' }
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
                        equipmentType: data.equipmentTypes[0] || '',
                        nationality: data.nationalities[0] || '',
                        range: data.ranges[0] || ''
                    }));
                    console.log("Behavior Keys")
                    console.log(schema.equipBehaviorKeyTypes)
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
        setEquipmentData((prev: any) => ({
            ...prev,
            items: updater(prev.items || [])
        }));
    };

    const handleRemoveEquipment = (vIdx: number) => {
        setEquipmentData((prev: any) => ({
            ...prev,
            items: prev.items.filter((_: any, idx: number) => idx !== vIdx)
        }));
    };

    // // Handlers for Evolution Links
    // const handleAddEvolutionLink = () => {
    //     setEquipmentData((prev: any) => ({
    //         ...prev,
    //         evolutionLinks: [...prev.evolutionLinks, { from: '', to: '' }]
    //     }));
    // };

    // const handleUpdateEvolutionLink = (index: number, key: 'from' | 'to', value: string) => {
    //     setEquipmentData((prev: any) => {
    //         const updatedLinks = [...prev.evolutionLinks];
    //         updatedLinks[index] = { ...updatedLinks[index], [key]: value };
    //         return { ...prev, evolutionLinks: updatedLinks };
    //     });
    // };

    // const handleRemoveEvolutionLink = (index: number) => {
    //     setEquipmentData((prev: any) => ({
    //         ...prev,
    //         evolutionLinks: prev.evolutionLinks.filter((_: any, idx: number) => idx !== index)
    //     }));
    // };
    
    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value, type } = e.target;
        const parsedValue = type === 'number' ? Number(value) : value;

        setEquipmentData((prev: any) => ({
            ...prev,
            [name]: parsedValue
        }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setStatusMsg('Compiling layout to target unified schema...');

        const groupCodePrefix = equipmentData.equipmentFamilyCode;
        // Map evolution codes seamlessly into: `${groupCode}_${itemSubCode}`
        const finalizedEvolutionLinks = equipmentData.evolutionLinks.map((link: any) => ({
            from: link.from ? `${groupCodePrefix}_${link.from}` : '',
            to: link.to ? `${groupCodePrefix}_${link.to}` : ''
        })).filter((l: any) => l.from && l.to);

        // Map component form fields to accurate API fields
        const finalPayload: EquipmentFamilyData = {
            groupCode: equipmentData.equipmentFamilyCode,
            type: equipmentData.equipmentType,
            behaviorKey: equipmentData.behaviorKey,
            range: equipmentData.range,
            serviceYear: equipmentData.serviceYear,
            nationality: equipmentData.nationality,
            items: equipmentData.items,
            evolutionLinks: finalizedEvolutionLinks
        };
        
        console.log(finalPayload)
        // // Filter out transient local UI properties if necessary
        // const cleanPayload = JSON.parse(
        //     JSON.stringify(finalPayload, (key, value) => {
        //         if (['hasStats', 'hasEquipment'].includes(key)) return undefined;
        //         return value;
        //     })
        // );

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
        <div className="dev-frame-equipment-family-panel" style={{ padding: '25px', background: '#0f0f13', color: '#e2e8f0', fontFamily: 'monospace' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #2d3748', paddingBottom: '10px' }}>
                <h3 style={{ color: '#ecc94b', margin: 0 }}>⚙️ Equipment Family Creator Panel</h3>

                {/* Header Action Matrix Row with new dropdown layout integration */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ color: '#4fd1c5', fontWeight: 'bold' }}>Filter Context:</span>
                        <select
                            name="equipmentType"
                            value={equipmentData.equipmentType}
                            onChange={handleInputChange}
                            style={{ ...selectStyle, width: '160px', border: '1px solid #ecc94b' }}
                        >
                            {schema.equipmentTypes.map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                    </label>


                </div>
            </div>
            <div className="main-container" style={{ display: "flex", justifyContent: "space-between", marginTop: '20px' }}>
                {/* Left Side Repository Structural Output Block */}
                <div className="left-side-panel" style={{ width: '280px', minWidth: '280px', marginRight: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <h4 style={{ borderBottom: '1px solid #2d3748', paddingBottom: '5px', margin: '0 0 5px 0', color: '#a0aec0' }}>
                        Existing Equipment Families ({equipmentData.equipmentType || 'None'})
                    </h4>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '75vh', overflowY: 'auto' }}>
                        {equipmentFamilyList.length === 0 ? (
                            <div style={{ padding: '15px', background: '#1a202c', color: '#718096', border: '1px dashed #4a5568', borderRadius: '4px', textAlign: 'center' }}>
                                No profiles mapped under this equipment type scope.
                            </div>
                        ) : (
                            equipmentFamilyList.map((equipmentFamily: any, index: number) => (
                                <div key={equipmentFamily.groupCode || index}
                                    style={{ background: '#1a202c', padding: '12px', borderRadius: '4px', border: '1px solid #2d3748', boxShadow: '0 2px 4px rgba(0,0,0,0.2)' }}
                                    onClick={() => doNothingCurrently()}
                                >
                                    <div style={{ fontWeight: 'bold', color: '#ecc94b', marginBottom: '4px' }}>{equipmentFamily.groupCode || 'Unnamed Equipment Family'}</div>
                                    <div style={{ fontSize: '12px', color: '#cbd5e0', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
                                        <span>🌍 Nationality: {equipmentFamily.nationality || '??'}</span>
                                        <span>Service Year: {equipmentFamily.serviceYear || '??'}</span>
                                        <span># of Variants: {Array.isArray(equipmentFamily.items) ? equipmentFamily.items.length : 0}</span>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px', width: '100%' }}>
                    <div className="main-container-inner-row" style={{ display: "flex", justifyContent: "space-between", gap: '10px', width: '100%', borderRadius: '6px', border: '1px solid #2d3748', }}>
                        <div className="equipment-core-settings-panel" style={{ order: 1, padding: '20px 20px 20px 20px' }}>
                            {/* Family Master Globals */}
                            <div className="equipment-core-settings-panel" style={{ order: 1, padding: '20px', minWidth: '260px' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                                <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                    <span>Family/Group Code:</span>
                                    <input type="text" name="equipmentFamilyCode" 
                                    value={equipmentData.equipmentFamilyCode} onChange={handleInputChange} 
                                    placeholder = "wpn_dd_127mm or wpn_ic_dahlgren"
                                    required style={inputStyle} />
                                </label>
                                <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                    <span>Equipment Type:</span>
                                    <input type="text" name="equipmentType" value={equipmentData.equipmentType} onChange={handleInputChange} required style={inputStyle} />
                                </label>
                                <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                    <span>Behavior Key:</span>
                                    <select name="behaviorKey" value={equipmentData.behaviorKey} onChange={handleInputChange} style={selectStyle}>
                                        {schema.equipBehaviorKeyTypes.map(n => <option key={n} value={n}>{n}</option>)}
                                    </select>
                                </label>
                                <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                    <span>Range:</span>
                                    <input type="text" name="range" value={equipmentData.range} onChange={handleInputChange} required style={inputStyle} />
                                </label>
                                <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                    <span>Service Year:</span>
                                    <input type="number" name="serviceYear" value={equipmentData.serviceYear} onChange={handleInputChange} required style={inputStyle} />
                                </label>
                                <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                    <span>Nationality:</span>
                                    <select name="nationality" value={equipmentData.nationality} onChange={handleInputChange} style={selectStyle}>
                                        {schema.nationalities.map(n => <option key={n} value={n}>{n}</option>)}
                                    </select>
                                </label>

                                <hr style={{ border: 'none', borderTop: '1px solid #2d3748', margin: '10px 0' }} />
                                
                                {/* Evolution Links Node Manager */}
                                {/* <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <span style={{ color: '#4fd1c5', fontWeight: 'bold' }}>Evolution Links</span>
                                    <button type="button" onClick={handleAddEvolutionLink} style={{ background: '#2c7a7b', color: '#fff', border: 'none', padding: '2px 8px', borderRadius: '3px', cursor: 'pointer', fontSize: '12px' }}>+ Link</button>
                                </div> */}
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight:'800px', overflowY: 'auto' }}>
                                    {/* EvolutionLinks Dropdown Interface Placement */}
                                    <EvolutionLinksManager 
                                        evolutionLinks={equipmentData.evolutionLinks || []}
                                        availableItems={equipmentData.items || []}
                                        onUpdateLinks={(nextLinks) => setEquipmentData((prev: any) => ({ ...prev, evolutionLinks: nextLinks }))}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                    {/* Items Manager Panel Layout */}
                        <div style={{ order: 2, width: '100%', padding: '20px' }}>
                            <h4 style={{ margin: '0 0 15px 0', color: '#4fd1c5', borderBottom: '2px solid #2d3748', paddingBottom: '10px' }}>
                                Equipment Items Layer
                            </h4>
                            <EquipmentItemManager
                                equipmentData={equipmentData.items}
                                equipmentFamily={equipmentData}
                                schema={schema}
                                setEquipmentData={handleSetItems} 
                                handleRemoveEquipment={handleRemoveEquipment} 
                            />
                        </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', borderTop: '2px solid #2d3748', paddingTop: '15px', gap: '20px' }}>
                        <span style={{ color: '#ecc94b', fontWeight: 'bold' }}>{statusMsg}</span>
                        <button type="submit" style={{ padding: '12px 35px', background: '#319795', color: '#fff', fontWeight: 'bold', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '15px' }}>
                            Assemble & Write Unified Class configuration
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}