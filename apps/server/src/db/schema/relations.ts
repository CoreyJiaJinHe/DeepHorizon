import { relations } from "drizzle-orm";
import { users } from "./users"; // Adjust paths to your actual files
import {
    shipTemplates,
    classEvolutionRules,
    templateEvolutionRules,
} from "./ships";
import { fleets, fleetMembers } from "./fleets";
import { rosterEntries, shipLimitBreakEvents, shipLuckGrowthEvents } from "./roster";
import { fleetPresetMembers, fleetPresets } from "./presets"
import {
    equipmentRecipes,
    equipmentTemplates,
} from "./equipment"
import { worldTemplates, worldStages, worldStageNodes, worldStageRouteBranches, worldStageNodeDrops } from "./world";
import { enemyTemplates, enemyTemplateEquipmentSlots, enemyFleets, enemyFleetMembers } from "./enemies"
import { enemyEncounterPoolFleets, enemyEncounterPools } from "./enemyEncounter"
import { dropPools } from "./ships-drop-pool"
import { shipPoolAssignments, shipCraftingBiases } from "./ships-crafting"
import { playerDiscoveredEquipment, playerEquipment, rosterEquipmentAssignments} from "./player-equipment";
import { playerRepairDocks } from "./repair";
import { expeditionEquipmentRequirements, expeditionPrerequisites, expeditionRewardModifiers, expeditionRewards, expeditionShipTypeRequirements, expeditionStatRequirements, expeditionTemplates, operationClearLogs, playerExpeditionProgression, playerExpeditionRunRewards, playerExpeditionRuns, playerProfiles, playerWorldProgression } from "../schema";



export const usersRelations = relations(users, ({ one }) => ({
    playerProfile: one(playerProfiles, {
        fields: [users.id],
        references: [playerProfiles.userId],
    }),
}));

export const playerProfilesRelations = relations(playerProfiles, ({ one }) => ({
    user: one(users, {
        fields: [playerProfiles.userId],
        references: [users.id],
    }),
}));

// 1. Fleets Relations
// 2. Fleet Members Relations

export * from './fleets.relations'

export const playerRepairDocksRelations = relations(playerRepairDocks, ({ one }) => ({
    rosterEntry: one(rosterEntries, {
        fields: [playerRepairDocks.userId, playerRepairDocks.playerShipId],
        references: [rosterEntries.userId, rosterEntries.playerShipId],
    }),
}));

