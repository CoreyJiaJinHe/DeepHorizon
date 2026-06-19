import { relations } from "drizzle-orm";
import { users } from "./users"; // Adjust paths to your actual files
import { shipTemplates, shipEvolution,shipEvolutionUpgradeCosts } from "./ships";
import { fleets, fleetMembers } from "./fleets";
import { rosterEntries, shipLimitBreakEvents, shipLuckGrowthEvents } from "./roster";
import { fleetPresetMembers, fleetPresets } from "./presets"
import {equipmentTemplates, equipmentTemplateStats, 
    equipmentTemplateUpgradeStats, equipmentTemplateUpgradeCosts, 
    equipmentTemplateUpgradeFodderCosts, equipmentEvolutions, equipmentRecipes} from "./equipment"
import { worldTemplates,worldStages ,worldStageNodes, worldStageRouteBranches, worldStageNodeDrops} from "./world";
import {enemyTemplates,enemyTemplateEquipmentSlots, enemyFleets, enemyFleetMembers} from "./enemies"
import {enemyEncounterPoolFleets, enemyEncounterPools} from "./enemyEncounter"
import {dropPools} from "./ships-drop-pool"
import { playerEquipment } from "./player-equipment";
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
export const rosterEntriesRelations = relations(rosterEntries, ({ one }) => ({
    // The key here is singular: 'fleetMember'
    fleetMember: one(fleetMembers), 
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


// Ship Remodel/Evolution Relations
export const shipTemplatesRelations = relations(shipTemplates, ({ many }) => ({
    // A single ship template can evolve into multiple different ships (branching paths)
    evolutions: many(shipEvolution, { relationName: "from_template" }),
    // A single ship template could be the result of multiple different paths
    demotions: many(shipEvolution, { relationName: "to_template" }),
}));

// 2. Relations for the Evolution Table
export const shipEvolutionRelations = relations(shipEvolution, ({ one, many }) => ({
    // Links back to the source ship template
    fromTemplate: one(shipTemplates, {
        fields: [shipEvolution.fromTemplateCode],
        references: [shipTemplates.code],
        relationName: "from_template",
    }),
    // Links back to the target upgraded ship template
    toTemplate: one(shipTemplates, {
        fields: [shipEvolution.toTemplateCode],
        references: [shipTemplates.code],
        relationName: "to_template",
    }),
    // Links to the multi-resource costs required for this specific evolution
    costs: many(shipEvolutionUpgradeCosts),

    // Ships that can evolve INTO this ship
    preEvolutions: many(shipEvolution, { relationName: "to_template" }),
    
    // Ships that this ship can evolve INTO
    upgrades: many(shipEvolution, { relationName: "from_template" }),
}));

// 3. Relations for the Upgrade Costs Table
export const shipEvolutionUpgradeCostsRelations = relations(shipEvolutionUpgradeCosts, ({ one }) => ({
    // Many cost entries point back to a single evolution action
    evolution: one(shipEvolution, {
        fields: [shipEvolutionUpgradeCosts.shipEvolutionId],
        references: [shipEvolution.id],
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