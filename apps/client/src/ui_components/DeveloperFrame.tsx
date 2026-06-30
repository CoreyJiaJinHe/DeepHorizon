// src/ui_components/DeveloperFrame.tsx
import React, { useState, useEffect } from 'react';

interface DeveloperFrameProps {
  apiUrl: string;
  onClose: () => void;
}

interface JsonSlotAssignment {
  slotIndex: number;
  equipmentCode: string;
}

interface JsonEvolutionCost {
  resourceType: string;
  amount: number;
}

interface ClassTierDefinition {
  tierIndex: number;
  evolutionCosts: JsonEvolutionCost[];
}

interface CustomEvolution {
  tierIndex: number;
  toClassName?: string;
  toVariantName?: string;
  toSuffix?: string;
  toLaunchYear?: number;
  requiredShipLevel?: number;
  evolutionCosts?: JsonEvolutionCost[];
  statOverrides: Record<string, number>;
  defaultEquipmentSlots?: JsonSlotAssignment[];
}

interface Variant {
  name: string;
  launchYear: number;
  suffix?: string;
  hasStats?: boolean;
  hasEquipment?: boolean;
  hasVariantEvolutions?: boolean;
  hasCustomEvolutions?: boolean;
  statOverrides?: Record<string, number>;
  defaultEquipmentSlots?: JsonSlotAssignment[];
  variantEvolutions?: ClassTierDefinition[];
  customEvolutions?: CustomEvolution[];
  disabledTiers?: number[];
}

