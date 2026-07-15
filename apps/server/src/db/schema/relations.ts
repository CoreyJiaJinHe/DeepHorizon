import { relations } from "drizzle-orm";
import { users } from "./users"; // Adjust paths to your actual files
import {
    shipTemplates,
    classEvolutionRules,
    classEvolutionCosts,
    templateEvolutionRules,
    templateEvolutionCosts
} from "./ships";
import { fleets, fleetMembers } from "./fleets";
import { rosterEntries, shipLimitBreakEvents, shipLuckGrowthEvents } from "./roster";
import { fleetPresetMembers, fleetPresets } from "./presets"
import {
    equipmentTemplates, equipmentTemplateStats,
    equipmentTemplateUpgradeStats, equipmentTemplateUpgradeCosts,
    equipmentTemplateUpgradeFodderCosts, equipmentEvolutions, equipmentRecipes
} from "./equipment"
import { worldTemplates, worldStages, worldStageNodes, worldStageRouteBranches, worldStageNodeDrops } from "./world";
import { enemyTemplates, enemyTemplateEquipmentSlots, enemyFleets, enemyFleetMembers } from "./enemies"
import { enemyEncounterPoolFleets, enemyEncounterPools } from "./enemyEncounter"
import { dropPools } from "./ships-drop-pool"
import { shipPoolAssignments, shipCraftingBiases } from "./ships-crafting"
import { playerEquipment, rosterEquipmentAssignments} from "./player-equipment";

// 1. Fleets Relations
export const fleetsRelations = relations(fleets, ({ many }) => ({
    fleetMembers: many(fleetMembers),
}));

// 2. Fleet Members Relations
export const fleetMembersRelations = relations(fleetMembers, ({ one }) => ({
    fleet: one(fleets, {
        fields: [fleetMembers.fleetId],
        references: [fleets.id],
    }),
    rosterEntry: one(rosterEntries, {
        fields: [fleetMembers.rosterEntryId],
        references: [rosterEntries.id],
    }),
}));

// 3. Roster Entries Relations
export const rosterEntriesRelations = relations(rosterEntries, ({ one, many }) => ({
    // The key here is singular: 'fleetMember'
    fleetMember: one(fleetMembers),
    shipTemplate: one(shipTemplates, {
        fields: [rosterEntries.shipTemplateCode],
        references: [shipTemplates.code],
    }),
    equipmentAssignments: many(rosterEquipmentAssignments),
}));

// 1. An Assignment represents one Slot, which can hold one Player Equipment piece
export const rosterEquipmentAssignmentsRelations = relations(rosterEquipmentAssignments, ({ one }) => ({
    rosterEntry: one(rosterEntries, {
        fields: [rosterEquipmentAssignments.userId, rosterEquipmentAssignments.playerShipId],
        references: [rosterEntries.userId, rosterEntries.playerShipId],
    }),
    equipmentInstance: one(playerEquipment, {
        fields: [rosterEquipmentAssignments.playerEquipmentId],
        references: [playerEquipment.id],
    }),
}));


export const fleetPresetsRelations = relations(fleetPresets, ({ many }) => ({
    members: many(fleetPresetMembers),
}));


// Define relations for Fleet Members
// 2. Updated Fleet Members Relations (Now includes the ship/roster entry)
export const fleetPresetMembersRelations = relations(fleetPresetMembers, ({ one }) => ({
    preset: one(fleetPresets, {
        fields: [fleetPresetMembers.fleetPresetId],
        references: [fleetPresets.id],
    }),
    shipDetails: one(rosterEntries, {
        fields: [fleetPresetMembers.rosterEntryId],
        references: [rosterEntries.id],
    }),
}));


// 1. World Stages Relations
export const worldTemplatesRelations = relations(worldTemplates, ({ many }) => ({
    stages: many(worldStages),
}));


export const worldStagesRelations = relations(worldStages, ({ one, many }) => ({
    worldTemplate: one(worldTemplates, {
        fields: [worldStages.worldTemplateId],
        references: [worldTemplates.id],
    }),
    nodes: many(worldStageNodes),
    // Changed from routes to many branches
    branches: many(worldStageRouteBranches),
}));


// // 2. World Stage Nodes Relations
export const worldStageNodesRelations = relations(worldStageNodes, ({ one, many }) => ({
    stage: one(worldStages, {
        fields: [worldStageNodes.worldTemplateId, worldStageNodes.worldStageId],
        references: [worldStages.worldTemplateId, worldStages.id],
    }),
    encounterPool: one(enemyEncounterPools, {
        fields: [worldStageNodes.enemyEncounterPoolName],
        references: [enemyEncounterPools.name],
    }),
    // All paths leaving this specific node
    outgoingBranches: many(worldStageRouteBranches, { relationName: "node_outgoing_branches" }),
    // All paths that could lead to this specific node
    incomingBranches: many(worldStageRouteBranches, { relationName: "node_incoming_branches" }),

    //Link to battle rank drop-pool routing rules.
    nodeDrops: many(worldStageNodeDrops),
}));


