import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { BaseStatsMatrix } from './BaseStatsMatrix';
import { HardpointLayoutManager } from './HardpointLayoutManager';
import { OperationalCapabilitiesForm } from './OperationalCapabilitiesForm';
import { AllowedEquipmentManager } from './AllowedEquipmentManager';
import { ProgressionTierManager } from './ProgressionTierManager';
import { VariantManager } from './VariantManager';
import { CustomEvolutionManager } from './CustomEvolutionManager';
import { type VariantProps, type SchemaConfig } from '../types';
import { type JsonSlotAssignment, type ClassTierDefinition, type ShipType, type JsonEvolutionCost } from "@deephorizon/shared";

import styles from './ShipClassCreatorPanel.module.css';
interface ShipClassCreatorPanelProps {
  apiUrl: string;
}
function determineHPCap(shipType: ShipType): number {
  switch (shipType) {
    case 'ironclad':
    case 'torpedo_boat':
    case 'coastal':
    case 'corvette':
    case 'auxiliary':
      return 2;

    case 'destroyer':
    case 'destroyer_escort':
    case 'frigate':
    case 'submarine':
    case 'nuclear_submarine':
      return 3;

    case 'protected_cruiser':
    case 'light_cruiser':
    case 'heavy_cruiser':
      return 5;

    case 'guided_missile_cruiser':
    case 'guided_missile_destroyer':
      return 5;

    case 'light_aircraft_carrier':
      return 7;

    case 'battlecruiser':
    case 'aircraft_carrier':
      return 8;

    case 'battleship':
    case 'modern_aircraft_carrier':
      return 10;

    default: {
      // TypeScript exhaustive check to ensure all shipType values are handled
      const _exhaustiveCheck: never = shipType;
      return 1; // Default fallback
    }
  }
}

// Helper to capitalize words while preserving delimiters (e.g., "ironclad" -> "Ironclad", "aircraft_carrier" -> "Aircraft_Carrier")
const formatNameText = (typeStr: string) => {
  if (!typeStr) return '';
  return typeStr
    .split(/([_\s]+)/)
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join('');
};

export function normalizeEvolutionCosts(
  costs: JsonEvolutionCost | Array<{ resourceType: string; amount?: number }> | unknown
): JsonEvolutionCost {
  if (!costs) return {};

  if (Array.isArray(costs)) {
    return costs.reduce<JsonEvolutionCost>((acc, item) => {
      if (item && typeof item === 'object' && 'resourceType' in item && item.resourceType) {
        const key = item.resourceType as keyof JsonEvolutionCost;
        acc[key] = Number(item.amount || 0);
      }
      return acc;
    }, {});
  }

  if (typeof costs === 'object') {
    return costs as JsonEvolutionCost;
  }

  return {};
}

// Helper factory generating a clean, unpolluted draft state template
const createDefaultShipData = (schema?: SchemaConfig, targetShipType?: string) => {
  const defaultType = targetShipType || schema?.shipTypes?.[0] || '';
  return {
    shipClass: '',
    shipType: defaultType,
    nationality: schema?.nationalities?.[0] || '',
    launchYear: 1927,
    rarity: 2,
    slotCount: 3,
    speed: schema?.speeds?.[0] || '',
    range: schema?.ranges?.[0] || '',
    totalFuel: 15,
    totalAmmo: 15,
    weight: 8,
    airplaneCount: 0,
    isBaseForm: true,
    hp: 15,
    maxBonusCapHP: defaultType ? determineHPCap(defaultType as ShipType) : 3,
    firepower: 12,
    torpedo: 24,
    aa: 10,
    armor: 9,
    evasion: 18,
    asw: 20,
    los: 7,
    luck: 10,
    capFirepower: 69,
    capTorpedo: 89,
    capAA: 59,
    capArmor: 49,
    capEvasion: 89,
    capASW: 79,
    capLOS: 49,
    capLuck: 49,
    globalCustomEvolutions: [],
    allowedEquipmentTypes: [],
    defaultEquipmentSlots: [] as JsonSlotAssignment[],
    tiers: [] as ClassTierDefinition[],
    variants: [] as VariantProps[],
  };
};


