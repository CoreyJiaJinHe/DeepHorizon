CREATE TYPE "public"."equipment_behavior_key" AS ENUM('none', 'jet_plane', 'opening_torpedo', 'night_carrier_capable');--> statement-breakpoint
CREATE TYPE "public"."equipment_range" AS ENUM('short', 'medium', 'long', 'very_long');--> statement-breakpoint
CREATE TYPE "public"."equipment_speed" AS ENUM('fastest', 'fast', 'slow', 'slowest');--> statement-breakpoint
CREATE TYPE "public"."equipment_stat_key" AS ENUM('firepower', 'torpedo', 'aa', 'armor', 'evasion', 'asw', 'los', 'luck');--> statement-breakpoint
CREATE TYPE "public"."equipment_tag" AS ENUM('airborne', 'anti_sub', 'radar', 'recon', 'fighter', 'bomber', 'torpedo', 'main_gun', 'secondary_gun', 'aa_gun', 'landing_craft', 'auxiliary', 'drum', 'special_ammo', 'other');--> statement-breakpoint
CREATE TYPE "public"."expedition_run_status" AS ENUM('running', 'completed', 'claimed', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."expedition_stat_key" AS ENUM('firepower', 'torpedo', 'aa', 'armor', 'evasion', 'asw', 'los', 'luck');--> statement-breakpoint
CREATE TYPE "public"."account_cap_type" AS ENUM('shipgirl', 'equipment');--> statement-breakpoint
CREATE TYPE "public"."base_upgrade_category" AS ENUM('resource_cap', 'passive_regen', 'account_cap');--> statement-breakpoint
CREATE TYPE "public"."resource_types" AS ENUM('fuel', 'ammo', 'steel', 'bauxite', 'instant_repair', 'instant_construction', 'development_material', 'improvement_material', 'medals', 'advanced_material', 'premium_material', 'blueprints', 'skilled_crew', 'catapult', 'prototype_gun_equipment', 'prototype_aerial_equipment', 'prototype_engine', 'prototype_rocket', 'prototype_armaments');--> statement-breakpoint
CREATE TYPE "public"."repair_run_status" AS ENUM('running', 'completed', 'claimed', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."ship_class" AS ENUM('coastal', 'destroyer', 'light_cruiser', 'heavy_cruiser', 'aircraft_carrier', 'battleship', 'auxiliary');--> statement-breakpoint
CREATE TYPE "public"."ship_range" AS ENUM('short', 'medium', 'long', 'very_long');--> statement-breakpoint
CREATE TYPE "public"."ship_speed" AS ENUM('fastest', 'fast', 'slow', 'slowest');--> statement-breakpoint
CREATE TYPE "public"."ship_stat_key" AS ENUM('firepower', 'torpedo', 'aa', 'armor', 'evasion', 'asw', 'los', 'luck');--> statement-breakpoint
CREATE TYPE "public"."world_node_type" AS ENUM('start', 'normal', 'boss', 'dead_end');--> statement-breakpoint
CREATE TYPE "public"."world_route_condition_type" AS ENUM('composition', 'line_of_sight');--> statement-breakpoint
CREATE TYPE "public"."world_stage_type" AS ENUM('normal', 'special');--> statement-breakpoint
CREATE TABLE "audit_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer,
	"action" text NOT NULL,
	"source" text NOT NULL,
	"entity_type" text,
	"entity_id" text,
	"idempotency_key" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fleet_members" (
	"id" serial PRIMARY KEY NOT NULL,
	"fleet_id" integer NOT NULL,
	"roster_entry_id" integer NOT NULL,
	"slot_index" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fleet_members_slot_index_bounds_chk" CHECK ("fleet_members"."slot_index" between 0 and 5)
);
--> statement-breakpoint
CREATE TABLE "fleets" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"name" text NOT NULL,
	"is_locked" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "equipment_template_stats" (
	"equipment_template_id" integer NOT NULL,
	"stat_key" "equipment_stat_key" NOT NULL,
	"stat_value" integer NOT NULL,
	CONSTRAINT "equipment_template_stats_equipment_template_id_stat_key_pk" PRIMARY KEY("equipment_template_id","stat_key")
);
--> statement-breakpoint
CREATE TABLE "equipment_template_tags" (
	"equipment_template_id" integer NOT NULL,
	"tag" "equipment_tag" NOT NULL,
	CONSTRAINT "equipment_template_tags_equipment_template_id_tag_pk" PRIMARY KEY("equipment_template_id","tag")
);
--> statement-breakpoint
CREATE TABLE "equipment_template_upgrade_stats" (
	"equipment_template_id" integer NOT NULL,
	"upgrade_level" integer NOT NULL,
	"stat_key" "equipment_stat_key" NOT NULL,
	"stat_delta" integer NOT NULL,
	CONSTRAINT "equipment_template_upgrade_stats_equipment_template_id_upgrade_level_stat_key_pk" PRIMARY KEY("equipment_template_id","upgrade_level","stat_key"),
	CONSTRAINT "equipment_template_upgrade_stats_level_bounds_chk" CHECK ("equipment_template_upgrade_stats"."upgrade_level" between 0 and 10)
);
--> statement-breakpoint
CREATE TABLE "equipment_templates" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"type" text NOT NULL,
	"rarity" integer NOT NULL,
	"behavior_key" "equipment_behavior_key" DEFAULT 'none' NOT NULL,
	"speed" "equipment_speed",
	"range" "equipment_range",
	"max_upgrade_level" integer DEFAULT 10 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "equipment_templates_max_upgrade_level_bounds_chk" CHECK ("equipment_templates"."max_upgrade_level" between 0 and 10)
);
--> statement-breakpoint
CREATE TABLE "expedition_equipment_requirements" (
	"expedition_template_id" integer NOT NULL,
	"equipment_tag" "equipment_tag" NOT NULL,
	"minimum_count" integer NOT NULL,
	CONSTRAINT "expedition_equipment_requirements_expedition_template_id_equipment_tag_pk" PRIMARY KEY("expedition_template_id","equipment_tag"),
	CONSTRAINT "expedition_equipment_requirements_minimum_count_positive_chk" CHECK ("expedition_equipment_requirements"."minimum_count" > 0)
);
--> statement-breakpoint
CREATE TABLE "expedition_reward_modifiers" (
	"id" serial PRIMARY KEY NOT NULL,
	"expedition_template_id" integer NOT NULL,
	"trigger_equipment_tag" "equipment_tag" NOT NULL,
	"minimum_tag_count" integer NOT NULL,
	"resource_type" "resource_types",
	"bonus_percent_bps" integer NOT NULL,
	"max_bonus_percent_bps" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "expedition_reward_modifiers_minimum_tag_count_positive_chk" CHECK ("expedition_reward_modifiers"."minimum_tag_count" > 0),
	CONSTRAINT "expedition_reward_modifiers_bonus_percent_bps_non_negative_chk" CHECK ("expedition_reward_modifiers"."bonus_percent_bps" >= 0),
	CONSTRAINT "expedition_reward_modifiers_max_bonus_percent_bps_non_negative_chk" CHECK ("expedition_reward_modifiers"."max_bonus_percent_bps" is null or "expedition_reward_modifiers"."max_bonus_percent_bps" >= 0),
	CONSTRAINT "expedition_reward_modifiers_max_at_least_base_chk" CHECK ("expedition_reward_modifiers"."max_bonus_percent_bps" is null or "expedition_reward_modifiers"."max_bonus_percent_bps" >= "expedition_reward_modifiers"."bonus_percent_bps")
);
--> statement-breakpoint
CREATE TABLE "expedition_rewards" (
	"expedition_template_id" integer NOT NULL,
	"resource_type" "resource_types" NOT NULL,
	"base_amount" integer NOT NULL,
	CONSTRAINT "expedition_rewards_expedition_template_id_resource_type_pk" PRIMARY KEY("expedition_template_id","resource_type"),
	CONSTRAINT "expedition_rewards_amount_positive_chk" CHECK ("expedition_rewards"."base_amount" > 0)
);
--> statement-breakpoint
CREATE TABLE "expedition_ship_class_requirements" (
	"expedition_template_id" integer NOT NULL,
	"ship_class" "ship_class" NOT NULL,
	"minimum_count" integer NOT NULL,
	CONSTRAINT "expedition_ship_class_requirements_expedition_template_id_ship_class_pk" PRIMARY KEY("expedition_template_id","ship_class"),
	CONSTRAINT "expedition_ship_class_requirements_minimum_count_positive_chk" CHECK ("expedition_ship_class_requirements"."minimum_count" > 0)
);
--> statement-breakpoint
CREATE TABLE "expedition_stat_requirements" (
	"expedition_template_id" integer NOT NULL,
	"stat_key" "expedition_stat_key" NOT NULL,
	"minimum_value" integer NOT NULL,
	CONSTRAINT "expedition_stat_requirements_expedition_template_id_stat_key_pk" PRIMARY KEY("expedition_template_id","stat_key"),
	CONSTRAINT "expedition_stat_requirements_minimum_value_positive_chk" CHECK ("expedition_stat_requirements"."minimum_value" > 0)
);
--> statement-breakpoint
CREATE TABLE "expedition_templates" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"duration_minutes" integer NOT NULL,
	"min_fleet_size" integer DEFAULT 1 NOT NULL,
	"max_fleet_size" integer DEFAULT 6 NOT NULL,
	"fuel_cost" integer DEFAULT 0 NOT NULL,
	"ammo_cost" integer DEFAULT 0 NOT NULL,
	"is_special" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "expedition_templates_duration_positive_chk" CHECK ("expedition_templates"."duration_minutes" > 0),
	CONSTRAINT "expedition_templates_min_fleet_size_bounds_chk" CHECK ("expedition_templates"."min_fleet_size" between 1 and 6),
	CONSTRAINT "expedition_templates_max_fleet_size_bounds_chk" CHECK ("expedition_templates"."max_fleet_size" between 1 and 6),
	CONSTRAINT "expedition_templates_fleet_size_order_chk" CHECK ("expedition_templates"."min_fleet_size" <= "expedition_templates"."max_fleet_size"),
	CONSTRAINT "expedition_templates_fuel_cost_non_negative_chk" CHECK ("expedition_templates"."fuel_cost" >= 0),
	CONSTRAINT "expedition_templates_ammo_cost_non_negative_chk" CHECK ("expedition_templates"."ammo_cost" >= 0)
);
--> statement-breakpoint
CREATE TABLE "player_expedition_run_rewards" (
	"player_expedition_run_id" integer NOT NULL,
	"resource_type" "resource_types" NOT NULL,
	"base_amount" integer NOT NULL,
	"bonus_amount" integer DEFAULT 0 NOT NULL,
	"total_amount" integer NOT NULL,
	CONSTRAINT "player_expedition_run_rewards_player_expedition_run_id_resource_type_pk" PRIMARY KEY("player_expedition_run_id","resource_type"),
	CONSTRAINT "player_expedition_run_rewards_base_amount_positive_chk" CHECK ("player_expedition_run_rewards"."base_amount" > 0),
	CONSTRAINT "player_expedition_run_rewards_bonus_amount_non_negative_chk" CHECK ("player_expedition_run_rewards"."bonus_amount" >= 0),
	CONSTRAINT "player_expedition_run_rewards_total_amount_positive_chk" CHECK ("player_expedition_run_rewards"."total_amount" > 0),
	CONSTRAINT "player_expedition_run_rewards_total_formula_floor_chk" CHECK ("player_expedition_run_rewards"."total_amount" >= "player_expedition_run_rewards"."base_amount" + "player_expedition_run_rewards"."bonus_amount")
);
--> statement-breakpoint
CREATE TABLE "player_expedition_runs" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"fleet_id" integer NOT NULL,
	"expedition_template_id" integer NOT NULL,
	"status" "expedition_run_status" DEFAULT 'running' NOT NULL,
	"fuel_cost_snapshot" integer DEFAULT 0 NOT NULL,
	"ammo_cost_snapshot" integer DEFAULT 0 NOT NULL,
	"reward_bonus_snapshot_bps" integer DEFAULT 0 NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"completed_at" timestamp with time zone,
	"claimed_at" timestamp with time zone,
	"claim_idempotency_key" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "player_expedition_runs_fuel_cost_snapshot_non_negative_chk" CHECK ("player_expedition_runs"."fuel_cost_snapshot" >= 0),
	CONSTRAINT "player_expedition_runs_ammo_cost_snapshot_non_negative_chk" CHECK ("player_expedition_runs"."ammo_cost_snapshot" >= 0),
	CONSTRAINT "player_expedition_runs_reward_bonus_snapshot_bps_non_negative_chk" CHECK ("player_expedition_runs"."reward_bonus_snapshot_bps" >= 0),
	CONSTRAINT "player_expedition_runs_ends_after_start_chk" CHECK ("player_expedition_runs"."ends_at" > "player_expedition_runs"."started_at")
);
--> statement-breakpoint
CREATE TABLE "base_upgrade_template_costs" (
	"base_upgrade_template_id" integer NOT NULL,
	"resource_type" "resource_types" NOT NULL,
	"amount" integer NOT NULL,
	CONSTRAINT "base_upgrade_template_costs_base_upgrade_template_id_resource_type_pk" PRIMARY KEY("base_upgrade_template_id","resource_type"),
	CONSTRAINT "base_upgrade_template_costs_amount_positive_chk" CHECK ("base_upgrade_template_costs"."amount" > 0)
);
--> statement-breakpoint
CREATE TABLE "base_upgrade_templates" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"category" "base_upgrade_category" NOT NULL,
	"level" integer NOT NULL,
	"resource_type" "resource_types",
	"account_cap_type" "account_cap_type",
	"increase_amount" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "base_upgrade_templates_level_positive_chk" CHECK ("base_upgrade_templates"."level" > 0),
	CONSTRAINT "base_upgrade_templates_increase_positive_chk" CHECK ("base_upgrade_templates"."increase_amount" > 0),
	CONSTRAINT "base_upgrade_templates_category_target_shape_chk" CHECK ((
                ("base_upgrade_templates"."category" in ('resource_cap', 'passive_regen') and "base_upgrade_templates"."resource_type" is not null and "base_upgrade_templates"."account_cap_type" is null)
                or
                ("base_upgrade_templates"."category" = 'account_cap' and "base_upgrade_templates"."resource_type" is null and "base_upgrade_templates"."account_cap_type" is not null)
            ))
);
--> statement-breakpoint
CREATE TABLE "player_account_caps" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"shipgirl_cap_level" integer DEFAULT 1 NOT NULL,
	"shipgirl_cap_amount" integer DEFAULT 50 NOT NULL,
	"equipment_cap_level" integer DEFAULT 1 NOT NULL,
	"equipment_cap_amount" integer NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "player_account_caps_shipgirl_level_positive_chk" CHECK ("player_account_caps"."shipgirl_cap_level" > 0),
	CONSTRAINT "player_account_caps_equipment_level_positive_chk" CHECK ("player_account_caps"."equipment_cap_level" > 0),
	CONSTRAINT "player_account_caps_shipgirl_cap_positive_chk" CHECK ("player_account_caps"."shipgirl_cap_amount" > 0),
	CONSTRAINT "player_account_caps_equipment_cap_positive_chk" CHECK ("player_account_caps"."equipment_cap_amount" > 0)
);
--> statement-breakpoint
CREATE TABLE "player_base" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"level" integer DEFAULT 1 NOT NULL,
	"experience" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "player_base_level_positive_chk" CHECK ("player_base"."level" > 0),
	CONSTRAINT "player_base_experience_non_negative_chk" CHECK ("player_base"."experience" >= 0)
);
--> statement-breakpoint
CREATE TABLE "player_passive_regen" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"resource_type" "resource_types" NOT NULL,
	"level" integer DEFAULT 1 NOT NULL,
	"regen_per_hour" integer NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "player_passive_regen_level_positive_chk" CHECK ("player_passive_regen"."level" > 0),
	CONSTRAINT "player_passive_regen_non_negative_chk" CHECK ("player_passive_regen"."regen_per_hour" >= 0)
);
--> statement-breakpoint
CREATE TABLE "player_resource_caps" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"resource_type" "resource_types" NOT NULL,
	"level" integer DEFAULT 1 NOT NULL,
	"cap_amount" integer NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "player_resource_caps_level_positive_chk" CHECK ("player_resource_caps"."level" > 0),
	CONSTRAINT "player_resource_caps_cap_positive_chk" CHECK ("player_resource_caps"."cap_amount" > 0)
);
--> statement-breakpoint
CREATE TABLE "player_equipment" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"equipment_template_id" integer NOT NULL,
	"upgrade_level" integer DEFAULT 0 NOT NULL,
	"is_locked" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "player_equipment_upgrade_level_bounds_chk" CHECK ("player_equipment"."upgrade_level" between 0 and 10)
);
--> statement-breakpoint
CREATE TABLE "roster_equipment_assignments" (
	"id" serial PRIMARY KEY NOT NULL,
	"roster_entry_id" integer NOT NULL,
	"slot_index" integer NOT NULL,
	"player_equipment_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "roster_equipment_assignments_slot_index_bounds_chk" CHECK ("roster_equipment_assignments"."slot_index" between 0 and 5)
);
--> statement-breakpoint
CREATE TABLE "player_world_progression" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"world_stage_id" integer NOT NULL,
	"clear_count" integer DEFAULT 0 NOT NULL,
	"is_cleared" boolean DEFAULT false NOT NULL,
	"unlocked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"first_cleared_at" timestamp with time zone,
	"last_cleared_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "player_world_progression_clear_count_non_negative_chk" CHECK ("player_world_progression"."clear_count" >= 0),
	CONSTRAINT "player_world_progression_is_cleared_requires_clears_chk" CHECK (("player_world_progression"."is_cleared" = false) or ("player_world_progression"."clear_count" >= 1))
);
--> statement-breakpoint
CREATE TABLE "fleet_preset_members" (
	"id" serial PRIMARY KEY NOT NULL,
	"fleet_preset_id" integer NOT NULL,
	"slot_index" integer NOT NULL,
	"ship_template_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fleet_preset_members_slot_index_bounds_chk" CHECK ("fleet_preset_members"."slot_index" between 0 and 5)
);
--> statement-breakpoint
CREATE TABLE "fleet_presets" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"name" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fleet_presets_sort_order_non_negative_chk" CHECK ("fleet_presets"."sort_order" >= 0)
);
--> statement-breakpoint
CREATE TABLE "ship_equipment_preset_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"ship_equipment_preset_id" integer NOT NULL,
	"slot_index" integer NOT NULL,
	"equipment_template_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ship_equipment_preset_items_slot_index_bounds_chk" CHECK ("ship_equipment_preset_items"."slot_index" between 0 and 5)
);
--> statement-breakpoint
CREATE TABLE "ship_equipment_presets" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"name" text NOT NULL,
	"ship_template_id" integer,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ship_equipment_presets_sort_order_non_negative_chk" CHECK ("ship_equipment_presets"."sort_order" >= 0)
);
--> statement-breakpoint
CREATE TABLE "player_resources" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"resource_type" "resource_types" NOT NULL,
	"amount" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "player_resources_amount_bounds_chk" CHECK ("player_resources"."amount" >= 0)
);
--> statement-breakpoint
CREATE TABLE "player_repair_runs" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"roster_entry_id" integer NOT NULL,
	"status" "repair_run_status" DEFAULT 'running' NOT NULL,
	"hp_lost_snapshot" integer NOT NULL,
	"ship_weight_snapshot" integer NOT NULL,
	"ship_level_snapshot" integer NOT NULL,
	"duration_minutes_snapshot" integer NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"completed_at" timestamp with time zone,
	"claimed_at" timestamp with time zone,
	"claim_idempotency_key" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "player_repair_runs_hp_lost_positive_chk" CHECK ("player_repair_runs"."hp_lost_snapshot" > 0),
	CONSTRAINT "player_repair_runs_ship_weight_positive_chk" CHECK ("player_repair_runs"."ship_weight_snapshot" > 0),
	CONSTRAINT "player_repair_runs_ship_level_positive_chk" CHECK ("player_repair_runs"."ship_level_snapshot" >= 1),
	CONSTRAINT "player_repair_runs_duration_positive_chk" CHECK ("player_repair_runs"."duration_minutes_snapshot" > 0),
	CONSTRAINT "player_repair_runs_ends_after_start_chk" CHECK ("player_repair_runs"."ends_at" > "player_repair_runs"."started_at")
);
--> statement-breakpoint
CREATE TABLE "roster_entries" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"ship_template_id" integer NOT NULL,
	"level" integer DEFAULT 1 NOT NULL,
	"max_hp" integer NOT NULL,
	"current_hp" integer NOT NULL,
	"is_locked" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "roster_entries_level_positive_chk" CHECK ("roster_entries"."level" >= 1),
	CONSTRAINT "roster_entries_max_hp_positive_chk" CHECK ("roster_entries"."max_hp" > 0),
	CONSTRAINT "roster_entries_current_hp_bounds_chk" CHECK ("roster_entries"."current_hp" between 0 and "roster_entries"."max_hp")
);
--> statement-breakpoint
CREATE TABLE "ship_class_slot_rules" (
	"ship_class" "ship_class" PRIMARY KEY NOT NULL,
	"min_slots" integer NOT NULL,
	"max_slots" integer NOT NULL,
	CONSTRAINT "ship_class_slot_rules_min_slots_bounds_chk" CHECK ("ship_class_slot_rules"."min_slots" between 1 and 6),
	CONSTRAINT "ship_class_slot_rules_max_slots_bounds_chk" CHECK ("ship_class_slot_rules"."max_slots" between 1 and 6),
	CONSTRAINT "ship_class_slot_rules_min_le_max_chk" CHECK ("ship_class_slot_rules"."min_slots" <= "ship_class_slot_rules"."max_slots")
);
--> statement-breakpoint
CREATE TABLE "ship_template_equipment_slots" (
	"ship_template_id" integer NOT NULL,
	"slot_index" integer NOT NULL,
	"unlock_level" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "ship_template_equipment_slots_ship_template_id_slot_index_pk" PRIMARY KEY("ship_template_id","slot_index"),
	CONSTRAINT "ship_template_equipment_slots_slot_index_bounds_chk" CHECK ("ship_template_equipment_slots"."slot_index" between 0 and 5),
	CONSTRAINT "ship_template_equipment_slots_unlock_level_bounds_chk" CHECK ("ship_template_equipment_slots"."unlock_level" >= 1)
);
--> statement-breakpoint
CREATE TABLE "ship_templates" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"rarity" integer NOT NULL,
	"ship_class" "ship_class" NOT NULL,
	"firepower" integer NOT NULL,
	"torpedo" integer NOT NULL,
	"aa" integer NOT NULL,
	"armor" integer NOT NULL,
	"hp" integer NOT NULL,
	"evasion" integer NOT NULL,
	"airplane_count" integer DEFAULT 0 NOT NULL,
	"asw" integer NOT NULL,
	"speed" "ship_speed" NOT NULL,
	"los" integer NOT NULL,
	"range" "ship_range" NOT NULL,
	"luck" integer NOT NULL,
	"weight" integer NOT NULL,
	"slot_count" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ship_templates_rarity_bounds_chk" CHECK ("ship_templates"."rarity" between 1 and 6),
	CONSTRAINT "ship_templates_firepower_non_negative_chk" CHECK ("ship_templates"."firepower" >= 0),
	CONSTRAINT "ship_templates_torpedo_non_negative_chk" CHECK ("ship_templates"."torpedo" >= 0),
	CONSTRAINT "ship_templates_aa_non_negative_chk" CHECK ("ship_templates"."aa" >= 0),
	CONSTRAINT "ship_templates_armor_non_negative_chk" CHECK ("ship_templates"."armor" >= 0),
	CONSTRAINT "ship_templates_hp_positive_chk" CHECK ("ship_templates"."hp" > 0),
	CONSTRAINT "ship_templates_evasion_non_negative_chk" CHECK ("ship_templates"."evasion" >= 0),
	CONSTRAINT "ship_templates_airplane_count_non_negative_chk" CHECK ("ship_templates"."airplane_count" >= 0),
	CONSTRAINT "ship_templates_asw_non_negative_chk" CHECK ("ship_templates"."asw" >= 0),
	CONSTRAINT "ship_templates_los_non_negative_chk" CHECK ("ship_templates"."los" >= 0),
	CONSTRAINT "ship_templates_luck_non_negative_chk" CHECK ("ship_templates"."luck" >= 0),
	CONSTRAINT "ship_templates_weight_positive_chk" CHECK ("ship_templates"."weight" > 0),
	CONSTRAINT "ship_templates_slot_count_bounds_chk" CHECK ("ship_templates"."slot_count" between 1 and 6)
);
--> statement-breakpoint
CREATE TABLE "user_sessions" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"session_token_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "user_sessions_session_token_hash_unique" UNIQUE("session_token_hash")
);
--> statement-breakpoint
CREATE TABLE "world_stage_nodes" (
	"id" serial PRIMARY KEY NOT NULL,
	"world_stage_id" integer NOT NULL,
	"node_code" text NOT NULL,
	"node_type" "world_node_type" DEFAULT 'normal' NOT NULL,
	"node_index" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "world_stage_nodes_node_index_bounds_chk" CHECK ("world_stage_nodes"."node_index" between 1 and 19)
);
--> statement-breakpoint
CREATE TABLE "world_stage_route_conditions" (
	"id" serial PRIMARY KEY NOT NULL,
	"route_id" integer NOT NULL,
	"condition_type" "world_route_condition_type" NOT NULL,
	"rule_expression" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "world_stage_routes" (
	"id" serial PRIMARY KEY NOT NULL,
	"world_stage_id" integer NOT NULL,
	"from_node_id" integer NOT NULL,
	"success_node_id" integer NOT NULL,
	"failure_node_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "world_stage_routes_success_failure_different_chk" CHECK ("world_stage_routes"."success_node_id" <> "world_stage_routes"."failure_node_id")
);
--> statement-breakpoint
CREATE TABLE "world_stages" (
	"id" serial PRIMARY KEY NOT NULL,
	"world_template_id" integer NOT NULL,
	"stage_number" integer NOT NULL,
	"stage_type" "world_stage_type" NOT NULL,
	"name" text NOT NULL,
	"clears_required" integer DEFAULT 1 NOT NULL,
	"has_boss_health_bar" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"node_count" integer DEFAULT 2 NOT NULL,
	CONSTRAINT "world_stages_stage_number_bounds_chk" CHECK ("world_stages"."stage_number" between 1 and 7),
	CONSTRAINT "world_stages_node_count_bounds_chk" CHECK ("world_stages"."node_count" between 2 and 19),
	CONSTRAINT "world_stages_clears_required_bounds_chk" CHECK ("world_stages"."clears_required" >= 1),
	CONSTRAINT "world_stages_boss_health_bar_requires_multiple_clears_chk" CHECK (("world_stages"."has_boss_health_bar" = false) or ("world_stages"."clears_required" >= 2)),
	CONSTRAINT "world_stages_stage_type_by_number_chk" CHECK (("world_stages"."stage_number" between 1 and 4 and "world_stages"."stage_type" = 'normal') or ("world_stages"."stage_number" between 5 and 7 and "world_stages"."stage_type" = 'special'))
);
--> statement-breakpoint
CREATE TABLE "world_templates" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "world_templates_name_unique" UNIQUE("name")
);
--> statement-breakpoint
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fleet_members" ADD CONSTRAINT "fleet_members_fleet_id_fleets_id_fk" FOREIGN KEY ("fleet_id") REFERENCES "public"."fleets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fleet_members" ADD CONSTRAINT "fleet_members_roster_entry_id_roster_entries_id_fk" FOREIGN KEY ("roster_entry_id") REFERENCES "public"."roster_entries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fleets" ADD CONSTRAINT "fleets_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "equipment_template_stats" ADD CONSTRAINT "equipment_template_stats_equipment_template_id_equipment_templates_id_fk" FOREIGN KEY ("equipment_template_id") REFERENCES "public"."equipment_templates"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "equipment_template_tags" ADD CONSTRAINT "equipment_template_tags_equipment_template_id_equipment_templates_id_fk" FOREIGN KEY ("equipment_template_id") REFERENCES "public"."equipment_templates"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "equipment_template_upgrade_stats" ADD CONSTRAINT "equipment_template_upgrade_stats_equipment_template_id_equipment_templates_id_fk" FOREIGN KEY ("equipment_template_id") REFERENCES "public"."equipment_templates"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expedition_equipment_requirements" ADD CONSTRAINT "expedition_equipment_requirements_expedition_template_id_expedition_templates_id_fk" FOREIGN KEY ("expedition_template_id") REFERENCES "public"."expedition_templates"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expedition_reward_modifiers" ADD CONSTRAINT "expedition_reward_modifiers_expedition_template_id_expedition_templates_id_fk" FOREIGN KEY ("expedition_template_id") REFERENCES "public"."expedition_templates"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expedition_rewards" ADD CONSTRAINT "expedition_rewards_expedition_template_id_expedition_templates_id_fk" FOREIGN KEY ("expedition_template_id") REFERENCES "public"."expedition_templates"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expedition_ship_class_requirements" ADD CONSTRAINT "expedition_ship_class_requirements_expedition_template_id_expedition_templates_id_fk" FOREIGN KEY ("expedition_template_id") REFERENCES "public"."expedition_templates"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expedition_stat_requirements" ADD CONSTRAINT "expedition_stat_requirements_expedition_template_id_expedition_templates_id_fk" FOREIGN KEY ("expedition_template_id") REFERENCES "public"."expedition_templates"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_expedition_run_rewards" ADD CONSTRAINT "player_expedition_run_rewards_player_expedition_run_id_player_expedition_runs_id_fk" FOREIGN KEY ("player_expedition_run_id") REFERENCES "public"."player_expedition_runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_expedition_runs" ADD CONSTRAINT "player_expedition_runs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_expedition_runs" ADD CONSTRAINT "player_expedition_runs_fleet_id_fleets_id_fk" FOREIGN KEY ("fleet_id") REFERENCES "public"."fleets"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_expedition_runs" ADD CONSTRAINT "player_expedition_runs_expedition_template_id_expedition_templates_id_fk" FOREIGN KEY ("expedition_template_id") REFERENCES "public"."expedition_templates"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "base_upgrade_template_costs" ADD CONSTRAINT "base_upgrade_template_costs_base_upgrade_template_id_base_upgrade_templates_id_fk" FOREIGN KEY ("base_upgrade_template_id") REFERENCES "public"."base_upgrade_templates"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_account_caps" ADD CONSTRAINT "player_account_caps_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_base" ADD CONSTRAINT "player_base_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_passive_regen" ADD CONSTRAINT "player_passive_regen_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_resource_caps" ADD CONSTRAINT "player_resource_caps_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_equipment" ADD CONSTRAINT "player_equipment_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_equipment" ADD CONSTRAINT "player_equipment_equipment_template_id_equipment_templates_id_fk" FOREIGN KEY ("equipment_template_id") REFERENCES "public"."equipment_templates"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roster_equipment_assignments" ADD CONSTRAINT "roster_equipment_assignments_roster_entry_id_roster_entries_id_fk" FOREIGN KEY ("roster_entry_id") REFERENCES "public"."roster_entries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roster_equipment_assignments" ADD CONSTRAINT "roster_equipment_assignments_player_equipment_id_player_equipment_id_fk" FOREIGN KEY ("player_equipment_id") REFERENCES "public"."player_equipment"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_world_progression" ADD CONSTRAINT "player_world_progression_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_world_progression" ADD CONSTRAINT "player_world_progression_world_stage_id_world_stages_id_fk" FOREIGN KEY ("world_stage_id") REFERENCES "public"."world_stages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fleet_preset_members" ADD CONSTRAINT "fleet_preset_members_fleet_preset_id_fleet_presets_id_fk" FOREIGN KEY ("fleet_preset_id") REFERENCES "public"."fleet_presets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fleet_preset_members" ADD CONSTRAINT "fleet_preset_members_ship_template_id_ship_templates_id_fk" FOREIGN KEY ("ship_template_id") REFERENCES "public"."ship_templates"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fleet_presets" ADD CONSTRAINT "fleet_presets_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ship_equipment_preset_items" ADD CONSTRAINT "ship_equipment_preset_items_ship_equipment_preset_id_ship_equipment_presets_id_fk" FOREIGN KEY ("ship_equipment_preset_id") REFERENCES "public"."ship_equipment_presets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ship_equipment_preset_items" ADD CONSTRAINT "ship_equipment_preset_items_equipment_template_id_equipment_templates_id_fk" FOREIGN KEY ("equipment_template_id") REFERENCES "public"."equipment_templates"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ship_equipment_presets" ADD CONSTRAINT "ship_equipment_presets_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ship_equipment_presets" ADD CONSTRAINT "ship_equipment_presets_ship_template_id_ship_templates_id_fk" FOREIGN KEY ("ship_template_id") REFERENCES "public"."ship_templates"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_resources" ADD CONSTRAINT "player_resources_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_repair_runs" ADD CONSTRAINT "player_repair_runs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_repair_runs" ADD CONSTRAINT "player_repair_runs_roster_entry_id_roster_entries_id_fk" FOREIGN KEY ("roster_entry_id") REFERENCES "public"."roster_entries"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roster_entries" ADD CONSTRAINT "roster_entries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roster_entries" ADD CONSTRAINT "roster_entries_ship_template_id_ship_templates_id_fk" FOREIGN KEY ("ship_template_id") REFERENCES "public"."ship_templates"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ship_template_equipment_slots" ADD CONSTRAINT "ship_template_equipment_slots_ship_template_id_ship_templates_id_fk" FOREIGN KEY ("ship_template_id") REFERENCES "public"."ship_templates"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ship_templates" ADD CONSTRAINT "ship_templates_ship_class_ship_class_slot_rules_ship_class_fk" FOREIGN KEY ("ship_class") REFERENCES "public"."ship_class_slot_rules"("ship_class") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_sessions" ADD CONSTRAINT "user_sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "world_stage_nodes" ADD CONSTRAINT "world_stage_nodes_world_stage_id_world_stages_id_fk" FOREIGN KEY ("world_stage_id") REFERENCES "public"."world_stages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "world_stage_route_conditions" ADD CONSTRAINT "world_stage_route_conditions_route_id_world_stage_routes_id_fk" FOREIGN KEY ("route_id") REFERENCES "public"."world_stage_routes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "world_stage_routes" ADD CONSTRAINT "world_stage_routes_world_stage_id_world_stages_id_fk" FOREIGN KEY ("world_stage_id") REFERENCES "public"."world_stages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "world_stage_routes" ADD CONSTRAINT "world_stage_routes_from_node_id_world_stage_nodes_id_fk" FOREIGN KEY ("from_node_id") REFERENCES "public"."world_stage_nodes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "world_stage_routes" ADD CONSTRAINT "world_stage_routes_success_node_id_world_stage_nodes_id_fk" FOREIGN KEY ("success_node_id") REFERENCES "public"."world_stage_nodes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "world_stage_routes" ADD CONSTRAINT "world_stage_routes_failure_node_id_world_stage_nodes_id_fk" FOREIGN KEY ("failure_node_id") REFERENCES "public"."world_stage_nodes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "world_stages" ADD CONSTRAINT "world_stages_world_template_id_world_templates_id_fk" FOREIGN KEY ("world_template_id") REFERENCES "public"."world_templates"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_events_user_id_idx" ON "audit_events" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "audit_events_action_idx" ON "audit_events" USING btree ("action");--> statement-breakpoint
CREATE INDEX "audit_events_source_idx" ON "audit_events" USING btree ("source");--> statement-breakpoint
CREATE INDEX "audit_events_created_at_idx" ON "audit_events" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "audit_events_idempotency_key_idx" ON "audit_events" USING btree ("idempotency_key");--> statement-breakpoint
CREATE UNIQUE INDEX "fleet_members_fleet_slot_unique_idx" ON "fleet_members" USING btree ("fleet_id","slot_index");--> statement-breakpoint
CREATE INDEX "fleet_members_fleet_id_idx" ON "fleet_members" USING btree ("fleet_id");--> statement-breakpoint
CREATE INDEX "fleet_members_roster_entry_id_idx" ON "fleet_members" USING btree ("roster_entry_id");--> statement-breakpoint
CREATE UNIQUE INDEX "fleet_members_roster_entry_unique_idx" ON "fleet_members" USING btree ("roster_entry_id");--> statement-breakpoint
CREATE INDEX "fleets_user_id_idx" ON "fleets" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "equipment_templates_code_idx" ON "equipment_templates" USING btree ("code");--> statement-breakpoint
CREATE INDEX "expedition_reward_modifiers_template_idx" ON "expedition_reward_modifiers" USING btree ("expedition_template_id");--> statement-breakpoint
CREATE UNIQUE INDEX "expedition_templates_code_idx" ON "expedition_templates" USING btree ("code");--> statement-breakpoint
CREATE INDEX "player_expedition_runs_user_idx" ON "player_expedition_runs" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "player_expedition_runs_fleet_idx" ON "player_expedition_runs" USING btree ("fleet_id");--> statement-breakpoint
CREATE INDEX "player_expedition_runs_status_idx" ON "player_expedition_runs" USING btree ("status");--> statement-breakpoint
CREATE INDEX "player_expedition_runs_claim_idempotency_key_idx" ON "player_expedition_runs" USING btree ("claim_idempotency_key");--> statement-breakpoint
CREATE UNIQUE INDEX "base_upgrade_templates_code_unique_idx" ON "base_upgrade_templates" USING btree ("code");--> statement-breakpoint
CREATE UNIQUE INDEX "base_upgrade_templates_category_level_resource_unique_idx" ON "base_upgrade_templates" USING btree ("category","level","resource_type");--> statement-breakpoint
CREATE UNIQUE INDEX "base_upgrade_templates_category_level_account_cap_unique_idx" ON "base_upgrade_templates" USING btree ("category","level","account_cap_type");--> statement-breakpoint
CREATE UNIQUE INDEX "player_account_caps_user_unique_idx" ON "player_account_caps" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "player_base_user_idx" ON "player_base" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "player_base_user_unique_idx" ON "player_base" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "player_passive_regen_user_resource_unique_idx" ON "player_passive_regen" USING btree ("user_id","resource_type");--> statement-breakpoint
CREATE UNIQUE INDEX "player_resource_caps_user_resource_unique_idx" ON "player_resource_caps" USING btree ("user_id","resource_type");--> statement-breakpoint
CREATE INDEX "player_equipment_user_id_idx" ON "player_equipment" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "player_equipment_template_id_idx" ON "player_equipment" USING btree ("equipment_template_id");--> statement-breakpoint
CREATE UNIQUE INDEX "roster_equipment_assignments_roster_slot_unique_idx" ON "roster_equipment_assignments" USING btree ("roster_entry_id","slot_index");--> statement-breakpoint
CREATE UNIQUE INDEX "roster_equipment_assignments_player_equipment_unique_idx" ON "roster_equipment_assignments" USING btree ("player_equipment_id");--> statement-breakpoint
CREATE INDEX "roster_equipment_assignments_roster_entry_idx" ON "roster_equipment_assignments" USING btree ("roster_entry_id");--> statement-breakpoint
CREATE INDEX "player_world_progression_user_idx" ON "player_world_progression" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "player_world_progression_world_stage_idx" ON "player_world_progression" USING btree ("world_stage_id");--> statement-breakpoint
CREATE UNIQUE INDEX "player_world_progression_user_stage_unique_idx" ON "player_world_progression" USING btree ("user_id","world_stage_id");--> statement-breakpoint
CREATE INDEX "fleet_preset_members_fleet_preset_id_idx" ON "fleet_preset_members" USING btree ("fleet_preset_id");--> statement-breakpoint
CREATE UNIQUE INDEX "fleet_preset_members_slot_unique_idx" ON "fleet_preset_members" USING btree ("fleet_preset_id","slot_index");--> statement-breakpoint
CREATE INDEX "fleet_presets_user_id_idx" ON "fleet_presets" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "fleet_presets_user_sort_order_unique_idx" ON "fleet_presets" USING btree ("user_id","sort_order");--> statement-breakpoint
CREATE INDEX "ship_equipment_preset_items_preset_id_idx" ON "ship_equipment_preset_items" USING btree ("ship_equipment_preset_id");--> statement-breakpoint
CREATE UNIQUE INDEX "ship_equipment_preset_items_slot_unique_idx" ON "ship_equipment_preset_items" USING btree ("ship_equipment_preset_id","slot_index");--> statement-breakpoint
CREATE INDEX "ship_equipment_presets_user_id_idx" ON "ship_equipment_presets" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "ship_equipment_presets_user_sort_order_unique_idx" ON "ship_equipment_presets" USING btree ("user_id","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "player_resources_user_id_resource_type_idx" ON "player_resources" USING btree ("user_id","resource_type");--> statement-breakpoint
CREATE INDEX "player_repair_runs_roster_entry_idx" ON "player_repair_runs" USING btree ("roster_entry_id");--> statement-breakpoint
CREATE INDEX "player_repair_runs_user_idx" ON "player_repair_runs" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "player_repair_runs_status_idx" ON "player_repair_runs" USING btree ("status");--> statement-breakpoint
CREATE INDEX "player_repair_runs_ends_at_idx" ON "player_repair_runs" USING btree ("ends_at");--> statement-breakpoint
CREATE INDEX "player_repair_runs_claim_idempotency_key_idx" ON "player_repair_runs" USING btree ("claim_idempotency_key");--> statement-breakpoint
CREATE UNIQUE INDEX "ship_templates_code_idx" ON "ship_templates" USING btree ("code");--> statement-breakpoint
CREATE INDEX "ship_templates_ship_class_idx" ON "ship_templates" USING btree ("ship_class");--> statement-breakpoint
CREATE INDEX "user_sessions_user_id_idx" ON "user_sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "user_sessions_expires_at_idx" ON "user_sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "world_stage_nodes_stage_node_code_idx" ON "world_stage_nodes" USING btree ("world_stage_id","node_code");--> statement-breakpoint
CREATE UNIQUE INDEX "world_stage_nodes_stage_node_index_idx" ON "world_stage_nodes" USING btree ("world_stage_id","node_index");--> statement-breakpoint
CREATE INDEX "world_stage_nodes_world_stage_id_idx" ON "world_stage_nodes" USING btree ("world_stage_id");--> statement-breakpoint
CREATE UNIQUE INDEX "world_stage_route_conditions_route_type_idx" ON "world_stage_route_conditions" USING btree ("route_id","condition_type");--> statement-breakpoint
CREATE INDEX "world_stage_route_conditions_route_id_idx" ON "world_stage_route_conditions" USING btree ("route_id");--> statement-breakpoint
CREATE UNIQUE INDEX "world_stage_routes_stage_from_node_idx" ON "world_stage_routes" USING btree ("world_stage_id","from_node_id");--> statement-breakpoint
CREATE INDEX "world_stage_routes_world_stage_id_idx" ON "world_stage_routes" USING btree ("world_stage_id");--> statement-breakpoint
CREATE INDEX "world_stage_routes_success_node_id_idx" ON "world_stage_routes" USING btree ("success_node_id");--> statement-breakpoint
CREATE INDEX "world_stage_routes_failure_node_id_idx" ON "world_stage_routes" USING btree ("failure_node_id");--> statement-breakpoint
CREATE UNIQUE INDEX "world_stages_world_template_id_stage_number_idx" ON "world_stages" USING btree ("world_template_id","stage_number");