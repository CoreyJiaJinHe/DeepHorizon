import { z } from "zod";

export const healthResponseSchema = z.object({
  ok: z.literal(true),
  service: z.string(),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;

export const fleetPlaceholderSchema = z.object({
  id: z.string(),
  name: z.string(),
  shipCount: z.number().int().nonnegative(),
  status: z.enum(["idle", "sortie", "expedition"]),
});

export const fleetPlaceholderListSchema = z.object({
  fleets: z.array(fleetPlaceholderSchema),
});

export type FleetPlaceholder = z.infer<typeof fleetPlaceholderSchema>;
export type FleetPlaceholderList = z.infer<typeof fleetPlaceholderListSchema>;

export const STAT_FIELDS_MATRIX = [
  { baseKey: 'hp', capKey: 'capHP', label: 'HP' },
  { baseKey: 'firepower', capKey: 'capFirepower', label: 'Firepower' },
  { baseKey: 'torpedo', capKey: 'capTorpedo', label: 'Torpedo' },
  { baseKey: 'aa', capKey: 'capAA', label: 'Anti-Air' },
  { baseKey: 'armor', capKey: 'capArmor', label: 'Armor Plate' },
  { baseKey: 'evasion', capKey: 'capEvasion', label: 'Evasion' },
  { baseKey: 'asw', capKey: 'capASW', label: 'Anti-Sub' },
  { baseKey: 'los', capKey: 'capLOS', label: 'Scout/LOS' },
  { baseKey: 'luck', capKey: 'capLuck', label: 'Luck Roll' }
] as const;




