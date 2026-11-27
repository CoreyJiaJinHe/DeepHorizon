import { SPEED_OPTIONS, RANGE_OPTIONS, BASE_STAT_KEYS, type PlayerRosterEntry, STAT_CURRENT_KEY, EQUIPMENT_STAT_KEYS, DisplayStatKey, StatsMap } from '../index';
export interface CalculatedShipStats {
  effectiveStats: Record<string, number>;
  effectiveSpeed: string | number | undefined;
  effectiveRange: string | number | undefined;
  equipmentBonuses: Record<string, number>;
}

// Rank helper: returns array index as rank (-1 if null/undefined/not found)
const getRank = <T extends string>(
  value: string | null | undefined,
  options: readonly T[]
): number => {
  return value ? options.indexOf(value as T) : -1;
};

const roundStat = (val: number): number => Math.round(val * 100) / 100;

/**
 * Pure calculation function for ship stats and equipment modifiers.
 * Safe to call on backend services, Node.js workers, or frontend utilities.
 */
export const calculateEffectiveShipStats = (
  shipData: PlayerRosterEntry | null | undefined
): CalculatedShipStats => {
  const equipmentBonuses: Record<string, number> = {};

  if (!shipData) {
    return {
      effectiveStats: {},
      effectiveSpeed: undefined,
      effectiveRange: undefined,
      equipmentBonuses: {},
    };
  }

  // 1. Initialize with base ship stats
  let highestSpeed = shipData.speed;
  let highestSpeedRank = getRank(shipData.speed, SPEED_OPTIONS);

  let highestRange = shipData.range;
  let highestRangeRank = getRank(shipData.range, RANGE_OPTIONS);

  if (shipData.equipment) {
    shipData.equipment.forEach((slot) => {
      if (!slot.template) return;

      const template = slot.template;
      const upgradeLevel = slot.upgradeLevel ?? 0;

      // 2. Check for Speed Upgrade
      if (template.speed) {
        const itemSpeedRank = getRank(template.speed, SPEED_OPTIONS);
        if (itemSpeedRank > highestSpeedRank) {
          highestSpeedRank = itemSpeedRank;
          highestSpeed = template.speed;
        }
      }

      // 3. Check for Range Upgrade
      if (template.range) {
        const itemRangeRank = getRank(template.range, RANGE_OPTIONS);
        if (itemRangeRank > highestRangeRank) {
          highestRangeRank = itemRangeRank;
          highestRange = template.range;
        }
      }

      // 4. Base Stats + Upgrade Scaling
      if (template.baseStats) {
        Object.entries(template.baseStats).forEach(([statKey, baseVal]) => {
          if (typeof baseVal !== 'number') return;
          const scaledVal =
            baseVal +
            baseVal * upgradeLevel * (template.statMultiplierPerLevel ?? 0);
          equipmentBonuses[statKey] =
            (equipmentBonuses[statKey] || 0) + scaledVal;
        });
      }

      // 5. Stat Milestones
      if (Array.isArray(template.statMilestones)) {
        template.statMilestones.forEach((milestone: any) => {
          const reqLevel = milestone.level ?? milestone.requiredLevel ?? 0;
          if (upgradeLevel >= reqLevel) {
            const bonusMap = milestone.stats || milestone.bonusStats || {};
            Object.entries(bonusMap).forEach(([statKey, bonusVal]) => {
              if (typeof bonusVal === 'number') {
                equipmentBonuses[statKey] =
                  (equipmentBonuses[statKey] || 0) + bonusVal;
              }
            });
          }
        });
      }
    });
  }

  // 6. Calculate Effective Stats using shipData's property keys
  const combinedStats: Record<string, number> = {};

  BASE_STAT_KEYS.forEach((baseKey) => {
    if (baseKey === 'hp') return;

    const currentStatKey = STAT_CURRENT_KEY[baseKey];
    const shipBaseVal =
      (shipData[currentStatKey as keyof PlayerRosterEntry] as number) ?? 0;
    const bonusVal = equipmentBonuses[baseKey] ?? 0;

    combinedStats[currentStatKey] = roundStat(shipBaseVal + bonusVal);
  });

  // shipData.maxHp holds pre-equipment max HP (base * limitBreak scaling + bonusCapHP)
  const baseMaxHp = shipData.maxHp ?? 0;
  const hpEquipBonus = equipmentBonuses['maxHp'] ?? equipmentBonuses['hp'] ?? 0;
  const effectiveMaxHp = roundStat(baseMaxHp + hpEquipBonus);

  // If the ship was at full pre-equipment HP, match the new effectiveMaxHp;
  // otherwise clamp stored currentHp within [0, effectiveMaxHp] (keeping >= 1 if alive).
  const rawCurrentHp = shipData.currentHp ?? 0;
  const effectiveCurrentHp =
    rawCurrentHp <= 0
      ? 0
      : rawCurrentHp >= baseMaxHp
        ? effectiveMaxHp
        : Math.max(1, Math.min(effectiveMaxHp, rawCurrentHp));

  combinedStats['effectiveMaxHp'] = effectiveMaxHp;
  combinedStats['currentHp'] = effectiveCurrentHp;

  // Include all equipment-only stats so radar/stat consumers see every EQUIPMENT_STAT_KEYS entry
  EQUIPMENT_STAT_KEYS.forEach((equipKey) => {
    combinedStats[equipKey] = roundStat(equipmentBonuses[equipKey] ?? 0);
  });

  return {
    effectiveStats: combinedStats,
    effectiveSpeed: highestSpeed,
    effectiveRange: highestRange,
    equipmentBonuses,
  };
};

//Takes an array of the above data object and extracts the stats into a single array.
//Excludes equipment bonuses which 
export const buildFleetRadarStats = (
  slotStatsList: ReadonlyArray<CalculatedShipStats | null | undefined>
): StatsMap => {
  const totals: Record<string, number> = {};

  for (const slotStats of slotStatsList) {
    if (!slotStats) continue;
    const { effectiveStats } = slotStats;

    if (typeof effectiveStats.effectiveMaxHp === 'number') {
      totals.hp = (totals.hp ?? 0) + effectiveStats.effectiveMaxHp;
    }

    for (const baseKey of BASE_STAT_KEYS) {
      if (baseKey === 'hp') continue;
      const currentKey = STAT_CURRENT_KEY[baseKey];
      const val = effectiveStats[currentKey];
      if (typeof val === 'number') {
        totals[baseKey] = (totals.hp ?? 0) - (totals.hp ?? 0) + (totals[baseKey] ?? 0) + val;
      }
    }

    for (const equipKey of EQUIPMENT_STAT_KEYS) {
      const val = effectiveStats[equipKey];
      if (typeof val === 'number') {
        totals[equipKey] = (totals[equipKey] ?? 0) + val;
      }
    }
  }

  const result: StatsMap = {};
  (Object.keys(totals) as DisplayStatKey[]).forEach((key) => {
    result[key] = roundStat(totals[key]);
  });

  return result;
};