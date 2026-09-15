
export const CORE_RESOURCES = ["fuel", "ammo", "steel", "bauxite", "rare_earths"] as const;

export type CoreResources = typeof CORE_RESOURCES[number];

export const SECONDARY_CORE_RESOURCES = [
  "instant_repair",
  "instant_construction",
  "development_material",
  "improvement_material",
] as const;
export type SecondaryCoreResources = typeof SECONDARY_CORE_RESOURCES[number];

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


export const allResourceTypes = [
  ...CORE_RESOURCES, 
  ...SECONDARY_CORE_RESOURCES,
  ...OTHER_RESOURCES
] as const;

export const MASTER_RESOURCE =[
  ...CORE_RESOURCES,
  ...SECONDARY_CORE_RESOURCES,
]

export type AllResourceTypes = typeof allResourceTypes[number];

export type MasterResourceTypes = typeof MASTER_RESOURCE[number]

export const INVENTORY_RESOURCES = [
  ...SECONDARY_CORE_RESOURCES,
  ...OTHER_RESOURCES]