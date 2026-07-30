import type { 
  CustomEvolutionDefinition, 
  ClassTierDefinition, 
  JsonEvolutionCost, 
  StatBlock 
} from '@deephorizon/shared';
import type { VariantProps } from './types';

export const BASE_STATS = ['hp', 'firepower', 'torpedo', 'aa', 'armor', 'evasion', 'asw', 'los', 'luck'] as const;
export const CAP_STATS = ['capFirepower', 'capTorpedo', 'capAA', 'capArmor', 'capEvasion', 'capASW', 'capLOS', 'capLuck'] as const;

/** Checks if RawEvolutionCosts contains any active/non-zero entries */
export function hasEvolutionCosts(costs?: JsonEvolutionCost): boolean {
  if (!costs || !Array.isArray(costs)) return false;
  return costs.some(costObj => Object.values(costObj).some(val => val !== undefined && Number(val) > 0));
}

/** Formats cost array into a readable display string */
export function formatEvolutionCosts(costs?: JsonEvolutionCost): string {
  if (!costs || !Array.isArray(costs) || costs.length === 0) return 'Free';
  
  const formatted = costs.flatMap(costObj => 
    Object.entries(costObj)
      .filter(([_, amount]) => amount !== undefined && Number(amount) > 0)
      .map(([resourceType, amount]) => `${amount} ${resourceType}`)
  );

  return formatted.length > 0 ? formatted.join(', ') : 'Free';
}

// /** Maps CustomEvolutionDefinition schemas into UI layout expectations (ClassTierDefinition) */
// export function mapToUIAdapter(customEvo: CustomEvolutionDefinition, tIdx: number, baselineYear: number): ClassTierDefinition {
//   return {
//     tierIndex: customEvo.tierIndex ?? (tIdx + 1),
//     requiredShipLevel: customEvo.requiredShipLevel ?? ((tIdx + 1) * 10),
//     launchYearFallback: baselineYear,
//     evolutionCosts: hasEvolutionCosts(customEvo.evolutionCosts)
//       ? customEvo.evolutionCosts!
//       : { fuel: 100, ammo: 100 },
//     statOverrides: {
//       ...(customEvo.statOverrides || {}),
//       launchYear: customEvo.toLaunchYear ?? baselineYear,
//     },
//     defaultEquipmentSlots: customEvo.defaultEquipmentSlots,
//     suffix: customEvo.toSuffix || 'Refit',
//     allowedEquipmentTypes: customEvo.allowedEquipmentTypes
//   };
// }

// /** Sanitizes and enforces structural type purity on updated tier states */
// export function createSterileEvo(
//   updatedTier: any, 
//   customEvo: CustomEvolutionDefinition, 
//   fallbackYear: number
// ): CustomEvolutionDefinition {
//   const { launchYear, ...cleanStatOverrides } = updatedTier.statOverrides || {};

//   const sterileEvo: CustomEvolutionDefinition = {
//     tierIndex: updatedTier.tierIndex,
//     requiredShipLevel: updatedTier.requiredShipLevel,
    
//     evolutionCosts: hasEvolutionCosts(updatedTier.evolutionCosts)
//       ? updatedTier.evolutionCosts
//       : (hasEvolutionCosts(customEvo.evolutionCosts) ? customEvo.evolutionCosts : undefined),

//     statOverrides: Object.keys(cleanStatOverrides).length 
//       ? (cleanStatOverrides as Record<string, number>) 
//       : (updatedTier.statOverrides || {}),
//     defaultEquipmentSlots: updatedTier.defaultEquipmentSlots,
//     allowedEquipmentTypes: updatedTier.allowedEquipmentTypes !== undefined 
//       ? updatedTier.allowedEquipmentTypes 
//       : (customEvo.allowedEquipmentTypes || undefined),

//     comment: customEvo.comment,
//     toClassName: customEvo.toClassName,
//     toVariantName: customEvo.toVariantName,

//     toSuffix: updatedTier.suffix || undefined,
//     toLaunchYear: launchYear !== undefined ? Number(launchYear) : fallbackYear
//   };

//   delete (sterileEvo as any).suffix;
//   delete (sterileEvo as any).launchYear;

//   return sterileEvo;
// }

/** Computes starting stat overrides for a newly appended variant progression tier.
 *  Only returns keys where a true stat delta exists.
 */
export function calculateNewTierStatOverrides(
  variant: VariantProps, 
  shipData: any, 
  nextTierIndex: number
): Record<string, number> | undefined {
  const defaultStatOverrides: Record<string, number> = {};
  const matchingBaseTier = (shipData.tiers || []).find((t: any) => t.tierIndex === nextTierIndex);
  const allStatKeys = [...BASE_STATS, ...CAP_STATS];

  allStatKeys.forEach(stat => {
    const statKey = stat as keyof typeof shipData;
    const overrideKey = stat as keyof StatBlock;

    const classCoreValue = Number(shipData?.[statKey] || 0);
    const variantOverrideValue = variant.statOverrides?.[overrideKey];

    // 1. Variant deviation from base class
    const variantDelta = variantOverrideValue !== undefined 
      ? Number(variantOverrideValue) - classCoreValue 
      : 0;

    // 2. Target for this specific base tier
    const baseTierTarget = matchingBaseTier?.statOverrides?.[overrideKey];
    // 3. ONLY add to overrides if there is a variant delta OR the base tier had a specific override
    if (variantDelta !== 0 || baseTierTarget !== undefined) {
      const targetBase = baseTierTarget !== undefined ? Number(baseTierTarget) : classCoreValue;
      defaultStatOverrides[stat] = targetBase + variantDelta;
    }
  });

  return Object.keys(defaultStatOverrides).length > 0 ? defaultStatOverrides : undefined;
}

/** Prepares sanitized baseline and current override dictionaries for BaseStatsMatrix */
export function getSanitizedStatMatrix(variant: VariantProps, shipData: any) {
  const sanitizedBaseline: Record<string, number> = {};
  const currentOverrides: Record<string, number> = {};
  const allStats = [...BASE_STATS, ...CAP_STATS];

  allStats.forEach(stat => {
    const rawVal = shipData?.[stat];
    sanitizedBaseline[stat] = rawVal !== undefined && !isNaN(Number(rawVal)) ? Number(rawVal) : 0;

    const overrideVal = variant.statOverrides?.[stat];
    currentOverrides[stat] = overrideVal !== undefined && !isNaN(Number(overrideVal))
      ? Number(overrideVal)
      : sanitizedBaseline[stat];
  });

  return { sanitizedBaseline, currentOverrides };
}