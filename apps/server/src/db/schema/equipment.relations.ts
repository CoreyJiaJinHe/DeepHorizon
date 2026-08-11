// ======================================================================
// 🌟 DRIZZLE RELATIONS DEFINITIONS
// ======================================================================

import { relations } from "drizzle-orm";
import { equipmentTemplates,
    equipmentRecipes,
    equipmentTemplateUpgradeFodderCosts,
    equipmentEvolutions,
    equipmentEvolutionFodderCosts,
 } from "./equipment";

export const equipmentTemplatesRelations = relations(equipmentTemplates, ({ one, many }) => ({
    // Crafting Recipe (1-to-1)
    recipe: one(equipmentRecipes, {
        fields: [equipmentTemplates.code],
        references: [equipmentRecipes.equipmentTemplateCode],
        relationName: "equipmentRecipe",
    }),

    // Fodder Costs where THIS gear is being upgraded (1-to-many)
    upgradeFodderCosts: many(equipmentTemplateUpgradeFodderCosts, {
        relationName: "mainEquipmentFodderCosts",
    }),

    // Fodder Usage where THIS gear is sacrificed/consumed during linear upgrades (1-to-many)
    usedAsFodderInUpgrade: many(equipmentTemplateUpgradeFodderCosts, {
        relationName: "sacrificedFodderEquipment",
    }),

    // 🌟 Fodder Usage where THIS gear is sacrificed/consumed during evolution (1-to-many)
    usedAsFodderInEvolution: many(equipmentEvolutionFodderCosts, {
        relationName: "sacrificedEvolutionFodderEquipment",
    }),

    // Branching Evolutions where THIS item is the source (evolves INTO target)
    evolvesInto: many(equipmentEvolutions, {
        relationName: "sourceEvolution",
    }),

    // Branching Evolutions where THIS item is the target (evolved FROM source)
    evolvedFrom: many(equipmentEvolutions, {
        relationName: "targetEvolution",
    }),
}));
// ----------------------------------------------------------------------
// 2. Equipment Evolutions Relations
// ----------------------------------------------------------------------
export const equipmentEvolutionsRelations = relations(equipmentEvolutions, ({ one, many }) => ({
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
    // 🌟 Specific item/fodder requirements needed for THIS evolution path
    evolutionFodderCosts: many(equipmentEvolutionFodderCosts, {
        relationName: "evolutionFodderRequirements",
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

// ----------------------------------------------------------------------
// 5. Equipment Evolution Fodder Costs Relations
// ----------------------------------------------------------------------
export const equipmentEvolutionFodderCostsRelations = relations(
    equipmentEvolutionFodderCosts,
    ({ one }) => ({
        // Link back to the parent Evolution rule
        evolution: one(equipmentEvolutions, {
            fields: [equipmentEvolutionFodderCosts.evolutionId],
            references: [equipmentEvolutions.id],
            relationName: "evolutionFodderRequirements",
        }),

        // Link back to the equipment being sacrificed as fodder
        fodderEquipmentTemplate: one(equipmentTemplates, {
            fields: [equipmentEvolutionFodderCosts.fodderEquipmentTemplateCode], 
            references: [equipmentTemplates.code],
            relationName: "sacrificedEvolutionFodderEquipment",
        }),
    })
);