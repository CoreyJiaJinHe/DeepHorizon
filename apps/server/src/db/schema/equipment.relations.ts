// ======================================================================
// 🌟 DRIZZLE RELATIONS DEFINITIONS
// ======================================================================

import { relations } from "drizzle-orm";
import { equipmentTemplates, equipmentRecipes, equipmentTemplateUpgradeFodderCosts, equipmentEvolutions } from "./equipment";

export const equipmentTemplatesRelations = relations(equipmentTemplates, ({ one, many }) => ({
    // 1. Crafting Recipe (1-to-1)
    recipe: one(equipmentRecipes, {
        fields: [equipmentTemplates.code],
        references: [equipmentRecipes.equipmentTemplateCode],
        relationName: "equipmentRecipe",
    }),

    // 2. Fodder Costs where THIS gear is the one being upgraded (1-to-many)
    upgradeFodderCosts: many(equipmentTemplateUpgradeFodderCosts, {
        relationName: "mainEquipmentFodderCosts",
    }),

    // 3. Fodder Usage where THIS gear is being sacrificed/consumed for another item (1-to-many)
    usedAsFodderIn: many(equipmentTemplateUpgradeFodderCosts, {
        relationName: "sacrificedFodderEquipment",
    }),

    // 4. Branching Evolutions where THIS item is the source (evolves INTO target)
    evolvesInto: many(equipmentEvolutions, {
        relationName: "sourceEvolution",
    }),

    // 5. Branching Evolutions where THIS item is the target (evolved FROM source)
    evolvedFrom: many(equipmentEvolutions, {
        relationName: "targetEvolution",
    }),
}));
// ----------------------------------------------------------------------
// 2. Equipment Evolutions Relations
// ----------------------------------------------------------------------
export const equipmentEvolutionsRelations = relations(equipmentEvolutions, ({ one }) => ({
    sourceEquipment: one(equipmentTemplates, {
        fields: [equipmentEvolutions.sourceEquipmentTemplateCode],
        references: [equipmentTemplates.code],
        relationName: "sourceEvolution",
    }),
    targetEquipment: one(equipmentTemplates, {
        fields: [equipmentEvolutions.targetEquipmentTemplateCode],
        references: [equipmentTemplates.code],
        relationName: "targetEvolution",
    }),
}));
// ----------------------------------------------------------------------
// 3. Fodder Costs Relations
// ----------------------------------------------------------------------
export const equipmentTemplateUpgradeFodderCostsRelations = relations(
    equipmentTemplateUpgradeFodderCosts,
    ({ one }) => ({
        equipmentTemplate: one(equipmentTemplates, {
            fields: [equipmentTemplateUpgradeFodderCosts.equipmentTemplateCode],
            references: [equipmentTemplates.code],
            relationName: "mainEquipmentFodderCosts",
        }),
        fodderEquipmentTemplate: one(equipmentTemplates, {
            fields: [equipmentTemplateUpgradeFodderCosts.fodderEquipmentTemplateCode],
            references: [equipmentTemplates.code],
            relationName: "sacrificedFodderEquipment",
        }),
    })
);
// ----------------------------------------------------------------------
// 4. Recipe Relations
// ----------------------------------------------------------------------
export const equipmentRecipesRelations = relations(equipmentRecipes, ({ one }) => ({
    equipmentTemplate: one(equipmentTemplates, {
        fields: [equipmentRecipes.equipmentTemplateCode],
        references: [equipmentTemplates.code],
        relationName: "equipmentRecipe",
    }),
}));