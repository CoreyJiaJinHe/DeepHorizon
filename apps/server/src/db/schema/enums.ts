import {
    pgEnum,
} from "drizzle-orm/pg-core";

import {NATIONALITY, STAT_KEY} from '@deephorizon/shared'

export const nationalityEnum = pgEnum("ship_nationality", NATIONALITY)
export const shipStatEnum = pgEnum("ship_stats", STAT_KEY);
import {
    SHIP_RANGE,
    SHIP_SPEED,
    SHIP_TEMPLATE_TYPE,
    SHIP_TYPE,
} 
    from "@deephorizon/shared"

export const templateTypeEnum = pgEnum("template_type", SHIP_TEMPLATE_TYPE);

export const shipTypeEnum = pgEnum("ship_type", SHIP_TYPE);

export const shipSpeedEnum = pgEnum("ship_speed", SHIP_SPEED);

export const shipRangeEnum = pgEnum("ship_range", SHIP_RANGE);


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

export type ResourceTypeEnum = (typeof allResourceTypes.enumValues)[number];

import {EQUIPMENT_SPEED, EQUIPMENT_RANGE, EQUIPMENT_BEHAVIOR_KEY, EQUIPMENT_TAG} from '@deephorizon/shared'

// Categorical stats
export const equipmentSpeedEnum = pgEnum("equipment_speed", EQUIPMENT_SPEED);

export const equipmentRangeEnum = pgEnum("equipment_range", EQUIPMENT_RANGE);

// Numeric stat keys (create rows only for stats the item actually has)
export const equipmentStatKeyEnum = pgEnum("equipment_stat_key", STAT_KEY);

import {StatKey} from "@deephorizon/shared"

// Shared mechanic hook for unique gameplay behavior.
// Multiple items can map to the same behavior key.
export const equipmentBehaviorKeyEnum = pgEnum("equipment_behavior_key", EQUIPMENT_BEHAVIOR_KEY);

// Broad classification tags used by filters and composition checks.
export const equipmentTagEnum = pgEnum("equipment_tag", EQUIPMENT_TAG);


import {FACILITY_TYPE_KEY} from '@deephorizon/shared'

export const facilityTypeEnum= pgEnum("facility_type", FACILITY_TYPE_KEY)