// 3. Roster Entries Relations
export const rosterEntriesRelations = relations(rosterEntries, ({ one, many }) => ({
    // The key here is singular: 'fleetMember'
    fleetMember: one(fleetMembers, {
        fields: [rosterEntries.id],
        references: [fleetMembers.rosterEntryId], // Adjust this to match your actual column name in fleet_members
    }),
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

// 2. World Stages Relations
export const worldStagesRelations = relations(worldStages, ({ one, many }) => ({
    worldTemplate: one(worldTemplates, {
        fields: [worldStages.worldTemplateId],
        references: [worldTemplates.id],
    }),
    nodes: many(worldStageNodes),
    branches: many(worldStageRouteBranches),
    playerProgressions: many(playerWorldProgression),
    operationClearLogs: many(operationClearLogs),
}));

// 3. Player World Progression Relations (Handles composite foreign keys to worldStages)
export const playerWorldProgressionRelations = relations(playerWorldProgression, ({ one }) => ({
    user: one(users, {
        fields: [playerWorldProgression.userId],
        references: [users.id],
    }),
    worldStage: one(worldStages, {
        fields: [playerWorldProgression.worldTemplateId, playerWorldProgression.worldStageId],
        references: [worldStages.worldTemplateId, worldStages.id],
    }),
}));

// 4. Operation Clear Logs Relations (Handles composite foreign keys to worldStages)
export const operationClearLogsRelations = relations(operationClearLogs, ({ one }) => ({
    user: one(users, {
        fields: [operationClearLogs.userId],
        references: [users.id],
    }),
    worldStage: one(worldStages, {
        fields: [operationClearLogs.worldTemplateId, operationClearLogs.worldStageId],
        references: [worldStages.worldTemplateId, worldStages.id],
    }),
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
export * from './ships.relations'

export * from './equipment.relations'


//Player Equipment Relations
export const playerEquipmentRelations = relations(playerEquipment, ({ one, many}) => ({
    // Links a player's distinct weapon instance back to the static dictionary data
    template: one(equipmentTemplates, {
        fields: [playerEquipment.equipmentTemplateCode],
        references: [equipmentTemplates.code],
    }),
    assignments: many(rosterEquipmentAssignments),
    // Links the item instance to the user who owns it
    owner: one(users, {
        fields: [playerEquipment.userId],
        references: [users.id],
    }),
}));

// 1. Relate playerDiscoveredEquipment to equipmentTemplates
export const playerDiscoveredEquipmentRelations = relations(playerDiscoveredEquipment, ({ one }) => ({
    equipmentTemplate: one(equipmentTemplates, {
        fields: [playerDiscoveredEquipment.equipmentTemplateCode],
        references: [equipmentTemplates.code],
    }),
}));

// 2. Relate equipmentTemplates to recipes and player discoveries
export const equipmentTemplatesRelations = relations(equipmentTemplates, ({ one, many }) => ({
    recipe: one(equipmentRecipes, {
        fields: [equipmentTemplates.code],
        references: [equipmentRecipes.equipmentTemplateCode],
    }),
    playerDiscoveries: many(playerDiscoveredEquipment),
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

// Expedition Relations

export const expeditionTemplatesRelations = relations(expeditionTemplates, ({ many }) => ({
    rewards: many(expeditionRewards),
    shipTypeRequirements: many(expeditionShipTypeRequirements),
    statRequirements: many(expeditionStatRequirements),
    equipmentRequirements: many(expeditionEquipmentRequirements),
    rewardModifiers: many(expeditionRewardModifiers),
    runs: many(playerExpeditionRuns),
    progressions: many(playerExpeditionProgression),
    // Prerequisites where this expedition is the target/dependent
    prerequisites: many(expeditionPrerequisites, { relationName: "expeditionPrerequisites" }),
    // Prerequisites where this expedition acts as the required condition for other expeditions
    requiredFor: many(expeditionPrerequisites, { relationName: "requiredExpeditionPrerequisites" }),
}));

export const expeditionRewardsRelations = relations(expeditionRewards, ({ one }) => ({
    template: one(expeditionTemplates, {
        fields: [expeditionRewards.expeditionTemplateId],
        references: [expeditionTemplates.id],
    }),
}));

export const expeditionShipTypeRequirementsRelations = relations(expeditionShipTypeRequirements, ({ one }) => ({
    template: one(expeditionTemplates, {
        fields: [expeditionShipTypeRequirements.expeditionTemplateId],
        references: [expeditionTemplates.id],
    }),
}));

export const expeditionStatRequirementsRelations = relations(expeditionStatRequirements, ({ one }) => ({
    template: one(expeditionTemplates, {
        fields: [expeditionStatRequirements.expeditionTemplateId],
        references: [expeditionTemplates.id],
    }),
}));

export const expeditionEquipmentRequirementsRelations = relations(expeditionEquipmentRequirements, ({ one }) => ({
    template: one(expeditionTemplates, {
        fields: [expeditionEquipmentRequirements.expeditionTemplateId],
        references: [expeditionTemplates.id],
    }),
}));

export const expeditionRewardModifiersRelations = relations(expeditionRewardModifiers, ({ one }) => ({
    template: one(expeditionTemplates, {
        fields: [expeditionRewardModifiers.expeditionTemplateId],
        references: [expeditionTemplates.id],
    }),
}));

export const playerExpeditionRunsRelations = relations(playerExpeditionRuns, ({ one, many }) => ({
    user: one(users, {
        fields: [playerExpeditionRuns.userId],
        references: [users.id],
    }),
    fleet: one(fleets, {
        fields: [playerExpeditionRuns.fleetId],
        references: [fleets.id],
    }),
    template: one(expeditionTemplates, {
        fields: [playerExpeditionRuns.expeditionTemplateId],
        references: [expeditionTemplates.id],
    }),
    rewards: many(playerExpeditionRunRewards),
}));

export const playerExpeditionRunRewardsRelations = relations(playerExpeditionRunRewards, ({ one }) => ({
    run: one(playerExpeditionRuns, {
        fields: [playerExpeditionRunRewards.playerExpeditionRunId],
        references: [playerExpeditionRuns.id],
    }),
}));

export const expeditionPrerequisitesRelations = relations(expeditionPrerequisites, ({ one }) => ({
    expedition: one(expeditionTemplates, {
        fields: [expeditionPrerequisites.expeditionTemplateId],
        references: [expeditionTemplates.id],
        relationName: "expeditionPrerequisites",
    }),
    requiredExpedition: one(expeditionTemplates, {
        fields: [expeditionPrerequisites.requiredExpeditionTemplateId],
        references: [expeditionTemplates.id],
        relationName: "requiredExpeditionPrerequisites",
    }),
    requiredWorld: one(worldTemplates, {
        fields: [expeditionPrerequisites.requiredWorldTemplateId],
        references: [worldTemplates.id],
    }),
}));