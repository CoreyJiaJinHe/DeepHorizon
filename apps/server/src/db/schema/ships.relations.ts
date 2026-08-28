import { relations } from "drizzle-orm";
import { shipEquipmentRestrictions, shipTemplateEquipmentSlots, shipTemplates, classEvolutionRules, templateEvolutionRules, } from "./ships";
import { equipmentTemplates } from "./equipment";

// =========================================================================
// RELATIONS
// =========================================================================
// =========================================================================
// 1. SHIP TEMPLATE RELATIONS
// =========================================================================
export const shipTemplatesRelations = relations(shipTemplates, ({ many }) => ({
  equipmentSlots: many(shipTemplateEquipmentSlots),
  shipEquipmentRestrictions: many(shipEquipmentRestrictions),
  outgoingEvolutions: many(templateEvolutionRules, {
    relationName: "fromTemplateEvolutions",
  }),
  incomingEvolutions: many(templateEvolutionRules, {
    relationName: "toTemplateEvolutions",
  }),
}));
// =========================================================================
// 2. EQUIPMENT SLOTS RELATIONS
// =========================================================================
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
// =========================================================================
// 3. TEMPLATE EVOLUTION RULES (SYSTEM B)
// =========================================================================
// System A is omitted because it is not needed. 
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
// =========================================================================
// 4. RESTRICTIONS RELATIONS
// =========================================================================
export const shipEquipmentRestrictionsRelations = relations(
  shipEquipmentRestrictions,
  ({ one }) => ({
    shipTemplate: one(shipTemplates, {
      fields: [shipEquipmentRestrictions.shipTemplateCode],
      references: [shipTemplates.code],
    }),
  })
);