// 3. World Stage Route Branches Relations
export const worldStageRouteBranchesRelations = relations(worldStageRouteBranches, ({ one }) => ({
    stage: one(worldStages, {
        fields: [worldStageRouteBranches.worldTemplateId, worldStageRouteBranches.worldStageId],
        references: [worldStages.worldTemplateId, worldStages.id],
    }),
    fromNode: one(worldStageNodes, {
        fields: [worldStageRouteBranches.worldTemplateId, worldStageRouteBranches.worldStageId, worldStageRouteBranches.fromNodeId],
        references: [worldStageNodes.worldTemplateId, worldStageNodes.worldStageId, worldStageNodes.id],
        relationName: "node_outgoing_branches",
    }),
    toNode: one(worldStageNodes, {
        fields: [worldStageRouteBranches.worldTemplateId, worldStageRouteBranches.worldStageId, worldStageRouteBranches.toNodeId],
        references: [worldStageNodes.worldTemplateId, worldStageNodes.worldStageId, worldStageNodes.id],
        relationName: "node_incoming_branches",
    }),
}));
// 2. Define the routing relationship for the junction table
export const worldStageNodeDropsRelations = relations(worldStageNodeDrops, ({ one }) => ({
    // Points directly back to its unique parent node via its compound identity
    node: one(worldStageNodes, {
        fields: [
            worldStageNodeDrops.worldTemplateId,
            worldStageNodeDrops.worldStageId,
            worldStageNodeDrops.worldStageNodeId
        ],
        references: [
            worldStageNodes.worldTemplateId,
            worldStageNodes.worldStageId,
            worldStageNodes.id
        ],
    }),
    // Points directly to the targeted drop pool container
    dropPool: one(dropPools, {
        fields: [worldStageNodeDrops.dropPoolId],
        references: [dropPools.id],
    }),
}));

// Enemy Templates Relations
export const enemyTemplatesRelations = relations(enemyTemplates, ({ many }) => ({
    slots: many(enemyTemplateEquipmentSlots),
}));

export const enemyTemplateEquipmentSlotsRelations = relations(enemyTemplateEquipmentSlots, ({ one }) => ({
    enemy: one(enemyTemplates, {
        fields: [enemyTemplateEquipmentSlots.enemyTemplateCode],
        references: [enemyTemplates.code],
    }),
    equipmentDetails: one(equipmentTemplates, {
        fields: [enemyTemplateEquipmentSlots.equipmentTemplateCode],
        references: [equipmentTemplates.id],
    }),
}));

export const enemyFleetsRelations = relations(enemyFleets, ({ many }) => ({
    members: many(enemyFleetMembers),
}));

export const enemyFleetMembersRelations = relations(enemyFleetMembers, ({ one }) => ({
    party: one(enemyFleets, {
        fields: [enemyFleetMembers.enemyFleetCode],
        references: [enemyFleets.code],
    }),
    enemyDetails: one(enemyTemplates, {
        fields: [enemyFleetMembers.enemyTemplateCode],
        references: [enemyTemplates.code],
    }),
}));

//World Node Encounters Relations

export const enemyEncounterPoolsRelations = relations(enemyEncounterPools, ({ many }) => ({
    variations: many(enemyEncounterPoolFleets),
}));

export const enemyEncounterPoolFleetsRelations = relations(enemyEncounterPoolFleets, ({ one }) => ({
    pool: one(enemyEncounterPools, {
        fields: [enemyEncounterPoolFleets.poolName],
        references: [enemyEncounterPools.id],
    }),
    partyDetails: one(enemyFleets, {
        fields: [enemyEncounterPoolFleets.enemyFleetCode],
        references: [enemyFleets.code],
    }),
}));

// =========================================================================
// 1. SHIP TEMPLATE RELATIONS
// =========================================================================
export const shipTemplatesRelations = relations(shipTemplates, ({ many }) => ({
    // Connects template to its explicit outbound mutation rules (System B)
    templateEvolutions: many(templateEvolutionRules, { relationName: "from_template" }),

    // Connects template to its explicit inbound mutation rules (System B)
    templateDemotions: many(templateEvolutionRules, { relationName: "to_template" }),
}));

// =========================================================================
// 2. SYSTEM A: CLASS EVOLUTION RELATIONS
// =========================================================================
export const classEvolutionRulesRelations = relations(classEvolutionRules, ({ many }) => ({
    // Relates a class progression rule to its multi-resource costs
    costs: many(classEvolutionCosts),
}));

export const classEvolutionCostsRelations = relations(classEvolutionCosts, ({ one }) => ({
    // Links the specific cost line item back to its parent class rule
    rule: one(classEvolutionRules, {
        fields: [classEvolutionCosts.ruleId],
        references: [classEvolutionRules.id],
    }),
}));

