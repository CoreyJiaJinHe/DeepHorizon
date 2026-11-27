import {
    pgEnum,
} from "drizzle-orm/pg-core";

import {NATIONALITY, BASE_STAT_KEYS, STAT_KEY} from '@deephorizon/shared'

export const nationalityEnum = pgEnum("ship_nationality", NATIONALITY)
export const shipStatEnum = pgEnum("ship_stats", BASE_STAT_KEYS );
import {
    RANGE_OPTIONS, 
    SPEED_OPTIONS,
    SHIP_TEMPLATE_TYPE,
    SHIP_TYPE,
} 
    from "@deephorizon/shared"

export const templateTypeEnum = pgEnum("template_type", SHIP_TEMPLATE_TYPE);

export const shipTypeEnum = pgEnum("ship_type", SHIP_TYPE);

export const shipSpeedEnum = pgEnum("ship_speed", SPEED_OPTIONS);
export const shipRangeEnum = pgEnum("ship_range", RANGE_OPTIONS);


import { CORE_RESOURCES, SECONDARY_CORE_RESOURCES, OTHER_RESOURCES } from "@deephorizon/shared"

export const coreResourceTypes=pgEnum('core_resource_types',CORE_RESOURCES)

export const secondaryCoreResourceTypes = pgEnum(
  "secondary_core_resource_types",
  SECONDARY_CORE_RESOURCES
);

export const allResourceTypes = pgEnum("all_resource_types", [
  ...CORE_RESOURCES, 
  ...SECONDARY_CORE_RESOURCES, 
  ...OTHER_RESOURCES
]);


import {EXERCISE_SETTING_KEYS} from '@deephorizon/shared'

export const exerciseTypeEnum = pgEnum("exercise_types", EXERCISE_SETTING_KEYS)

export type ResourceTypeEnum = (typeof allResourceTypes.enumValues)[number];

import {EQUIPMENT_BEHAVIOR_KEY, EQUIPMENT_TAG, EQUIPMENT_STAT_COMBINED_KEYS} from '@deephorizon/shared'

// Categorical stats
export const equipmentSpeedEnum = pgEnum("equipment_speed", SPEED_OPTIONS);
export const equipmentRangeEnum = pgEnum("equipment_range", RANGE_OPTIONS);

// Numeric stat keys (create rows only for stats the item actually has)
export const equipmentStatKeyEnum = pgEnum("equipment_stat_key", EQUIPMENT_STAT_COMBINED_KEYS);

// Shared mechanic hook for unique gameplay behavior.
// Multiple items can map to the same behavior key.
export const equipmentBehaviorKeyEnum = pgEnum("equipment_behavior_key", EQUIPMENT_BEHAVIOR_KEY);

// Broad classification tags used by filters and composition checks.
export const equipmentTagEnum = pgEnum("equipment_tag", EQUIPMENT_TAG);


import {FACILITY_TYPE_KEY} from '@deephorizon/shared'

export const facilityTypeEnum= pgEnum("facility_type", FACILITY_TYPE_KEY)

import {WORLD_NODE_TYPES, WORLD_STAGE_TYPES, WORLD_ROUTE_CONDITION_TYPES} from '@deephorizon/shared'

export const worldNodeType = pgEnum("world_node_type", WORLD_NODE_TYPES);
export const worldStageType = pgEnum("world_stage_type", WORLD_STAGE_TYPES);
export const worldRouteConditionType = pgEnum("world_route_condition_type", WORLD_ROUTE_CONDITION_TYPES);
