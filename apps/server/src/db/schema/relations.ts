import { relations } from "drizzle-orm";
import { users } from "./users"; // Adjust paths to your actual files
import { shipTemplates } from "./ships";
import { fleets, fleetMembers } from "./fleets";
import { rosterEntries, shipLimitBreakEvents, shipLuckGrowthEvents } from "./roster";
import { fleetPresetMembers, fleetPresets } from "./presets"
import { worldTemplates,worldStages ,worldStageNodes,worldStageRoutes} from "./world";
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
// export const rosterEntriesRelations = relations(rosterEntries, ({ many }) => ({
//     presetMemberships: many(fleetPresetMembers),
// }));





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
    routes: many(worldStageRoutes),
}));


// 2. World Stage Nodes Relations
export const worldStageNodesRelations = relations(worldStageNodes, ({ one, many }) => ({
    stage: one(worldStages, {
        fields: [worldStageNodes.worldTemplateId, worldStageNodes.worldStageId],
        references: [worldStages.worldTemplateId, worldStages.id],
    }),
    fromRoute: one(worldStageRoutes, {
        fields: [worldStageNodes.worldTemplateId, worldStageNodes.worldStageId, worldStageNodes.id],
        references: [worldStageRoutes.worldTemplateId, worldStageRoutes.worldStageId, worldStageRoutes.fromNodeId],
    }),
    asSuccessDestination: many(worldStageRoutes, { relationName: "success_paths" }),
    asFailureDestination: many(worldStageRoutes, { relationName: "failure_paths" }),
}));


// 3. World Stage Routes Relations
export const worldStageRoutesRelations = relations(worldStageRoutes, ({ one }) => ({
    stage: one(worldStages, {
        fields: [worldStageRoutes.worldTemplateId, worldStageRoutes.worldStageId],
        references: [worldStages.worldTemplateId, worldStages.id],
    }),
    fromNode: one(worldStageNodes, {
        fields: [worldStageRoutes.worldTemplateId, worldStageRoutes.worldStageId, worldStageRoutes.fromNodeId],
        references: [worldStageNodes.worldTemplateId, worldStageNodes.worldStageId, worldStageNodes.id],
    }),
    successNode: one(worldStageNodes, {
        fields: [worldStageRoutes.worldTemplateId, worldStageRoutes.worldStageId, worldStageRoutes.successNodeId],
        references: [worldStageNodes.worldTemplateId, worldStageNodes.worldStageId, worldStageNodes.id],
        relationName: "success_paths",
    }),
    failureNode: one(worldStageNodes, {
        fields: [worldStageRoutes.worldTemplateId, worldStageRoutes.worldStageId, worldStageRoutes.failureNodeId],
        references: [worldStageNodes.worldTemplateId, worldStageNodes.worldStageId, worldStageNodes.id],
        relationName: "failure_paths",
    }),
}));
