import { relations } from "drizzle-orm";
import { shipEquipmentRestrictions, shipTemplateEquipmentSlots, shipTemplates, templateEvolutionRules } from "./ships-v2";
import { equipmentTemplates } from "./equipment-v2";

// =========================================================================
// RELATIONS
// =========================================================================

export const shipTemplatesRelations = relations(shipTemplates, ({ many }) => ({
  equipmentSlots: many(shipTemplateEquipmentSlots),
  equipmentRestrictions: many(shipEquipmentRestrictions),
  outgoingEvolutions: many(templateEvolutionRules, {
    relationName: "fromTemplateEvolutions",
  }),
  incomingEvolutions: many(templateEvolutionRules, {
    relationName: "toTemplateEvolutions",
  }),
}));

export const shipTemplateEquipmentSlotsRelations = relations(
  shipTemplateEquipmentSlots,
  ({ one }) => ({
    shipTemplate: one(shipTemplates, {
      fields: [shipTemplateEquipmentSlots.shipTemplateCode],
      references: [shipTemplates.code],
    }),
    defaultEquipmentTemplate: one(equipmentTemplates, {
      fields: [shipTemplateEquipmentSlots.defaultEquipmentTemplateCode],
      references: [equipmentTemplates.code],
    }),
  })
);

export const templateEvolutionRulesRelations = relations(
  templateEvolutionRules,
  ({ one }) => ({
    fromTemplate: one(shipTemplates, {
      fields: [templateEvolutionRules.fromTemplateCode],
      references: [shipTemplates.code],
      relationName: "fromTemplateEvolutions",
    }),
    toTemplate: one(shipTemplates, {
      fields: [templateEvolutionRules.toTemplateCode],
      references: [shipTemplates.code],
      relationName: "toTemplateEvolutions",
    }),
  })
);

export const shipEquipmentRestrictionsRelations = relations(
  shipEquipmentRestrictions,
  ({ one }) => ({
    shipTemplate: one(shipTemplates, {
      fields: [shipEquipmentRestrictions.shipTemplateCode],
      references: [shipTemplates.code],
    }),
  })
);