export function DeveloperFrame({ apiUrl, onClose }: DeveloperFrameProps) {
  const [statusMsg, setStatusMsg] = useState('');

  const [schema, setSchema] = useState<{
    shipTypes: string[];
    nationalities: string[];
    speeds: string[];
    ranges: string[];
    equipmentTypes: string[];
    equipmentTemplates: string[];
    resourceTypes: string[];
  }>({
    shipTypes: [], nationalities: [], speeds: [], ranges: [], equipmentTypes: [], equipmentTemplates: [], resourceTypes: []
  });

  const [shipData, setShipData] = useState<any>({
    shipClass: '', shipType: '', nationality: '', launchYear: 1927, rarity: 2, slotCount: 3,
    speed: '', range: '', totalFuel: 15, totalAmmo: 15, weight: 8, airplaneCount: 0,
    hp: 15, firepower: 12, torpedo: 24, aa: 10, armor: 9, evasion: 18, asw: 20, los: 7, luck: 10,
    capFirepower: 69, capTorpedo: 89, capAA: 59, capArmor: 49, capEvasion: 89, capASW: 79, capLOS: 49, capLuck: 49,
    classEvolutions: []
  });

  const [allowedEquipment, setAllowedEquipment] = useState<string[]>([]);
  const [baseEquipmentSlots, setBaseEquipmentSlots] = useState<JsonSlotAssignment[]>([]);
  const [variants, setVariants] = useState<Variant[]>([]);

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

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    const parsedValue = (type === 'number' || name === 'slotCount' || name === 'rarity') ? Number(value) : value;
    setShipData((prev: any) => ({ ...prev, [name]: parsedValue }));
  };

  const handleBaseEquipmentChange = (index: number, code: string) => {
    setBaseEquipmentSlots(prev => {
      const filtered = prev.filter(s => s.slotIndex !== index);
      if (!code) return filtered;
      return [...filtered, { slotIndex: index, equipmentCode: code }].sort((a, b) => a.slotIndex - b.slotIndex);
    });
  };

  const handleVariantChange = (index: number, field: keyof Variant, value: any) => {
    setVariants(prev => prev.map((v, idx) => idx === index ? { ...v, [field]: value } : v));
  };

  const toggleVariantOverrideType = (vIdx: number, type: 'stats' | 'equipment' | 'variantEvolutions' | 'customEvolutions') => {
    setVariants(prev => prev.map((v, idx) => {
      if (idx !== vIdx) return v;
      if (type === 'stats') {
        const active = !v.hasStats;
        return { ...v, hasStats: active, statOverrides: active ? { hp: shipData.hp } : undefined };
      }
      if (type === 'equipment') {
        const active = !v.hasEquipment;
        return { ...v, hasEquipment: active, defaultEquipmentSlots: active ? [] : undefined };
      }
      if (type === 'variantEvolutions') {
        const active = !v.hasVariantEvolutions;
        return { ...v, hasVariantEvolutions: active, variantEvolutions: active ? [{ tierIndex: 2, evolutionCosts: [] }] : undefined };
      }
      const active = !v.hasCustomEvolutions;
      return { ...v, hasCustomEvolutions: active, customEvolutions: active ? [{ tierIndex: 2, statOverrides: {}, evolutionCosts: [] }] : undefined };
    }));
  };

  const handleVariantSlotChange = (vIdx: number, slotIdx: number, code: string) => {
    setVariants(prev => prev.map((v, idx) => {
      if (idx !== vIdx) return v;
      const currentSlots = v.defaultEquipmentSlots || [];
      const filtered = currentSlots.filter(s => s.slotIndex !== slotIdx);
      const updated = code ? [...filtered, { slotIndex: slotIdx, equipmentCode: code }] : filtered;
      return { ...v, defaultEquipmentSlots: updated.sort((a, b) => a.slotIndex - b.slotIndex) };
    }));
  };

  const handleCustomEvolutionChange = (vIdx: number, evoIdx: number, field: keyof CustomEvolution, value: any) => {
    setVariants(prev => prev.map((v, idx) => {
      if (idx !== vIdx) return v;
      const evos = [...(v.customEvolutions || [])];
      evos[evoIdx] = { ...evos[evoIdx], [field]: value };
      return { ...v, customEvolutions: evos };
    }));
  };
  const handleRemoveVariant = (vIdx: number) => {
    setVariants(prev => prev.filter((_, idx) => idx !== vIdx));
  };

  const toggleVariantDisabledTier = (vIdx: number, tierIndex: number) => {
    setVariants(prev => prev.map((v, idx) => {
      if (idx !== vIdx) return v;

      const currentDisabled = v.disabledTiers || [];
      const isCurrentlyDisabled = currentDisabled.includes(tierIndex);

      // Get all tier indexes currently available in the class specifications
      const allTiers = (shipData.classEvolutions || []).map((t: any) => t.tierIndex);

      let updatedDisabled: number[];

      if (!isCurrentlyDisabled) {
        // Cascading Check: If disabling this tier, disable this one AND all higher ones
        const tiersToDisable = allTiers.filter((t: number) => t >= tierIndex);
        updatedDisabled = Array.from(new Set([...currentDisabled, ...tiersToDisable]));
      } else {
        // Cascading Uncheck: If enabling this tier, we must also enable all lower tiers down to it
        updatedDisabled = currentDisabled.filter((t: number) => t > tierIndex);
      }

      return { ...v, disabledTiers: updatedDisabled.sort((a, b) => a - b) };
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg('Compiling layout to UnifiedJsonClass target mapping...');

    const processedVariants = variants.map(({ hasStats, hasEquipment, hasVariantEvolutions, hasCustomEvolutions, ...v }) => ({
      ...v,
      statOverrides: hasStats ? v.statOverrides : undefined,
      disabledTiers: v.disabledTiers && v.disabledTiers.length > 0 ? v.disabledTiers : undefined,
      defaultEquipmentSlots: hasEquipment ? v.defaultEquipmentSlots : undefined,
      variantEvolutions: hasVariantEvolutions ? v.variantEvolutions : undefined,
      customEvolutions: hasCustomEvolutions ? v.customEvolutions : undefined
    }));

    const payload = {
      ...shipData,
      allowedEquipmentTypes: allowedEquipment,
      defaultEquipmentSlots: baseEquipmentSlots.filter(s => s.slotIndex < shipData.slotCount),
      variants: processedVariants
    };

    try {
      const response = await fetch(`${apiUrl}/dev/api/ships`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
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

  return (
    <div className="dev-frame-container" style={{ padding: '25px', background: '#0f0f13', color: '#e2e8f0', height: '100%', overflowY: 'auto', fontFamily: 'monospace' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #2d3748', paddingBottom: '10px' }}>
        <h3 style={{ color: '#ecc94b', margin: 0 }}>⚙️ Ship Class Creator Panel</h3>
        <button type="button" onClick={onClose} style={{ background: '#e53e3e', border: 'none', color: '#fff', padding: '6px 16px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>Exit Panel</button>
      </div>
      <div className="main-container" style={{ display: "flex", justifyContent: "space-between" }}>
          <div className="left-side-panel" style={{ marginLeft: '0', marginRight: 'auto', float: "left" }}>
            <p>Existing ship-classes here</p>
          </div>
      </div>
      <form onSubmit={handleSubmit} style={{ marginTop: '20px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Core Settings Base Row Panel */}
          <div className="main-class-base-panel"
          style={{
            background: '#161622',
            padding: '25px',
            borderRadius: '6px',
            border: '1px solid #2d3748',
          }}
          >
            <h4 style={{ margin: '0 0 15px 0', color: '#4fd1c5' }}>Class Base Specifications</h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '100px' }}>
              <label>Ship Class Naming:<input type="text" name="shipClass" value={shipData.shipClass} onChange={handleInputChange} required style={{ width: '100%', padding: '6px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568' }} /></label>
              <label>Launch Fallback Yr:<input type="number" name="launchYear" value={shipData.launchYear} onChange={handleInputChange} style={{ width: '100%', padding: '6px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568' }} /></label>
              <label>Weight / Displacement:<input type="number" name="weight" value={shipData.weight} onChange={handleInputChange} style={{ width: '100%', padding: '6px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568' }} /></label>
              <label>Aircraft Count:<input type="number" name="airplaneCount" value={shipData.airplaneCount} onChange={handleInputChange} style={{ width: '100%', padding: '6px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568' }} /></label>
              <label>Total Fuel Capacity:<input type="number" name="totalFuel" value={shipData.totalFuel} onChange={handleInputChange} style={{ width: '100%', padding: '6px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568' }} /></label>
              <label>Total Ammo Capacity:<input type="number" name="totalAmmo" value={shipData.totalAmmo} onChange={handleInputChange} style={{ width: '100%', padding: '6px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568' }} /></label>
              <label>Hardpoint Count:
                <select name="slotCount" value={shipData.slotCount} onChange={handleInputChange} style={{ width: '100%', padding: '6px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568' }}>
                  {[1, 2, 3, 4, 5, 6].map(v => <option key={v} value={v}>{v} Fitting Slots</option>)}
                </select>
              </label>
              <label>Rarity:
                <select name="rarity" value={shipData.rarity} onChange={handleInputChange} style={{ width: '100%', padding: '6px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568' }}>
                  {[1, 2, 3, 4, 5, 6].map(v => <option key={v} value={v}>★ {v}</option>)}
                </select>
              </label>
              <label>Ship Type:
                <select name="shipType" value={shipData.shipType} onChange={handleInputChange} style={{ width: '100%', padding: '6px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568' }}>
                  {schema.shipTypes.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </label>
              <label>Nationality:
                <select name="nationality" value={shipData.nationality} onChange={handleInputChange} style={{ width: '100%', padding: '6px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568' }}>
                  {schema.nationalities.map(n => <option key={n} value={n}>{n}</option>)}
                </select>
              </label>
              <label>Speed:
                <select name="speed" value={shipData.speed} onChange={handleInputChange} style={{ width: '100%', padding: '6px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568' }}>
                  {schema.speeds.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </label>
              <label>Fire Range:
                <select name="range" value={shipData.range} onChange={handleInputChange} style={{ width: '100%', padding: '6px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568' }}>
                  {schema.ranges.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
              </label>
            </div>

            {/* Core Level Base Stats Linear Configuration Matrix */}
            <h5 style={{ margin: '25px 0 10px 0', color: '#63b3ed', borderBottom: '1px solid #2d3748', paddingBottom: '5px' }}>Base Class Stats (Level 1 / Cap Limit)</h5>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
              <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>HP Hull: <input type="number" name="hp" value={shipData.hp} onChange={handleInputChange} style={{ width: '80px', padding: '4px', background: '#2d3748', border: '1px solid #4a5568', color: '#fff' }} /></label>
              {[['firepower', 'capFirepower', 'Firepower'], ['torpedo', 'capTorpedo', 'Torpedo'], ['aa', 'capAA', 'Anti-Air'], ['armor', 'capArmor', 'Armor Plate'], ['evasion', 'capEvasion', 'Evasion'], ['asw', 'capASW', 'Anti-Sub'], ['los', 'capLOS', 'Scout/LOS'], ['luck', 'capLuck', 'Luck Roll']].map(([bKey, cKey, label]) => (
                <div key={bKey} style={{ background: '#20202e', padding: '6px 10px', borderRadius: '4px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span>{label}:</span>
                  <input type="number" name={bKey} value={(shipData as any)[bKey]} onChange={handleInputChange} style={{ width: '55px', background: '#0f0f13', color: '#fff', border: '1px solid #4a5568' }} />
                  <span>/ Cap:</span>
                  <input type="number" name={cKey} value={(shipData as any)[cKey]} onChange={handleInputChange} style={{ width: '55px', background: '#0f0f13', color: '#fff', border: '1px solid #4a5568' }} />
                </div>
              ))}
            </div>

            {/* Class-Wide Standard Evolution Tiers Setup (Tier 2+) */}
            <div style={{ marginTop: '25px', background: '#20202e', padding: '15px', borderRadius: '4px', border: '1px dashed #4a5568' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <span style={{ fontSize: '13px', color: '#ecc94b', fontWeight: 'bold' }}>🛠️ Class-Wide Standard Evolution Tiers (Applies to all unless overridden)</span>
                <button type="button" onClick={() => setShipData((prev: any) => {
                  const nextTier = (prev.classEvolutions?.length || 0) + 2;
                  return { ...prev, classEvolutions: [...(prev.classEvolutions || []), { tierIndex: nextTier, evolutionCosts: [] }] };
                })} style={{ background: '#3182ce', border: 'none', color: '#fff', padding: '6px 12px', fontSize: '11px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>+ Add Progression Tier</button>
              </div>

              {(shipData.classEvolutions || []).map((tier: ClassTierDefinition, tIdx: number) => {
                const selectedResources = tier.evolutionCosts.map(c => c.resourceType);
                const availableResources = schema.resourceTypes.filter(res => !selectedResources.includes(res));

                // Rule Check: Enforce sequential dependency removal
                const allTierIndices = shipData.classEvolutions.map((e: any) => e.tierIndex);
                const maxActiveTier = Math.max(...allTierIndices, 0);
                const isBlockedByLaterTier = tier.tierIndex < maxActiveTier;

                return (
                  <div key={`class-tier-${tier.tierIndex}`} style={{ background: '#161622', padding: '12px', borderRadius: '4px', marginBottom: '8px', border: '1px solid #2d3748' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                        <span style={{ fontSize: '12px', color: '#4fd1c5' }}>Tier {tier.tierIndex} Upgrade Target Configuration</span>
                        <button
                          type="button"
                          disabled={isBlockedByLaterTier}
                          onClick={() => {
                            setShipData((prev: any) => ({
                              ...prev,
                              classEvolutions: prev.classEvolutions.filter((e: any) => e.tierIndex !== tier.tierIndex)
                            }));
                          }}
                          style={{
                            background: isBlockedByLaterTier ? '#2d3748' : '#e53e3e',
                            color: isBlockedByLaterTier ? '#718096' : '#fff',
                            border: 'none',
                            padding: '2px 8px',
                            fontSize: '11px',
                            borderRadius: '3px',
                            cursor: isBlockedByLaterTier ? 'not-allowed' : 'pointer'
                          }}
                          title={isBlockedByLaterTier ? "Must remove higher tiers first" : "Delete this tier progression"}
                        >
                          ✕ Remove Tier
                        </button>
                      </div>
                      <button type="button" disabled={availableResources.length === 0} onClick={() => {
                        const updated = [...shipData.classEvolutions];
                        updated[tIdx].evolutionCosts.push({ resourceType: availableResources[0] || '', amount: 0 });
                        setShipData((prev: any) => ({ ...prev, classEvolutions: updated }));
                      }} style={{ background: availableResources.length === 0 ? '#4a5568' : '#2c7a7b', color: '#fff', border: 'none', padding: '4px 12px', fontSize: '11px', borderRadius: '3px', cursor: availableResources.length === 0 ? 'not-allowed' : 'pointer' }}>+ Add Cost Requirement</button>
                    </div>
                    {tier.evolutionCosts.map((cost, cIdx) => (
                      <div key={cIdx} style={{ display: 'flex', gap: '8px', marginTop: '4px', alignItems: 'center' }}>
                        <select value={cost.resourceType} onChange={(e) => {
                          const updated = [...shipData.classEvolutions];
                          updated[tIdx].evolutionCosts[cIdx].resourceType = e.target.value;
                          setShipData((prev: any) => ({ ...prev, classEvolutions: updated }));
                        }} style={{ padding: '3px', background: '#0f0f13', color: '#fff', border: '1px solid #4a5568', fontSize: '11px' }}>
                          {/* Always include the currently selected resource in its own drop down list item collection */}
                          {schema.resourceTypes.filter(r => r === cost.resourceType || !selectedResources.includes(r)).map(res => (
                            <option key={res} value={res}>{res}</option>
                          ))}
                        </select>
                        <input type="number" value={cost.amount} onChange={(e) => {
                          const updated = [...shipData.classEvolutions];
                          updated[tIdx].evolutionCosts[cIdx].amount = Number(e.target.value);
                          setShipData((prev: any) => ({ ...prev, classEvolutions: updated }));
                        }} style={{ width: '80px', padding: '3px', background: '#0f0f13', color: '#fff', border: '1px solid #4a5568', fontSize: '11px' }} />
                        <button type="button" onClick={() => {
                          const updated = [...shipData.classEvolutions];
                          updated[tIdx].evolutionCosts = updated[tIdx].evolutionCosts.filter((_: any, idx: number) => idx !== cIdx);
                          setShipData((prev: any) => ({ ...prev, classEvolutions: updated }));
                        }} style={{ background: 'transparent', border: 'none', color: '#fc8181', cursor: 'pointer' }}>✕</button>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Global Allowed Gear Categories Options Dashboard */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
            <div style={{ background: '#161622', padding: '15px', borderRadius: '6px', border: '1px solid #2d3748' }}>
              <h4 style={{ margin: '0 0 10px 0', color: '#b7791f' }}>Class-Wide Allowed Equipment Slots</h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                {schema.equipmentTypes.map(t => (
                  <label key={t} style={{ display: 'flex', gap: '6px', fontSize: '13px', alignItems: 'center', cursor: 'pointer' }}>
                    <input type="checkbox" checked={allowedEquipment.includes(t)} onChange={() => setAllowedEquipment(prev => prev.includes(t) ? prev.filter(x => x !== t) : [...prev, t])} /> {t}
                  </label>
                ))}
              </div>
            </div>

            <div style={{ background: '#161622', padding: '15px', borderRadius: '6px', border: '1px solid #2d3748' }}>
              <h4 style={{ margin: '0 0 10px 0', color: '#9f7aea' }}>Class Baseline Hardpoint Layout Assignments</h4>
              {[...Array(shipData.slotCount)].map((_, idx) => {
                const current = baseEquipmentSlots.find(s => s.slotIndex === idx);
                return (
                  <div key={idx} style={{ marginBottom: '10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '13px' }}>Base Hardpoint Fitting {idx + 1}:</span>
                    <select value={current?.equipmentCode || ''} onChange={(e) => handleBaseEquipmentChange(idx, e.target.value)} style={{ width: '65%', padding: '5px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568' }}>
                      <option value="">-- Unassigned Empty Slot --</option>
                      {schema.equipmentTemplates.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                );
              })}
            </div>
          </div>

        {/* Sister Vessel Variants Layer Panel */}
        <div style={{ background: '#161622', padding: '20px', borderRadius: '6px', border: '1px solid #2d3748' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '15px', alignItems: 'center' }}>
            <h4 style={{ margin: 0, color: '#fc8181' }}>Sister Vessel Variants Layer Architecture</h4>
            <button type="button" onClick={() => setVariants([...variants, { name: '', launchYear: shipData.launchYear }])} style={{ background: '#3182ce', color: '#fff', border: 'none', padding: '6px 16px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>+ Add Sister Variant</button>
          </div>

          {variants.map((v, vIdx) => (
            <div key={`sister-variant-${vIdx}`} style={{ padding: '15px', background: '#1e1e2d', borderRadius: '6px', marginBottom: '15px', border: '1px solid #4a5568' }}>
              <div style={{ display: 'flex', gap: '15px', alignItems: 'center', background: '#161622', padding: '10px', borderRadius: '4px' }}>
                <input type="text" placeholder="Sister Ship Variant Name" value={v.name} onChange={(e) => handleVariantChange(vIdx, 'name', e.target.value)} required style={{ padding: '6px', background: '#0f0f13', border: '1px solid #4a5568', color: '#fff', flex: 3 }} />
                <input type="number" placeholder="Launch Year Override" value={v.launchYear} onChange={(e) => handleVariantChange(vIdx, 'launchYear', Number(e.target.value))} style={{ padding: '6px', background: '#0f0f13', border: '1px solid #4a5568', color: '#fff', flex: 1 }} />

                {/* Surgical Addition: Delete Hull Variant Button */}
                <button
                  type="button"
                  onClick={() => handleRemoveVariant(vIdx)}
                  style={{ padding: '6px 12px', background: '#e53e3e', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}
                >
                  Remove Sister
                </button>
              </div>

              {/* Surgical Addition: Tier Gate Upgrade Lockbox Panel */}
              {/* This row maps exactly inside your Variant rendering layer block */}
              <div style={{ marginTop: '10px', padding: '8px 12px', background: '#14141f', borderRadius: '4px', display: 'flex', alignItems: 'center', gap: '12px', border: '1px solid #2d3748' }}>
                <span style={{ fontSize: '12px', color: '#ecc94b', fontWeight: 'bold' }}>🚫 Gatekeeper Upgrades Constraint:</span>
                {(shipData.classEvolutions || []).map((t: ClassTierDefinition) => {
                  const isDisabled = (v.disabledTiers || []).includes(t.tierIndex);
                  return (
                    <label key={`disabled-gate-${vIdx}-${t.tierIndex}`} style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', color: isDisabled ? '#fc8181' : '#cbd5e0' }}>
                      <input
                        type="checkbox"
                        checked={isDisabled}
                        onChange={() => toggleVariantDisabledTier(vIdx, t.tierIndex)}
                      />
                      Disable Tier {t.tierIndex}
                    </label>
                  );
                })}
                {(shipData.classEvolutions || []).length === 0 && (
                  <span style={{ fontSize: '11px', color: '#718096' }}>No progressive tiers configured to disable yet.</span>
                )}
              </div>

              {/* On-Demand Injector Management Hub */}
              <div style={{ display: 'flex', gap: '10px', marginTop: '12px', paddingBottom: '10px', borderBottom: '1px solid #2d3748', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '13px', color: '#cbd5e0', alignSelf: 'center' }}>Configure Variant Blueprint Extensions:</span>
                <button type="button" onClick={() => toggleVariantOverrideType(vIdx, 'stats')} style={{ padding: '4px 10px', background: v.hasStats ? '#e53e3e' : '#2b6cb0', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>
                  {v.hasStats ? '✕ Remove Stat Block Overrides' : '+ Add StatBlock Overrides'}
                </button>
                <button type="button" onClick={() => toggleVariantOverrideType(vIdx, 'equipment')} style={{ padding: '4px 10px', background: v.hasEquipment ? '#e53e3e' : '#553c9a', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>
                  {v.hasEquipment ? '✕ Remove Equipment Overrides' : '+ Add Unique Equipment Loadout'}
                </button>
                <button type="button" onClick={() => toggleVariantOverrideType(vIdx, 'variantEvolutions')} style={{ padding: '4px 10px', background: v.hasVariantEvolutions ? '#e53e3e' : '#2c7a7b', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>
                  {v.hasVariantEvolutions ? '✕ Remove Variant Progression' : '+ Insert Variant Evolution?'}
                </button>
                <button type="button" onClick={() => toggleVariantOverrideType(vIdx, 'customEvolutions')} style={{ padding: '4px 10px', background: v.hasCustomEvolutions ? '#e53e3e' : '#b83280', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>
                  {v.hasCustomEvolutions ? '✕ Remove Custom Evolutions Graph' : '+ Add Custom Evolution Path'}
                </button>
              </div>

              {/* 1. StatBlock Injection Node Container */}
              {v.hasStats && v.statOverrides && (
                <div style={{ marginTop: '12px', background: '#0f0f13', padding: '12px', borderRadius: '4px', borderLeft: '3px solid #2b6cb0' }}>
                  <span style={{ fontSize: '12px', color: '#63b3ed', fontWeight: 'bold' }}>Surgical Functional Stat Overrides (StatBlock Matrix Target)</span>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '8px', marginTop: '8px' }}>
                    {['hp', 'firepower', 'torpedo', 'armor', 'evasion', 'asw', 'los', 'luck'].map(k => (
                      <label key={k} style={{ fontSize: '12px' }}>{k.toUpperCase()}:
                        <input type="number" value={v.statOverrides?.[k] ?? ''} placeholder="Class Default" onChange={(e) => handleVariantChange(vIdx, 'statOverrides', { ...v.statOverrides, [k]: e.target.value ? Number(e.target.value) : undefined })} style={{ width: '100%', padding: '4px', background: '#2d3748', border: '1px solid #4a5568', color: '#fff', marginTop: '2px' }} />
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* 2. Custom Equipment Assignments Slot Node Container */}
              {v.hasEquipment && v.defaultEquipmentSlots && (
                <div style={{ marginTop: '12px', background: '#0f0f13', padding: '12px', borderRadius: '4px', borderLeft: '3px solid #553c9a' }}>
                  <span style={{ fontSize: '12px', color: '#9f7aea', fontWeight: 'bold' }}>Variant Specific Equipment Override Target Slots</span>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '8px' }}>
                    {[...Array(shipData.slotCount)].map((_, slotIdx) => {
                      const match = v.defaultEquipmentSlots?.find(s => s.slotIndex === slotIdx);
                      return (
                        <div key={slotIdx} style={{ display: 'flex', alignItems: 'center', gap: '15px', justifyContent: 'space-between' }}>
                          <span style={{ fontSize: '12px' }}>Override Fitting Hardpoint Slot {slotIdx + 1}:</span>
                          <select value={match?.equipmentCode || ''} onChange={(e) => handleVariantSlotChange(vIdx, slotIdx, e.target.value)} style={{ width: '70%', padding: '4px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568' }}>
                            <option value="">-- Fallback to Class Standard Selection Defaults --</option>
                            {schema.equipmentTemplates.map(c => <option key={c} value={c}>{c}</option>)}
                          </select>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* LEVEL 2: Variant-Wide Progression Tiers Override Drawer ("Insert Variant Evolution?") */}
              {v.hasVariantEvolutions && v.variantEvolutions && (
                <div style={{ marginTop: '12px', background: '#0f0f13', padding: '12px', borderRadius: '4px', borderLeft: '3px solid #2c7a7b' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <span style={{ fontSize: '12px', color: '#4fd1c5', fontWeight: 'bold' }}>Custom Variant Progression Array (Overrides standard class tier costs)</span>
                    <button type="button" onClick={() => {
                      const nextTier = (v.variantEvolutions?.length || 0) + 2;
                      handleVariantChange(vIdx, 'variantEvolutions', [...v.variantEvolutions!, { tierIndex: nextTier, evolutionCosts: [] }]);
                    }} style={{ background: '#2c7a7b', border: 'none', color: '#fff', padding: '4px 12px', fontSize: '11px', borderRadius: '3px', cursor: 'pointer', fontWeight: 'bold' }}>+ Add Custom Variant Progression Tier</button>
                  </div>

                  {v.variantEvolutions.map((tier, tIdx) => {
                    const selectedResources = tier.evolutionCosts.map(c => c.resourceType);
                    const availableResources = schema.resourceTypes.filter(res => !selectedResources.includes(res));

                    return (
                      <div key={tIdx} style={{ background: '#1a1a24', padding: '10px', borderRadius: '4px', marginBottom: '6px', border: '1px solid #4a5568' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                          <span style={{ fontSize: '11px', color: '#cbd5e0' }}>Tier {tier.tierIndex} Custom Resource Overrides</span>
                          <button type="button" disabled={availableResources.length === 0} onClick={() => {
                            const updated = [...v.variantEvolutions!];
                            updated[tIdx].evolutionCosts.push({ resourceType: availableResources[0] || '', amount: 0 });
                            handleVariantChange(vIdx, 'variantEvolutions', updated);
                          }} style={{ background: availableResources.length === 0 ? '#4a5568' : '#2c7a7b', color: '#fff', border: 'none', padding: '4px 10px', fontSize: '11px', borderRadius: '3px', cursor: availableResources.length === 0 ? 'not-allowed' : 'pointer' }}>+ Add Cost Modifier</button>
                        </div>

                        {tier.evolutionCosts.map((cost, cIdx) => (
                          <div key={cIdx} style={{ display: 'flex', gap: '8px', marginTop: '4px', alignItems: 'center' }}>
                            <select value={cost.resourceType} onChange={(e) => {
                              const updated = [...v.variantEvolutions!];
                              updated[tIdx].evolutionCosts[cIdx].resourceType = e.target.value;
                              handleVariantChange(vIdx, 'variantEvolutions', updated);
                            }} style={{ padding: '3px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568', fontSize: '11px' }}>
                              {schema.resourceTypes.filter(r => r === cost.resourceType || !selectedResources.includes(r)).map(res => (
                                <option key={res} value={res}>{res}</option>
                              ))}
                            </select>
                            <input type="number" value={cost.amount} onChange={(e) => {
                              const updated = [...v.variantEvolutions!];
                              updated[tIdx].evolutionCosts[cIdx].amount = Number(e.target.value);
                              handleVariantChange(vIdx, 'variantEvolutions', updated);
                            }} style={{ width: '80px', padding: '3px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568', fontSize: '11px' }} />
                            <button type="button" onClick={() => {
                              const updated = [...v.variantEvolutions!];
                              updated[tIdx].evolutionCosts = updated[tIdx].evolutionCosts.filter((_, idx) => idx !== cIdx);
                              handleVariantChange(vIdx, 'variantEvolutions', updated);
                            }} style={{ background: 'transparent', border: 'none', color: '#fc8181', cursor: 'pointer' }}>✕</button>
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* LEVEL 3: Explicit Custom Evolution Targets & Branch-Specific Costs */}
              {v.hasCustomEvolutions && v.customEvolutions && (
                <div style={{ marginTop: '12px', background: '#0f0f13', padding: '12px', borderRadius: '4px', borderLeft: '3px solid #b83280' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <span style={{ fontSize: '12px', color: '#fbb6ce', fontWeight: 'bold' }}>Cross Class Mutation Paths (Custom Evolution)</span>
                    <button type="button" onClick={() => handleVariantChange(vIdx, 'customEvolutions', [...(v.customEvolutions || []), { tierIndex: 2, statOverrides: {}, evolutionCosts: [] }])} style={{ background: '#b83280', border: 'none', color: '#fff', padding: '2px 8px', fontSize: '11px', borderRadius: '2px', cursor: 'pointer' }}>+ Append Fork Edge Step</button>
                  </div>

                  {v.customEvolutions.map((evo, evoIdx) => {
                    const selectedResources = (evo.evolutionCosts || []).map(c => c.resourceType);
                    const availableResources = schema.resourceTypes.filter(res => !selectedResources.includes(res));

                    return (
                      <div key={evoIdx} style={{ background: '#1a1a24', padding: '12px', borderRadius: '4px', border: '1px solid #4a5568', marginBottom: '10px' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr 2fr 1fr', gap: '8px', marginBottom: '10px' }}>
                          <label style={{ fontSize: '11px' }}>To Tier:<input type="number" value={evo.tierIndex} onChange={(e) => handleCustomEvolutionChange(vIdx, evoIdx, 'tierIndex', Number(e.target.value))} style={{ width: '100%', padding: '4px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568' }} /></label>
                          <label style={{ fontSize: '11px' }}>Cross Class Layout:<input type="text" placeholder="e.g. Furious_Carrier" value={evo.toClassName || ''} onChange={(e) => handleCustomEvolutionChange(vIdx, evoIdx, 'toClassName', e.target.value)} style={{ width: '100%', padding: '4px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568' }} /></label>
                          <label style={{ fontSize: '11px' }}>Cross Sister Name:<input type="text" placeholder="e.g. Courageous" value={evo.toVariantName || ''} onChange={(e) => handleCustomEvolutionChange(vIdx, evoIdx, 'toVariantName', e.target.value)} style={{ width: '100%', padding: '4px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568' }} /></label>
                          <label style={{ fontSize: '11px' }}>Morph Suffix:<input type="text" placeholder="Kai" value={evo.toSuffix || ''} onChange={(e) => handleCustomEvolutionChange(vIdx, evoIdx, 'toSuffix', e.target.value)} style={{ width: '100%', padding: '4px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568' }} /></label>
                        </div>

                        {/* Nested Path-Specific Evolution Costs sub-array */}
                        <div style={{ background: '#0f0f13', padding: '8px', borderRadius: '4px', border: '1px solid #2d3748' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                            <span style={{ fontSize: '11px', color: '#a0aec0', fontWeight: 'bold' }}>💰 Path Specific Requirements</span>
                            <button type="button" disabled={availableResources.length === 0} onClick={() => {
                              const currentCosts = evo.evolutionCosts || [];
                              handleCustomEvolutionChange(vIdx, evoIdx, 'evolutionCosts', [...currentCosts, { resourceType: availableResources[0] || '', amount: 0 }]);
                            }} style={{ background: availableResources.length === 0 ? '#4a5568' : '#2c7a7b', border: 'none', color: '#fff', padding: '4px 12px', fontSize: '10px', borderRadius: '3px', cursor: availableResources.length === 0 ? 'not-allowed' : 'pointer' }}>+ Add Cost Requirement</button>
                          </div>

                          {(evo.evolutionCosts || []).map((cost, cIdx) => (
                            /* Fix: Use a deterministic string combination for the key instead of a raw sequence index */
                            <div key={`cost-${vIdx}-${evoIdx}-${cost.resourceType || cIdx}`} style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '4px' }}>
                              <select value={cost.resourceType} onChange={(e) => {
                                const updatedCosts = [...(evo.evolutionCosts || [])];
                                updatedCosts[cIdx].resourceType = e.target.value;
                                handleCustomEvolutionChange(vIdx, evoIdx, 'evolutionCosts', updatedCosts);
                              }} style={{ padding: '3px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568', fontSize: '11px' }}>
                                {schema.resourceTypes.filter(r => r === cost.resourceType || !selectedResources.includes(r)).map(res => (
                                  <option key={res} value={res}>{res}</option>
                                ))}
                              </select>
                              <input type="number" value={cost.amount} onChange={(e) => {
                                const updatedCosts = [...(evo.evolutionCosts || [])];
                                updatedCosts[cIdx].amount = Number(e.target.value);
                                handleCustomEvolutionChange(vIdx, evoIdx, 'evolutionCosts', updatedCosts);
                              }} style={{ width: '80px', padding: '3px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568', fontSize: '11px' }} />
                              <button type="button" onClick={() => {
                                const updatedCosts = (evo.evolutionCosts || []).filter((_, idx) => idx !== cIdx);
                                handleCustomEvolutionChange(vIdx, evoIdx, 'evolutionCosts', updatedCosts);
                              }} style={{ background: 'transparent', border: 'none', color: '#fc8181', cursor: 'pointer' }}>✕</button>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Footer Submissions Panel */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', borderTop: '2px solid #2d3748', paddingTop: '15px', gap: '20px' }}>
          <span style={{ color: '#ecc94b', fontWeight: 'bold' }}>{statusMsg}</span>
          <button type="submit" style={{ padding: '12px 35px', background: '#319795', color: '#fff', fontWeight: 'bold', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '15px' }}>Assemble & Write Unified Class configuration</button>
        </div>
      </form>
    </div>

  );
}