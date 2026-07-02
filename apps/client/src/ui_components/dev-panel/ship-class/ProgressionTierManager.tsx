import { ProgressionTierCard, } from './ProgressionTierCard';
import { type ClassTierDefinition } from "../types"

interface ProgressionTierManagerProps {
  tiers: ClassTierDefinition[];
  fallbackSlotCount: number;
  title?: string;
  shipData: Record<string, any>;
  schema: {
    resourceTypes: string[];
    equipmentTypes: string[];
    equipmentTemplates: { code: string; type: string }[];
    speeds: string[];
    ranges: string[];
  };
  onChange: (updatedTiers: ClassTierDefinition[]) => void;
}

export function ProgressionTierManager({
  tiers = [],
  fallbackSlotCount,
  title = "🛠️ Class-Wide Standard Evolution Tiers (Applies to all unless overridden)",
  shipData,
  schema,
  onChange
}: ProgressionTierManagerProps) {

  //console.log(shipData)
  const handleAddTier = () => {
    // If no tiers exist, the next upgrade target is Tier 2 (since Tier 1 is the base)
    const maxTier = Math.max(...tiers.map(t => t.tierIndex), 1);
    const nextTierIndex = maxTier + 1;

    const baseStats = ['hp', 'firepower', 'torpedo', 'aa', 'armor', 'evasion', 'asw', 'los', 'luck'];
    const capStats = ['capFirepower', 'capTorpedo', 'capAA', 'capArmor', 'capEvasion', 'capASW', 'capLOS', 'capLuck'];

    // Find the immediate previous tier if it exists
    // We sort them just in case they aren't ordered sequentially in state
    const sortedTiers = [...tiers].sort((a, b) => a.tierIndex - b.tierIndex);
    const previousTier = sortedTiers[sortedTiers.length - 1];

    const defaultStatOverrides: Record<string, number> = {};

    // Hydrate runtime defaults
    baseStats.forEach(stat => {
      // Check if the previous tier has an override; if not, fall back to base shipData
      const baselineValue = previousTier?.statOverrides?.[stat] !== undefined
        ? Number(previousTier.statOverrides[stat])
        : Number(shipData?.[stat] || 0);

      defaultStatOverrides[stat] = baselineValue > 0 ? baselineValue + 2 : 0;
    });

    capStats.forEach(cap => {
      // Check if the previous tier has a cap override; if not, fall back to base shipData
      const baselineCapValue = previousTier?.statOverrides?.[cap] !== undefined
        ? Number(previousTier.statOverrides[cap])
        : Number(shipData?.[cap] || 0);

      defaultStatOverrides[cap] = baselineCapValue > 0 ? baselineCapValue + 4 : 0;
    });

    const newTier: ClassTierDefinition = {
      tierIndex: nextTierIndex,
      requiredShipLevel: nextTierIndex * 10,
      suffix: 'Refit',
      evolutionCosts: [
        { resourceType: 'fuel', amount: 100 * (maxTier + 1) },
        { resourceType: 'ammo', amount: 100 * (maxTier + 1) }
      ],
      statOverrides: defaultStatOverrides,
      // CRITICAL UPDATE: Always initialize as undefined.
      // This forces the ProgressionTierCard to treat inheritance as TRUE and hide the configuration manager on mount.
      allowedEquipmentTypes: undefined
    };
    // console.log("This is the Tier Data")
    // console.log (newTier)
    onChange([...tiers, newTier]);
  };

  const handleUpdateTier = (index: number, updatedTier: ClassTierDefinition) => {
    const updated = [...tiers];
    updated[index] = updatedTier;
    onChange(updated);
  };

  const handleRemoveTier = (tierIndex: number) => {
    onChange(tiers.filter(t => t.tierIndex !== tierIndex));
  };

  const maxActiveTier = Math.max(...tiers.map(e => e.tierIndex), 0);

  return (
    <div style={{ marginTop: '25px', background: '#20202e', padding: '15px', borderRadius: '4px', border: '1px dashed #4a5568', width: '100%', boxSizing: 'border-box' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
        <span style={{ fontSize: '13px', color: '#ecc94b', fontWeight: 'bold' }}>{title}</span>
        <button
          type="button"
          onClick={handleAddTier}
          style={{ background: '#3182ce', border: 'none', color: '#fff', padding: '6px 12px', fontSize: '11px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}
        >
          + Add Progression Tier
        </button>
      </div>

      {tiers.map((tier, tIdx) => (
        <ProgressionTierCard
          key={`tier-${tier.tierIndex}`}
          tier={tier}
          tIdx={tIdx}
          fallbackSlotCount={fallbackSlotCount}
          isBlockedByLaterTier={tier.tierIndex < maxActiveTier}
          shipData={shipData}
          schema={schema}
          onUpdateTier={(updated) => handleUpdateTier(tIdx, updated)}
          onRemoveTier={() => handleRemoveTier(tier.tierIndex)}
        />
      ))}
    </div>
  );
}