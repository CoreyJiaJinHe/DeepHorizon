// constants.ts
export const STAT_FIELDS_MATRIX = [
  { baseKey: 'firepower', capKey: 'capFirepower', label: 'Firepower' },
  { baseKey: 'torpedo', capKey: 'capTorpedo', label: 'Torpedo' },
  { baseKey: 'aa', capKey: 'capAA', label: 'Anti-Air' },
  { baseKey: 'armor', capKey: 'capArmor', label: 'Armor Plate' },
  { baseKey: 'evasion', capKey: 'capEvasion', label: 'Evasion' },
  { baseKey: 'asw', capKey: 'capASW', label: 'Anti-Sub' },
  { baseKey: 'los', capKey: 'capLOS', label: 'Scout/LOS' },
  { baseKey: 'luck', capKey: 'capLuck', label: 'Luck Roll' }
] as const;