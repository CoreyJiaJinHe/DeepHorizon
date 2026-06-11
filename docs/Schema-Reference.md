# Schema Reference

This document summarizes the current PostgreSQL schema in apps/server/src/db/schema.

## Design Principles

- Server-authoritative state for economy and progression.
- Immutable content templates separated from mutable player state.
- Timer-driven systems store runtime snapshots for deterministic settlement.
- Reward-impacting operations are expected to write audit events.

## Identity and Session

### users
- Purpose: player account identity.
- Key columns: id, username, password_hash, created_at.
- Constraints: username unique.

### user_sessions
- Purpose: cookie session persistence and invalidation.
- Key columns: id, user_id, session_token_hash, expires_at, revoked_at.
- Constraints/indexes: unique session token hash, user_id index, expires_at index.

## Ship Content and Player Roster

#This was fucking stupid and is now removed.
### ship_type_slot_rules
- Purpose: class-based slot count rules.
- Key columns: ship_type, min_slots, max_slots.

### ship_templates
- Purpose: immutable ship template data.
- Key columns:
  - Identity: id, code, name, description, ship_type, rarity.
  - Stats: firepower, torpedo, aa, armor, hp, evasion, airplane_count, asw, speed, los, range, luck.
  - Sortie supply capacity: total_fuel, total_ammo.
  - Repair input: weight.
  - Equipment model: slot_count.
- Constraints: code unique, non-negative stat checks, hp/weight positive checks.

### ship_template_equipment_slots
- Purpose: per-template slot restrictions (future idea.) Unlock based on levels is STUPID.
- Key columns: ship_template_id, slot_index.
- Constraints: composite PK, slot index bounds.

### roster_entries
- Purpose: player-owned ship instances.
- Key columns: id, user_id, ship_player_id, ship_template_id, level, max_hp, current_hp, is_locked.
- Mutable stat columns: current_firepower, current_torpedo, current_aa, current_armor, current_evasion, current_asw, current_los, current_luck.
- Sortie runtime columns: current_fuel, current_ammo, current_airplane_count.
- Constraints: level >= 1, max_hp > 0, current_hp between 0 and max_hp.
- Notes: duplicate ships are allowed; no uniqueness on ship_template_id per user.
### ship_template_stat_caps
- Purpose: immutable per-template stat caps used by growth and duplicate-consumption rules.
- Key columns: ship_template_id, stat_key, base_cap.
- Notes:
  - Includes caps for growth-eligible combat stats and Limit Break HP cap handling.
  - Service logic computes effective cap from base cap + progression modifiers.

### ship_level_exp_thresholds
- Purpose: immutable level curve table for deterministic EXP progression.
- Key columns: level, required_exp_to_next, total_exp_to_reach.
- Notes:
  - Supports level-based growth interpolation and level-cap enforcement.

### Ship Growth Scope Boundary
- Database scope:
  - Persists mutable per-ship stats and sortie consumables on roster entries.
  - Persists immutable per-template stat caps.
  - Persists deterministic EXP thresholds for level progression.
- Service/gameplay scope:
  - Applies duplicate-consumption stat gains for firepower, torpedo, aa, and armor.
  - Applies random +1 growth rolls for firepower, torpedo, aa, and armor on level-up.
  - Applies linear level-to-cap interpolation for evasion, asw, and los through level 100.
  - HP is not part of normal growth and only changes through Limit Break rules.
  - Enforces cap clamps and writes updated values back to roster rows.

## Equipment Content and Ownership

### equipment_templates
- Purpose: immutable equipment definitions.
- Key columns: id, code, name, type, rarity, behavior_key, speed, range, max_upgrade_level, tags.
- Tags hold the categorical equipment tags.
- Constraints: code unique, max_upgrade_level bounds.

### equipment_template_stats
- Purpose: sparse numeric stat map per equipment template.
- Key columns: equipment_template_id, stat_key, stat_value.

### equipment_template_upgrade_stats
- Purpose: per-level stat deltas.
- Key columns: equipment_template_id, upgrade_level, stat_key, stat_delta.

### equipment_template_upgrade_costs
- Purpose: per-level upgrade resource costs for equipment.
- Key columns: equipment_template_id, upgrade_level, resource_type, amount.
- Notes:
  - Row-based cost model supports mixed resource bundles for one upgrade level.
  - Example: level 1 can require fuel + steel + improvement_material as separate rows.

### player_equipment
- Purpose: player-owned equipment instances.
- Key columns: id, user_id, equipment_template_id, upgrade_level, is_locked.
- Constraints: upgrade level bounds.

### roster_equipment_assignments
- Purpose: active equipment mounted to roster entries by slot.
- Key columns: id, roster_entry_id, slot_index, player_equipment_id.
- Constraints:
  - unique roster_entry_id + slot_index
  - unique player_equipment_id (one active mount at a time)
  - slot bounds 0..5

## Fleet State

### fleets
- Purpose: active fleet containers.
- Key columns: id, user_id, name, is_locked.
- Constraints/indexes: user index.

### fleet_members
- Purpose: active fleet composition.
- Key columns: id, fleet_id, roster_entry_id, slot_index.
- Constraints:
  - unique fleet_id + slot_index
  - unique roster_entry_id (cannot be in two active fleets)
  - slot bounds 0..5

