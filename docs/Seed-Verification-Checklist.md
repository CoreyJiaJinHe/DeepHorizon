# Seed Verification Checklist

Use this checklist after running migration and seed commands to quickly confirm local readiness.

## 1) Run Core Commands

From repository root:

```bash
pnpm db:migrate
pnpm db:seed
pnpm --filter @kancolle/server typecheck
```

Expected result:
- Migrate completes successfully (re-run should be a no-op).
- Seed prints "Seed completed successfully".
- Typecheck passes without errors.

## 2) Confirm Baseline Tables Exist

Open Drizzle Studio:

```bash
pnpm db:studio
```

Confirm these table groups exist:
- Identity/session: users, user_sessions
- Ship domain: ship_class_slot_rules, ship_templates, ship_template_equipment_slots, roster_entries
- Equipment domain: equipment_templates, equipment_template_stats, equipment_template_tags, equipment_template_upgrade_stats, player_equipment, roster_equipment_assignments
- Fleet domain: fleets, fleet_members
- Base/economy: player_resources, player_base, base_upgrade_templates, base_upgrade_template_costs, player_resource_caps, player_passive_regen, player_account_caps
- Progression/world: world_templates, world_stages, world_stage_nodes, world_stage_routes, world_stage_route_conditions, player_world_progression
- Expedition domain: expedition_templates, expedition_rewards, expedition_ship_class_requirements, expedition_stat_requirements, expedition_equipment_requirements, expedition_reward_modifiers, player_expedition_runs, player_expedition_run_rewards
- Repair domain: player_repair_runs
- Presets: fleet_presets, fleet_preset_members, ship_equipment_presets, ship_equipment_preset_items
- Audit: audit_events

## 3) Verify Seeded User and Core State

In Drizzle Studio, verify:
- users has row with username: test_admiral
- player_base has one row for that user
- player_account_caps has one row for that user

Expected seeded caps:
- shipgirl_cap_amount = 50

## 4) Verify Seeded Resources

Confirm player_resources has rows for test_admiral including:
- fuel
- ammo
- steel
- bauxite
- instant_repair
- instant_construction
- premium_material

All amounts should be non-negative.

## 5) Verify Seeded Templates

Confirm ship_templates contains:
- fubuki_base
- akagi_base

Confirm equipment_templates contains:
- drum_canister
- basic_repair_team

Confirm expedition_templates contains:
- expedition_001

Confirm expedition_001 has multi-resource rewards in expedition_rewards.

## 6) Verify Seeded Player State

Confirm roster_entries has at least one row for test_admiral:
- max_hp > 0
- current_hp = max_hp for seeded row

Confirm fleets has one row for test_admiral:
- name = First Fleet

## 7) Verify Base Upgrade Seed Rows

Confirm base_upgrade_templates contains:
- resource_cap_fuel_lv1
- passive_regen_fuel_lv1
- account_cap_shipgirl_lv1

Confirm base_upgrade_template_costs has associated rows for each template.

## 8) Constraint Sanity Spot-Checks

Try these quick checks in Studio or SQL:
- Cannot insert negative player_resources.amount
- Cannot assign one player_equipment to two active roster slots
- Cannot place one roster_entry in two active fleets
- Cannot insert roster_entries.current_hp greater than max_hp

## 9) Final Ready Signal

You are ready for next-step API/service work when all are true:
- Commands in section 1 pass.
- Table groups in section 2 exist.
- Seeded records in sections 3-7 are present.
- Constraint spot-checks in section 8 fail as expected for invalid writes.
