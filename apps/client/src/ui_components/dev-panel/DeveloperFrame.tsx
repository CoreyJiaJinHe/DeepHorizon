
import React, { useState, useEffect } from 'react';
import { BaseStatsMatrix } from './ship-class/BaseStatsMatrix';
import { HardpointLayoutManager } from './ship-class/HardpointLayoutManager';
import { OperationalCapabilitiesForm } from './ship-class/OperationalCapabilitiesForm';
import { AllowedEquipmentManager } from './ship-class/AllowedEquipmentManager';
import { ProgressionTierManager } from './ship-class/ProgressionTierManager';
import { VariantManager } from './ship-class/VariantManager';
import { CustomEvolutionManager } from './ship-class/CustomEvolutionManager';

import { type Variant, type JsonSlotAssignment, type ClassTierDefinition, type EquipmentTemplate } from "./types"

interface DeveloperFrameProps {
  apiUrl: string;
  onClose: () => void;
}

export function DeveloperFrame({ apiUrl, onClose }: DeveloperFrameProps) {
  const [statusMsg, setStatusMsg] = useState('');
  const [shipsList, setShipsList] = useState<any[]>([]);


  const [schema, setSchema] = useState<{
    shipTypes: string[];
    nationalities: string[];
    speeds: string[];
    ranges: string[];
    equipmentTypes: string[];
    equipmentTemplates: { code: string; type: string }[];
    resourceTypes: string[];
  }>({
    shipTypes: [], nationalities: [], speeds: [], ranges: [], equipmentTypes: [], equipmentTemplates: [], resourceTypes: []
  });

  const [shipData, setShipData] = useState<any>({
    shipClass: '', shipType: '', nationality: '', launchYear: 1927, rarity: 2, slotCount: 3,
    speed: '', range: '', totalFuel: 15, totalAmmo: 15, weight: 8, airplaneCount: 0,
    hp: 15, firepower: 12, torpedo: 24, aa: 10, armor: 9, evasion: 18, asw: 20, los: 7, luck: 10,
    capFirepower: 69, capTorpedo: 89, capAA: 59, capArmor: 49, capEvasion: 89, capASW: 79, capLOS: 49, capLuck: 49,
    globalCustomEvolutions: [],
    allowedEquipmentTypes: [],
    defaultEquipmentSlots: [] as JsonSlotAssignment[],
    tiers: [] as ClassTierDefinition[], // Type your nested arrays so they aren't 'never[]'
    variants: [] as Variant[],
  });

  useEffect(() => {
    const fetchSchemaData = async () => {
      try {
        const res = await fetch(`${apiUrl}/dev/api/dev-metadata`);
        if (res.ok) {
          const data = await res.json();
          setSchema(data);
          setShipData((prev: any) => ({
            ...prev,
            shipType: data.shipTypes[0] || '',
            nationality: data.nationalities[0] || '',
            speed: data.speeds[0] || '',
            range: data.ranges[0] || ''
          }));
        }
      } catch (err) {
        console.error("Critical failure compiling base developer schema registry hooks", err);
      }
    };
    fetchSchemaData();
  }, [apiUrl]);
  
  // Effect 2: Query Unified Configuration Cards on Target Type Mutations
  useEffect(() => {
    if (!shipData.shipType) return;

    const fetchShipsByType = async () => {
      try {
        const res = await fetch(`${apiUrl}/dev/api/get-ships?type=${encodeURIComponent(shipData.shipType)}`);
        if (res.ok) {
          const data = await res.json();
          // Assuming your grabShipJsonSeed response envelope houses the payload array inside data or success property structures
          if (data.success && Array.isArray(data.ships)) {
            setShipsList(data.ships);
          } else if (Array.isArray(data)) {
            setShipsList(data);
          } else {
            setShipsList([]);
          }
        } else {
          setShipsList([]);
        }
      } catch (err) {
        console.error("Failed downloading live ship configuration registry items", err);
        setShipsList([]);
      }
      console.log(shipsList)
    };

    fetchShipsByType();
  }, [apiUrl, shipData.shipType]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    const parsedValue = (type === 'number' || name === 'slotCount' || name === 'rarity') ? Number(value) : value;

    setShipData((prev: any) => {
      // 1. Create the baseline updated state object
      const updated = { ...prev, [name]: parsedValue };

      // 2. Proactive Cleanup: If slotCount was reduced, drop out-of-bounds items immediately
      if (name === 'slotCount') {
        const newSlotCount = parsedValue as number;
        updated.defaultEquipmentSlots = prev.defaultEquipmentSlots.filter(
          (slot: { slotIndex: number; }) => slot.slotIndex < newSlotCount
        );
      }

      return updated;
    });
  };

  const handleDefaultEquipmentChange = (index: number, code: string) => {
    setShipData((prev: any) => {
      // 1. Defensively grab the existing array or fallback to empty
      const currentSlots = Array.isArray(prev.defaultEquipmentSlots)
        ? prev.defaultEquipmentSlots
        : [];

      // 2. Filter out any existing item for this slot index
      const filtered = currentSlots.filter((s: { slotIndex: number; }) => s.slotIndex !== index);

      // 3. Create a brand new array reference
      let updatedSlots: JsonSlotAssignment[] = [...filtered];

      // 4. Push the new assignment if it's not an empty string selection
      if (code && code.trim() !== "") {
        updatedSlots.push({ slotIndex: index, equipmentCode: code });
      }

      // 5. Sort chronologically by slot index
      updatedSlots.sort((a, b) => a.slotIndex - b.slotIndex);

      // 6. Return a pristine new state object reference
      return {
        ...prev,
        defaultEquipmentSlots: updatedSlots
      };
    }
    );
  };

  // 3. Consolidated Variant Action Engine (Combines updates, removals, and structural toggles)
  type VariantAction =
    | { type: 'UPDATE'; index: number; field: keyof Variant; value: any }
    | { type: 'REMOVE'; index: number }
    | { type: 'TOGGLE_OVERRIDE'; index: number; overrideType: 'stats' | 'allowedEquipmentTypes' | 'equipment' | 'variantEvolutions' | 'customEvolutions' }
    | { type: 'TOGGLE_TIER'; index: number; tierIndex: number };

  const dispatchVariantAction = (action: VariantAction) => {
    setShipData((prev: any) => {
      if (action.type === 'REMOVE') {
        return { ...prev, variants: prev.variants.filter((_: any, idx: number) => idx !== action.index) };
      }

      const updatedVariants = prev.variants.map((v: Variant, idx: number) => {
        if (idx !== action.index) return v;

        switch (action.type) {
          case 'UPDATE':
            return { ...v, [action.field]: action.value };

          case 'TOGGLE_OVERRIDE':
            if (action.overrideType === 'stats') {
              const active = !v.hasStats;
              return { ...v, hasStats: active, statOverrides: active ? { hp: prev.hp } : undefined };
            }
            if (action.overrideType === 'allowedEquipmentTypes') {
              const active = !v.hasAllowedEquipmentTypes;
              return {
                ...v,
                hasAllowedEquipmentTypes: active,
                allowedEquipmentTypes: active ? [...prev.allowedEquipmentTypes] : undefined
              };
            }
            if (action.overrideType === 'equipment') {
              const active = !v.hasEquipment;
              return { ...v, hasEquipment: active, defaultEquipmentSlots: active ? [] : undefined };
            }
            if (action.overrideType === 'variantEvolutions') {
              const active = !v.hasVariantEvolutions;
              return { ...v, hasVariantEvolutions: active, variantEvolutions: active ? [] : undefined };
            }
            // customEvolutions fallback
            const active = !v.hasCustomEvolutions;
            return {
              ...v,
              hasCustomEvolutions: active,
              ...(active ? { requiredShipLevel: 1, customEvolutions: [{ tierIndex: 2, statOverrides: {}, evolutionCosts: [] }] } : { customEvolutions: undefined })
            };

          case 'TOGGLE_TIER':
            const currentDisabled = v.disabledTiers || [];
            const allTiers = (prev.tiers || []).map((t: any) => t.tierIndex);

            let updatedDisabled: number[];
            if (currentDisabled.includes(action.tierIndex)) {
              // Cascading Uncheck: Keep only tiers strictly greater than current selection
              updatedDisabled = currentDisabled.filter((t: number) => t > action.tierIndex);
            } else {
              // Cascading Check: Disable current selection and all higher tiers
              const tiersToDisable = allTiers.filter((t: number) => t >= action.tierIndex);
              updatedDisabled = Array.from(new Set([...currentDisabled, ...tiersToDisable]));
            }
            return { ...v, disabledTiers: updatedDisabled.sort((a, b) => a - b) };

          default:
            return v;
        }
      });

      return { ...prev, variants: updatedVariants };
    });
  };

  const updateShipClassState = (key: string, value: any) => {
    setShipData((prev: any) => ({
      ...prev,
      [key]: value
    }));
  };


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg('Compiling layout to UnifiedJsonClass target mapping...');
    // 1. Process variants using your original clean logic
    const processedVariants = shipData.variants.map(({
      hasStats,
      hasEquipment,
      hasVariantEvolutions,
      hasCustomEvolutions,
      hasAllowedEquipmentTypes,
      variantEvolutions,  // Intercept here
      customEvolutions,   // Intercept here
      ...v
    }: any) => {
      // Collect paths only if their respective UI block is enabled
      const activeLinearEvos = hasVariantEvolutions ? (variantEvolutions || []) : [];
      const activeCrossEvos = hasCustomEvolutions ? (customEvolutions || []) : [];

      // Combine sequential steps and cross-class forks together
      const unifiedEvolutions = [...activeLinearEvos, ...activeCrossEvos].map(evo => {
        const { suffix, ...sterileEvo } = evo as any; // Destructure and explicitly throw away 'suffix'
        return sterileEvo;
      });

      return {
        ...v,
        statOverrides: hasStats ? v.statOverrides : undefined,
        allowedEquipmentTypes: hasAllowedEquipmentTypes ? v.allowedEquipmentTypes : undefined,
        disabledTiers: v.disabledTiers && v.disabledTiers.length > 0 ? v.disabledTiers : undefined,
        defaultEquipmentSlots: hasEquipment ? v.defaultEquipmentSlots : undefined,

        // Store the unified collection under customEvolutions, completely omitting the extra fields
        customEvolutions: unifiedEvolutions.length > 0 ? unifiedEvolutions : undefined
      };
    });


    // 2. Combine into the baseline payload structure
    const rawPayload = {
      ...shipData,
      variants: processedVariants
    };

    // 3. Dynamic UI Flag Filter: Strip out transient UI flags across the whole object safely
    const cleanPayload = JSON.parse(
      JSON.stringify(rawPayload, (key, value) => {
        // If the key matches any of our UI toggles, omit it from the final JSON output
        if ([
          'hasStats',
          'hasEquipment',
          'hasVariantEvolutions',
          'hasCustomEvolutions',
          'hasAllowedEquipmentTypes',
          'variantEvolutions' // Added to cleanup stringifier as an extra safety measure
        ].includes(key)) {
          return undefined;
        }
        return value;
      })
    );

    console.log(cleanPayload);
    try {
      const response = await fetch(`${apiUrl}/dev/api/ships`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cleanPayload)
      });
      if (response.ok) {
        setStatusMsg('✅ Configuration generated and written successfully.');
      } else {
        setStatusMsg('❌ Host pipeline rejected configuration data.');
      }
    } catch {
      setStatusMsg('❌ Local connection failure.');
    }
  };

  const inputStyle = { width: '180px', padding: '6px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568', boxSizing: 'border-box' } as const;
  const selectStyle = { ...inputStyle, height: '31px' } as const;
  const handleLoadShipToWorkspace = (ship: any) => {
    // Rehydrate state + restore transient UI block flags for nested variants
    const hydratedVariants = (ship.variants || []).map((v: any) => ({
      ...v,
      hasStats: !!v.statOverrides,
      hasAllowedEquipmentTypes: !!v.allowedEquipmentTypes,
      hasEquipment: !!v.defaultEquipmentSlots,
      hasVariantEvolutions: Array.isArray(v.customEvolutions), 
      hasCustomEvolutions: false, 
      variantEvolutions: v.customEvolutions || []
    }));

    setShipData({
      ...ship,
      variants: hydratedVariants,
      // Fallback default arrays if omitted from json seed files
      allowedEquipmentTypes: ship.allowedEquipmentTypes || [],
      defaultEquipmentSlots: ship.defaultEquipmentSlots || [],
      globalCustomEvolutions: ship.globalCustomEvolutions || [],
      tiers: ship.tiers || []
    });

    setStatusMsg(`Loaded ${ship.shipClass} into configuration form workspace.`);
  };
  return (
    <div className="dev-frame-container" style={{ height: '100%', overflowY: 'auto' }}>
      {/* Global Navigation Bar */}
      <nav className="navbar" style={{ height: '60px', position: "sticky" }}>
        <div className="nav-logo">Developer Tools</div>
        <ul className="nav-links" style={{ display: 'flex', alignItems: 'stretch', justifyContent: "space-between", gap: "20px" }}>
          <li>Ship Class</li>
          <li>Expedition</li>
          <li>Equipment</li>
          <li>Enemies</li>
        </ul>
      </nav>
      {/* Ship Class Management Panel Container */}
      <div className="dev-frame-ship-class-panel" style={{ padding: '25px', background: '#0f0f13', color: '#e2e8f0', fontFamily: 'monospace' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #2d3748', paddingBottom: '10px' }}>
          <h3 style={{ color: '#ecc94b', margin: 0 }}>⚙️ Ship Class Creator Panel</h3>
          
          {/* Header Action Matrix Row with new dropdown layout integration */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ color: '#4fd1c5', fontWeight: 'bold' }}>Filter Context:</span>
              <select 
                name="shipType" 
                value={shipData.shipType} 
                onChange={handleInputChange} 
                style={{ ...selectStyle, width: '160px', border: '1px solid #ecc94b' }}
              >
                {schema.shipTypes.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </label>
            
            <button type="button" onClick={onClose} style={{ background: '#e53e3e', border: 'none', color: '#fff', padding: '6px 16px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>
            Exit Panel
          </button>
          </div>
        </div>

        <div className="main-container" style={{ display: "flex", justifyContent: "space-between", marginTop: '20px'  }}>
          {/* Left Side Repository Structural Output Block */}
          <div className="left-side-panel" style={{ width: '280px', minWidth: '280px', marginRight: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h4 style={{ borderBottom: '1px solid #2d3748', paddingBottom: '5px', margin: '0 0 5px 0', color: '#a0aec0' }}>
              Existing Classes ({shipData.shipType || 'None'})
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '75vh', overflowY: 'auto' }}>
              {shipsList.length === 0 ? (
                <div style={{ padding: '15px', background: '#1a202c', color: '#718096', border: '1px dashed #4a5568', borderRadius: '4px', textAlign: 'center' }}>
                  No profiles mapped under this class scope.
                </div>
              ) : (
                shipsList.map((ship: any, index: number) => (
                  <div key={ship.shipClass || index} 
                  style={{ background: '#1a202c', padding: '12px', borderRadius: '4px', border: '1px solid #2d3748', boxShadow: '0 2px 4px rgba(0,0,0,0.2)' }}
                  onClick={() => handleLoadShipToWorkspace(ship)}
                  >
                    <div style={{ fontWeight: 'bold', color: '#ecc94b', marginBottom: '4px' }}>{ship.shipClass || 'Unnamed Class'}</div>
                    <div style={{ fontSize: '12px', color: '#cbd5e0', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
                      <span>🌍 Nationality: {ship.nationality || '??'}</span>
                      <span>Launch Year: {ship.launchYear || '??'}</span>
                      <span># of Variants: {Array.isArray(ship.variants) ? ship.variants.length : 0}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Core Submission Pipeline Form */}
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px', width: '100%' }}>
            <div className="main-container-inner-row" style={{ display: "flex", justifyContent: "space-between", gap: '10px', width: '100%' }}>
              {/* Global Allowed Gear Categories Options Dashboard Component */}
              <div style={{ order: 2 }}>
                <AllowedEquipmentManager
                  equipmentTypes={schema.equipmentTypes}
                  selectedTypes={shipData.allowedEquipmentTypes}
                  title="Class-Wide Allowed Equipment Slots"
                  onChange={(updatedTypes) => {
                    setShipData((prev: any) => ({
                      ...prev,
                      allowedEquipmentTypes: updatedTypes // Update nested state
                    }));
                  }}
                />
              </div>
              <div className="core-settings-panel" style={{ order: 1, background: '#161622', padding: '0 20px 20px 20px', borderRadius: '6px', border: '1px solid #2d3748', width: '100%' }}>
                <h2 style={{ margin: '30px 0 15px 0', color: '#4fd1c5', borderBottom: '2px solid #2d3748', paddingBottom: '10px' }}>
                  Class Base Specifications
                </h2>

                {/* 1. Global Naming & Meta Parameters Grid */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, max-content)', gap: '20px 24px' }}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <span>Ship Class Naming:</span>
                    <input type="text" name="shipClass" value={shipData.shipClass} onChange={handleInputChange} required style={inputStyle} />
                  </label>

                  {/* <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <span>Ship Type:</span>
                    <select name="shipType" value={shipData.shipType} onChange={handleInputChange} style={selectStyle}>
                      {schema.shipTypes.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </label> */}

                  <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <span>Nationality:</span>
                    <select name="nationality" value={shipData.nationality} onChange={handleInputChange} style={selectStyle}>
                      {schema.nationalities.map(n => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </label>
                </div>

                {/* 2. Componentized Operational Capabilities Section */}
                <OperationalCapabilitiesForm
                  values={{
                    launchYear: shipData.launchYear,
                    weight: shipData.weight,
                    rarity: shipData.rarity,
                    totalFuel: shipData.totalFuel,
                    totalAmmo: shipData.totalAmmo,
                    airplaneCount: shipData.airplaneCount,
                    slotCount: shipData.slotCount,
                    speed: shipData.speed,
                    range: shipData.range,
                  }}
                  schema={{
                    speeds: schema.speeds,
                    ranges: schema.ranges,
                  }}
                  onChange={(name, value) => {
                    // Standardizes custom interface changes back to original input change shape
                    handleInputChange({ target: { name, value, type: typeof value } } as any);
                  }}
                />

                <div style={{ display: "flex", justifyContent: "space-between", gap: '20px', alignItems: 'stretch' }}>
                  {/* 3. Componentized Base Stats Layout Matrix */}
                  <BaseStatsMatrix
                    stats={shipData}
                    title="Base Class Stats (Level 1 / Cap Limit)"
                    onChange={(name, value) => {
                      handleInputChange({ target: { name, value, type: 'number' } } as any);
                    }}
                  />

                  {/* 4. Componentized Hardpoint Slots Matrix Layout Manager */}
                  <HardpointLayoutManager
                    slotCount={shipData.slotCount}
                    equipmentSlots={shipData.defaultEquipmentSlots || []}
                    equipmentTemplates={schema.equipmentTemplates}
                    allowedEquipmentTypes={shipData.allowedEquipmentTypes}
                    title="Class Baseline Hardpoint Layout Assignments"
                    onSlotChange={(slotIndex, equipmentCode) => {
                      handleDefaultEquipmentChange(slotIndex, equipmentCode);
                    }}
                  />
                </div>

                {/* Class-Wide Standard Evolution Tiers Setup Component */}
                <ProgressionTierManager
                  tiers={shipData.tiers || []}
                  fallbackSlotCount={shipData.slotCount}
                  title="🛠️ Class-Wide Standard Evolution Tiers (Applies to all unless overridden)"
                  shipData={shipData}
                  schema={{
                    resourceTypes: schema.resourceTypes,
                    equipmentTypes: schema.equipmentTypes,
                    equipmentTemplates: schema.equipmentTemplates,
                    speeds: schema.speeds,
                    ranges: schema.ranges,
                  }}
                  onChange={(updatedTiers) => {
                    setShipData((prev: any) => ({ ...prev, tiers: updatedTiers }));
                  }}
                />
                {/* CLASS WIDE GLOBAL EVOLUTIONS SYSTEM LAYER */}
                <CustomEvolutionManager
                  title="🌍 Global Class-Wide Custom Evolutions (Inherited Mutation Pipeline)"
                  buttonText="+ Append Global Fork Edge"
                  customEvolutions={shipData.globalCustomEvolutions || []}
                  schema={schema}
                  onChange={(updatedGlobalEvos) => {
                    // Treat it like any root-level state update function for your seed engine
                    updateShipClassState('globalCustomEvolutions', updatedGlobalEvos);
                  }}
                />
              </div>
            </div>

            {/* Sister Vessel Variants Layer Panel */}
            {/* REFACTORED SISTER VESSEL VARIANTS LAYER ARCHITECTURE */}
            <VariantManager
              variants={shipData.variants}
              shipData={shipData}
              schema={schema}
              setVariants={(updater: any) => {
                setShipData((prev: any) => ({
                  ...prev,
                  variants: typeof updater === 'function' ? updater(prev.variants) : updater
                }));
              }}
              handleVariantChange={(idx, field, val) => dispatchVariantAction({ type: 'UPDATE', index: idx, field, value: val })}
              handleRemoveVariant={(idx) => dispatchVariantAction({ type: 'REMOVE', index: idx })}
              toggleVariantDisabledTier={(idx, tierIdx) => dispatchVariantAction({ type: 'TOGGLE_TIER', index: idx, tierIndex: tierIdx })}
              toggleVariantOverrideType={(idx, oType) => dispatchVariantAction({ type: 'TOGGLE_OVERRIDE', index: idx, overrideType: oType })}
            />

            {/* Footer Submissions Panel */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', borderTop: '2px solid #2d3748', paddingTop: '15px', gap: '20px' }}>
              <span style={{ color: '#ecc94b', fontWeight: 'bold' }}>{statusMsg}</span>
              <button type="submit"
                style={{
                  padding: '12px 35px',
                  background: '#319795',
                  color: '#fff',
                  fontWeight: 'bold',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  fontSize: '15px'
                }}>
                Assemble & Write Unified Class configuration</button>
            </div>
          </form>
        </div>

      </div>
    </div>
  );
}