## Economy and Base Building

### resource_types enum
- Includes basic, advanced, premium, and special materials used by economy systems.

### player_resources
- Purpose: per-user balances by resource type.
- Key columns: user_id, resource_type, amount.
- Constraints: unique user+resource, amount >= 0.

### player_base
- Purpose: base progression root state.
- Key columns: user_id, level, experience.

### base_upgrade_templates
- Purpose: data-driven upgrade levels for resource caps, passive regen, account caps.
- Key columns: code, category, level, resource_type/account_cap_type, increase_amount.

### base_upgrade_template_costs
- Purpose: resource costs for each upgrade template level.
- Key columns: base_upgrade_template_id, resource_type, amount.

### player_warehouse_upgrades
- Purpose: per-user cap progression per resource.

### player_passive_regen
- Purpose: per-user passive regen progression per resource.

### player_account_caps
- Purpose: per-user ship and equipment capacity limits.
- Defaults: shipgirl_cap_amount defaults to 100. Equipment capacity defaults to 400.
- For some odd reason, there was code to limit the level of shipgirls and equipment? That was stupid and removed.

## Progression and World Data

### world_templates
- Purpose: world identity.

### world_stages
- Purpose: stage metadata, clear requirements, stage typing.

### world_stage_nodes
- Purpose: stage node definitions.

### world_stage_routes
- Purpose: branch topology between nodes.

### world_stage_route_conditions
- Purpose: routing condition expressions.

### player_world_progression
- Purpose: per-user stage progression and clear tracking.

## Sortie Runtime Persistence

### Why Sortie Runtime Is Stored
- Gameplay transition logic is still executed in server memory.
- Runtime state is persisted so the server-authoritative flow survives process restarts and disconnects.
- Persisted phase tokens and transition checkpoints protect idempotency for retried client calls.
- Worker jobs (timeout/disconnect finalization) require durable rows to resolve stale sessions safely.

### player_sorties
- Purpose: canonical active/finalized sortie runtime row.
- Key columns: user_id, fleet_id, world_stage_id, state, phase_token, phase_index, timestamps.
- Active uniqueness: one active sortie per user is enforced by a partial unique index.
- Retention policy: finalized rows are operational history only (default 24h retention, configurable up to 7d).
- Visibility policy: user-facing history should be a capped recent window (default last 5 finalized sorties).

### player_sortie_node_visits
- Purpose: ordered traversal history and node outcome snapshots.

### player_sortie_manual_choices
- Purpose: pending/resolved manual route-choice snapshots.

### player_sortie_battle_snapshots
- Purpose: immutable combat result payloads (formation/result/reward deltas).

### player_sortie_phase_transitions
- Purpose: deterministic phase transition checkpoints for replay-safe progression.

## Expedition System

### expedition_templates
- Purpose: immutable expedition definitions.
- Key columns: code, duration_minutes, fleet size bounds, fuel_cost, ammo_cost, is_special.
- Constraints: code unique, duration positive, cost non-negative.

### expedition_rewards
- Purpose: base multi-resource rewards by expedition.

### expedition_ship_type_requirements
- Purpose: class composition requirements.

### expedition_stat_requirements
- Purpose: fleet-total stat requirements.

### expedition_equipment_requirements
- Purpose: equipment tag minimum requirements.

### expedition_reward_modifiers
- Purpose: equipment-triggered reward bonus rules (basis points).

### player_expedition_runs
- Purpose: runtime expedition state.
- Key columns: user_id, fleet_id, expedition_template_id, status, cost snapshots, timing, claim idempotency key.
- Integrity:
  - DB enforces referenced user, fleet, and template existence through standard foreign keys.
  - Cross-owner fleet-to-user matching is currently enforced in service logic.

### player_expedition_run_rewards
- Purpose: settled reward rows per run and resource.
- Key columns: base_amount, bonus_amount, total_amount.

## Repair System

### player_repair_runs
- Purpose: runtime repair dock entries and settlement snapshots.
- Key columns:
  - ownership: user_id, roster_entry_id
  - snapshots: hp_lost_snapshot, ship_weight_snapshot, ship_level_snapshot, duration_minutes_snapshot
  - lifecycle: status, started_at, ends_at, completed_at, claimed_at
  - idempotency: claim_idempotency_key
- Integrity:
  - DB enforces referenced user and roster entry existence through standard foreign keys.
  - Cross-owner roster-to-user matching is currently enforced in service logic.

## Preset System

### fleet_presets
- Purpose: saved fleet snapshots separate from active fleets.

### fleet_preset_members
- Purpose: ordered member slots for fleet presets.

### ship_equipment_presets
- Purpose: saved equipment loadouts separate from active assignments.

### ship_equipment_preset_items
- Purpose: slot-indexed items for equipment presets.

## Audit

### audit_events
- Purpose: append-only event log for economy-impacting operations.
- Key columns: user_id, action, source, entity_type, entity_id, idempotency_key, metadata, created_at.

## Migration and Seed Commands

From repository root:

```bash
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm db:sync
```
