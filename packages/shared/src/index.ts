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
  { baseKey: 'firepower', capKey: 'capFirepower', label: 'Firepower' },
  { baseKey: 'torpedo', capKey: 'capTorpedo', label: 'Torpedo' },
  { baseKey: 'aa', capKey: 'capAA', label: 'Anti-Air' },
  { baseKey: 'armor', capKey: 'capArmor', label: 'Armor Plate' },
  { baseKey: 'evasion', capKey: 'capEvasion', label: 'Evasion' },
  { baseKey: 'asw', capKey: 'capASW', label: 'Anti-Sub' },
  { baseKey: 'los', capKey: 'capLOS', label: 'Scout/LOS' },
  { baseKey: 'luck', capKey: 'capLuck', label: 'Luck Roll' }
] as const;








export const CORE_RESOURCES = ["fuel", "ammo", "steel", "bauxite", "rare_earths"] as const;

export const SECONDARY_CORE_RESOURCES = [
  "instant_repair",
  "instant_construction",
  "development_material",
  "improvement_material",
] as const;

export const OTHER_RESOURCES = [
  "medals",
  "advanced_material",
  "premium_material",
  "blueprints",
  "action_report",
  "skilled_crew",
  "skilled_air_crew",
  "skilled_engineer",
  "catapult",
  "prototype_gun_equipment",
  "advanced_gun_material",
  "prototype_aviation_equipment",
  "advanced_aviation_material",
  "prototype_engine",
  "advanced_engine_material",
  "prototype_rocket",
  "advanced_rocket_material",
  "prototype_armaments",
  "advanced_armament_material",
  "hangar_expansion_material",
  "slot_expansion_material",
] as const;