export function ShipClassCreatorPanel({ apiUrl }: ShipClassCreatorPanelProps) {
  const [statusMsg, setStatusMsg] = useState('');
  const [shipsList, setShipsList] = useState<any[]>([]);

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

  const [shipData, setShipData] = useState<any>(createDefaultShipData());

  // useEffect(() => {
  //   const fetchSchemaData = async () => {
  //     try {
  //       const res = await fetch(`${apiUrl}/dev/api/dev-metadata`);
  //       if (res.ok) {
  //         const data = await res.json();
  //         setSchema(data);
  //         const defaultType = data.shipTypes[0] || '';

  //         setShipData((prev: any) => ({
  //           ...prev,
  //           shipType: data.shipTypes[0] || '',
  //           nationality: data.nationalities[0] || '',
  //           speed: data.speeds[0] || '',
  //           range: data.ranges[0] || '',
  //           // Populate maxBonusCapHP for the initial default ship type
  //           maxBonusCapHP: defaultType ? determineHPCap(defaultType) : prev.maxBonusCapHP
  //         }));
  //       }
  //     } catch (err) {
  //       console.error("Critical failure compiling base developer schema registry hooks", err);
  //     }
  //   };
  //   fetchSchemaData();
  // }, [apiUrl]);

  // Consolidated master retrieval function: Queries all categories at once using 'any'
  const fetchAllShips = useCallback(async () => {
    try {
      const res = await fetch(`${apiUrl}/dev/api/get-ships?type=any`);
      if (res.ok) {
        const data = await res.json();
        console.log(data)
        if (data.success && Array.isArray(data.ships)) {
          setShipsList(data.ships);
          if (data.missingOrMalformedFiles?.length > 0) {
            console.warn("[Registry Warning] Some category seed files were missing or skipped:", data.missingOrMalformedFiles);
          }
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
  }, [apiUrl]);
  // Effect 1: Initial load of metadata schema and entire seed database
  useEffect(() => {
    const fetchSchemaDataAndSeeds = async () => {
      try {
        const res = await fetch(`${apiUrl}/dev/api/dev-metadata`);
        if (res.ok) {
          const data: SchemaConfig = await res.json();
          setSchema(data);

          // Initialize baseline form with dynamic schema defaults
          setShipData(createDefaultShipData(data));
        }
      } catch (err) {
        console.error("Critical failure compiling base developer schema registry hooks", err);
      }

      // Fetch all ship seeds in memory once
      await fetchAllShips();
    };

    fetchSchemaDataAndSeeds();
  }, [apiUrl, fetchAllShips]);

  // Handler: Instantiates a pristine new class draft in memory
  const handleCreateNewClass = () => {
    // Preserve current shipType context or fallback to schema default
    const activeType = shipData.shipType || schema?.shipTypes?.[0] || '';

    // Count existing ships of this specific type
    const typeCount = shipsList.filter((s: any) => s.shipType === activeType).length;
    
    const formattedType = formatNameText(activeType);
    const freshDraft = {
      ...createDefaultShipData(schema, activeType),
      shipClass: formattedType ? `${formattedType} #${typeCount + 1}`  : `New Class ${shipsList.length + 1}`
    };

    // Prepend to shipsList memory array so the user can see and select it
    setShipsList((prev) => [freshDraft, ...prev]);
    setShipData(freshDraft);
    setStatusMsg(`Initialized new draft class: "${freshDraft.shipClass}".`);
  };


  // // Effect 2: Query Unified Configuration Cards on Target Type Mutations
  // useEffect(() => {
  //   if (!shipData.shipType) return;

  //   const fetchShipsByType = async () => {
  //     try {
  //       const res = await fetch(`${apiUrl}/dev/api/get-ships?type=${encodeURIComponent(shipData.shipType)}`);
  //       if (res.ok) {
  //         const data = await res.json();
  //         // Assuming your grabShipJsonSeed response envelope houses the payload array inside data or success property structures
  //         if (data.success && Array.isArray(data.ships)) {
  //           setShipsList(data.ships);
  //         } else if (Array.isArray(data)) {
  //           setShipsList(data);
  //         } else {
  //           setShipsList([]);
  //         }
  //       } else {
  //         setShipsList([]);
  //       }
  //     } catch (err) {
  //       console.error("Failed downloading live ship configuration registry items", err);
  //       setShipsList([]);
  //     }
  //     console.log(shipsList);
  //   };

  //   fetchShipsByType();
  // }, [apiUrl, shipData.shipType]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;

    const targetValue = 'checked' in e.target && type === 'checkbox' ? (e.target as HTMLInputElement).checked : value;
    const parsedValue = (type === 'number' || name === 'slotCount' || name === 'rarity') ? Number(targetValue) : targetValue;

    setShipData((prev: any) => {
      // 1. Create the baseline updated state object
      const updated = { ...prev, [name]: parsedValue };

      // AUTOMATIC HP CAP FILL: When shipType changes, calculate new maxBonusCapHP
      if (name === 'shipType' && typeof parsedValue === 'string') {
        updated.maxBonusCapHP = determineHPCap(parsedValue as ShipType);
      }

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
    });
  };

  // 3. Consolidated Variant Action Engine (Combines updates, removals, and structural toggles)
  type VariantAction =
    | { type: 'UPDATE'; index: number; field: keyof VariantProps; value: any }
    | { type: 'REMOVE'; index: number }
    | { type: 'TOGGLE_OVERRIDE'; index: number; overrideType: 'stats' | 'allowedEquipmentTypes' | 'equipment' | 'variantEvolutions' | 'customEvolutions' }
    | { type: 'TOGGLE_TIER'; index: number; tierIndex: number };

  const dispatchVariantAction = (action: VariantAction) => {
    setShipData((prev: any) => {
      if (action.type === 'REMOVE') {
        return { ...prev, variants: prev.variants.filter((_: any, idx: number) => idx !== action.index) };
      }

      const updatedVariants = prev.variants.map((v: VariantProps, idx: number) => {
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
    setStatusMsg('Compiling layout to UnifiedShipJsonClass target mapping...');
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
      const response = await fetch(`${apiUrl}/dev/api/write-ships`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cleanPayload)
      });
      console.log(response)
      if (response.ok) {
        setStatusMsg('✅ Configuration generated and written successfully.');
      } else {
        setStatusMsg('❌ Host pipeline rejected configuration data.');
      }
    } catch {
      setStatusMsg('❌ Local connection failure.');
    }
  };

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
      isBaseForm: ship.isBaseForm !== undefined ? ship.isBaseForm : true, // Add this line
      allowedEquipmentTypes: ship.allowedEquipmentTypes || [],
      defaultEquipmentSlots: ship.defaultEquipmentSlots || [],
      globalCustomEvolutions: ship.globalCustomEvolutions || [],
      tiers: (ship.tiers || []).map((t: any) => ({
        ...t,
        evolutionCosts: normalizeEvolutionCosts(t.evolutionCosts)
      }))
    });

    setStatusMsg(`Loaded ${ship.shipClass} into configuration form workspace.`);
  };
  const [searchVal, setSearchVal] = useState('');
  const [shipSearchTerm, setShipSearchTerm] = useState('');

  // For bypassing the type filter restriction
  const [showAllShipTypes, setShowAllShipTypes] = useState(false);

  // Debounce effect: Updates the filtered term 300ms after the user stops typing
  useEffect(() => {
    const handler = setTimeout(() => {
      setShipSearchTerm(searchVal);
    }, 300); // 300ms window

    return () => clearTimeout(handler);
  }, [searchVal]);


  const filteredShips = useMemo(() => {
    return shipsList.filter((ship: any) => {
      // 1. Handle Ship Type Filter (Enforced ONLY if showAllShipTypes is false AND shipData.shipType is not empty)
      if (!showAllShipTypes && shipData.shipType && shipData.shipType.trim() !== '') {
        if (ship.shipType !== shipData.shipType) {
          return false;
        }
      }

      // 2. Handle Search Filter (Applies to shipClass and nested variant names)
      const query = shipSearchTerm.trim().toLowerCase();
      if (!query) return true;

      const matchesShipClass = ship.shipClass?.toLowerCase().includes(query);
      const matchesVariants = Array.isArray(ship.variants) && ship.variants.some((variant: any) => {
        return variant.name?.toLowerCase().includes(query);
      });

      return matchesShipClass || matchesVariants;
    });
  }, [shipsList, shipData.shipType, shipSearchTerm, showAllShipTypes]);


  return (
    <div className={styles.shipClassCreatorPanelRoot}>
      <div className={styles.shipClassCreatorPanelHeader}>
        <h3 className={styles.shipClassCreatorPanelHeading}>⚙️ Ship Class Creator Panel</h3>

        {/* Header Action Matrix Row */}
        <div className={styles.shipClassCreatorPanelHeaderActions}>
          <button
            type="button"
            className={styles.shipClassCreatorPanelCreateBtn}
            onClick={handleCreateNewClass}
          >
            ➕ Create New Class
          </button>
          <label className={styles.shipClassCreatorPanelFilterLabel}>
            <span className={styles.shipClassCreatorPanelFilterText}>Filter Context:</span>
            <select
              name="shipType"
              value={shipData.shipType}
              onChange={handleInputChange}
              className={styles.shipClassCreatorPanelFilterSelect}
            >
              {schema.shipTypes.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </label>
        </div>
      </div>

      <div className={styles.shipClassCreatorPanelMainContainer}>
        {/* Left Side Repository Structural Output Block */}
        <div className={styles.shipClassCreatorPanelLeftPanel}>
          <h4 className={styles.shipClassCreatorPanelLeftHeading}>
            Existing Classes ({showAllShipTypes ? 'All Types' : shipData.shipType || 'None'})
          </h4>
          {/* Search Controls Row */}
          <div className={styles.equipmentCreatorControlsRow}>
            <input
              type="text"
              className={styles.equipmentCreatorSearchInput}
              placeholder="Search by item name or code..."
              value={searchVal}
              onChange={(e) => setSearchVal(e.target.value)}
            />
            <label className={styles.equipmentCreatorCheckboxLabel}>
              <input
                type="checkbox"
                checked={showAllShipTypes}
                onChange={(e) => setShowAllShipTypes(e.target.checked)}
              />
              <span>Show All</span>
            </label>
          </div>

          <div className={styles.shipClassCreatorPanelProfileList}>
            {filteredShips.length === 0 ? (
              <div className={styles.shipClassCreatorPanelEmptyProfile}>
                No profiles mapped under this class scope.
              </div>
            ) : (
              filteredShips.map((ship: any, index: number) => (
                <div
                  key={ship.shipClass ? `${ship.shipClass}-${index}` : index}
                  className={styles.shipClassCreatorPanelProfileCard}
                  onClick={() => handleLoadShipToWorkspace(ship)}
                >
                  <div className={styles.shipClassCreatorPanelProfileTitle}>
                    {ship.shipClass || 'Unnamed Class'}
                  </div>
                  <div className={styles.shipClassCreatorPanelProfileMeta}>
                    <span>🌍 Nationality: {ship.nationality || '??'}</span>
                    <span>Launch Year: {ship.launchYear || '??'}</span>
                    <span># of Variants: {Array.isArray(ship.variants) ? ship.variants.length : 0}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Core Submission Pipeline Form */}
        <form onSubmit={handleSubmit} className={styles.shipClassCreatorPanelPipelineForm}>
          <div className={styles.shipClassCreatorPanelInnerRow}>
            {/* Global Allowed Gear Categories Options Dashboard Component */}
            <div className={styles.shipClassCreatorPanelGearColumn}>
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
            <div className={styles.shipClassCreatorPanelCoreSettings}>
              <h2 className={styles.shipClassCreatorPanelSectionTitle}>
                Class Base Specifications
              </h2>

              {/* 1. Global Naming & Meta Parameters Grid */}
              <div className={styles.shipClassCreatorPanelMetaGrid}>
                <label className={styles.shipClassCreatorPanelFieldLabel}>
                  <span>Ship Class Naming:</span>
                  <input type="text" name="shipClass" value={shipData.shipClass} onChange={handleInputChange} required className={styles.shipClassCreatorPanelInput} />
                </label>
                <label className={styles.shipClassCreatorPanelFieldLabel} style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    name="isBaseForm"
                    checked={!!shipData.isBaseForm}
                    onChange={handleInputChange}
                  />
                  <span>Is Base Form Class?</span>
                </label>
                <label className={styles.shipClassCreatorPanelFieldLabel}>
                  <span>Ship Type:</span>
                  <select name="shipType" value={shipData.shipType} onChange={handleInputChange} className={styles.shipClassCreatorPanelSelect}>
                    {schema.shipTypes.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </label>

                <label className={styles.shipClassCreatorPanelFieldLabel}>
                  <span>Nationality:</span>
                  <select name="nationality" value={shipData.nationality} onChange={handleInputChange} className={styles.shipClassCreatorPanelSelect}>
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

              <div className={styles.shipClassCreatorPanelMatrixFlex}>
                {/* 3. Componentized Base Stats Layout Matrix */}
                <BaseStatsMatrix
                  stats={shipData}
                  title="Base Class Stats (Level 1 / Cap Limit)"
                  allowHpCapEdit={true}
                  onChange={(name, value) => {
                    handleInputChange({ target: { name, value, type: 'number' } } as any);
                  }
                  }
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
                schema={schema}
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
            handleVariantChange={(idx, field, val) => dispatchVariantAction({ type: 'UPDATE', index: idx, field: field as keyof VariantProps, value: val })}
            handleRemoveVariant={(idx) => dispatchVariantAction({ type: 'REMOVE', index: idx })}
            toggleVariantDisabledTier={(idx, tierIdx) => dispatchVariantAction({ type: 'TOGGLE_TIER', index: idx, tierIndex: tierIdx })}
            toggleVariantOverrideType={(idx, oType) => dispatchVariantAction({ type: 'TOGGLE_OVERRIDE', index: idx, overrideType: oType })}
          />

          {/* Footer Submissions Panel */}
          <div className={styles.shipClassCreatorPanelFooter}>
            <span className={styles.shipClassCreatorPanelStatus}>{statusMsg}</span>
            <button type="submit" className={styles.shipClassCreatorPanelSubmitButton}>
              Assemble & Write Unified Class configuration
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}