// =========================================================================
// 3. SYSTEM B: TEMPLATE EXCEPTION GRAPH RELATIONS
// =========================================================================
export const templateEvolutionRulesRelations = relations(templateEvolutionRules, ({ one, many }) => ({
    // Links back to the source ship template node
    fromTemplate: one(shipTemplates, {
        fields: [templateEvolutionRules.fromTemplateCode],
        references: [shipTemplates.code],
        relationName: "from_template",
    }),

    // Links back to the target destination template node
    toTemplate: one(shipTemplates, {
        fields: [templateEvolutionRules.toTemplateCode],
        references: [shipTemplates.code],
        relationName: "to_template",
    }),

    // Relates an exception mutation rule to its specific costs
    costs: many(templateEvolutionCosts),
}));

export const templateEvolutionCostsRelations = relations(templateEvolutionCosts, ({ one }) => ({
    // Links the specific cost line item back to its parent template rule
    rule: one(templateEvolutionRules, {
        fields: [templateEvolutionCosts.ruleId],
        references: [templateEvolutionRules.id],
    }),
}));


//Equipment Upgrade/Evolution Tables
export const equipmentTemplatesRelations = relations(equipmentTemplates, ({ many }) => ({
    stats: many(equipmentTemplateStats),
    upgradeStats: many(equipmentTemplateUpgradeStats),
    resourceCosts: many(equipmentTemplateUpgradeCosts),
    fodderCosts: many(equipmentTemplateUpgradeFodderCosts),

    // Maps outward to all possible evolution paths branching from this equipment
    // 1. Forward paths: What can this gear evolve INTO?
    evolutions: many(equipmentEvolutions, { relationName: "sourceEquipment" }),

    // 2. Backward paths: What gear did this evolve FROM?
    evolvedFrom: many(equipmentEvolutions, { relationName: "targetEquipment" }),
}));

export const equipmentTemplateStatsRelations = relations(equipmentTemplateStats, ({ one }) => ({
    equipmentTemplate: one(equipmentTemplates, {
        fields: [equipmentTemplateStats.equipmentTemplateCode],
        references: [equipmentTemplates.code],
    }),
}));

export const equipmentTemplateUpgradeStatsRelations = relations(equipmentTemplateUpgradeStats, ({ one }) => ({
    equipmentTemplate: one(equipmentTemplates, {
        fields: [equipmentTemplateUpgradeStats.equipmentTemplateCode],
        references: [equipmentTemplates.code],
    }),
}));

export const equipmentTemplateUpgradeCostsRelations = relations(equipmentTemplateUpgradeCosts, ({ one }) => ({
    equipmentTemplate: one(equipmentTemplates, {
        fields: [equipmentTemplateUpgradeCosts.equipmentTemplateCode],
        references: [equipmentTemplates.code],
    }),
}));

export const equipmentTemplateUpgradeFodderCostsRelations = relations(equipmentTemplateUpgradeFodderCosts, ({ one }) => ({
    equipmentTemplate: one(equipmentTemplates, {
        fields: [equipmentTemplateUpgradeFodderCosts.equipmentTemplateCode],
        references: [equipmentTemplates.code],
    }),
}));

export const equipmentEvolutionsRelations = relations(equipmentEvolutions, ({ one }) => ({
    sourceEquipment: one(equipmentTemplates, {
        fields: [equipmentEvolutions.sourceEquipmentTemplateCode],
        references: [equipmentTemplates.code],
        relationName: "sourceEquipment" // Matches 'evolutions'
    }),
    targetEquipment: one(equipmentTemplates, {
        fields: [equipmentEvolutions.targetEquipmentTemplateCode],
        references: [equipmentTemplates.code],
        relationName: "targetEquipment" // Matches 'evolvedFrom'
    }),
}));

export const equipmentRecipesRelations = relations(equipmentRecipes, ({ one }) => ({
    equipmentTemplate: one(equipmentTemplates, {
        fields: [equipmentRecipes.equipmentTemplateCode],
        references: [equipmentTemplates.code],
    }),
}));



//Player Equipment Relations
export const playerEquipmentRelations = relations(playerEquipment, ({ one }) => ({
    // Links a player's distinct weapon instance back to the static dictionary data
    template: one(equipmentTemplates, {
        fields: [playerEquipment.equipmentTemplateCode],
        references: [equipmentTemplates.code],
    }),

    // Links the item instance to the user who owns it
    owner: one(users, {
        fields: [playerEquipment.userId],
        references: [users.id],
    }),
}));



//Ship Crafting Relations
export const shipPoolAssignmentsRelations = relations(shipPoolAssignments, ({ many, one }) => ({
    biases: many(shipCraftingBiases),
    template: one(shipTemplates, {
        fields: [shipPoolAssignments.shipTemplateCode],
        references: [shipTemplates.code],
    }),
}));

export const shipCraftingBiasesRelations = relations(shipCraftingBiases, ({ one }) => ({
    assignment: one(shipPoolAssignments, {
        fields: [shipCraftingBiases.shipTemplateCode],
        references: [shipPoolAssignments.shipTemplateCode],
    }),
}));