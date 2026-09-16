import React from 'react';
import styles from './EquipmentRecipeCard.module.css';

import {
    EQUIPMENT_TAG_LABELS,
} from '@deephorizon/shared'; // Adjust path according to your structure
import type { EquipmentRecipeData } from './types';

interface EquipmentRecipeCardProps {
    recipe: EquipmentRecipeData | null;
    showRareEarths: boolean;
    onCraft: (recipe: EquipmentRecipeData) => void;
    isCrafting: boolean;
    canAfford: boolean;
}


export const EquipmentRecipeCard = ({
    recipe,
    showRareEarths,
    onCraft,
    isCrafting,
    canAfford,
}: EquipmentRecipeCardProps) => {
    if (!recipe) {
        return <div className={styles.equipmentRecipeCardBlank}>Blank Page</div>;
    }

    const costs = recipe.recipe?.costs;
    const isDiscovered = recipe.isDiscovered;

    const formatCost = (val?: number) => {
        if (!isDiscovered ) return "???";
        if (val === undefined || val === null) return 0;
        return val;
    };

    const isButtonDisabled = !isDiscovered || isCrafting || !canAfford;

    return (
        <div className={styles.equipmentRecipeCardContainer}>
            <div>
                {/* Header */}
                <div className={styles.equipmentRecipeCardHeader}>
                    <div className={styles.equipmentRecipeCardTitleRow}>
                        <h3 className={styles.equipmentRecipeCardTitle}>
                            {isDiscovered ? recipe.name : "??? Unknown Recipe"}
                        </h3>
                        <span className={styles.equipmentRecipeCardTypeTag}>
                            {EQUIPMENT_TAG_LABELS[recipe.type] || recipe.type}
                        </span>
                    </div>
                    <div className={styles.equipmentRecipeCardRarity}>
                        Rarity: {isDiscovered ? "★".repeat(Math.min(5, Math.max(1, recipe.rarity))) : "???"}
                    </div>
                </div>

                {/* Image & Description Layout */}
                <div className={styles.equipmentRecipeCardBody}>
                    {/* Fixed 100x100 Image Box */}
                    <div className={styles.equipmentRecipeCardImageBox}>
                        {isDiscovered ? (
                            <img
                                src={recipe.imageUrl || `/assets/equipment/${recipe.equipmentTemplateCode}.png`}
                                alt={recipe.name}
                                className={styles.equipmentRecipeCardImage}
                                onError={(e) => {
                                    (e.target as HTMLImageElement).style.display = 'none';
                                }}
                            />
                        ) : (
                            <span className={styles.equipmentRecipeCardUnknownSymbol}>?</span>
                        )}
                    </div>

                    {/* Description */}
                    <p className={styles.equipmentRecipeCardDescription}>
                        {isDiscovered
                            ? recipe.description || "No detailed description available."
                            : "This crafting specification has not yet been discovered."}
                    </p>
                </div>
            </div>

            {/* Bottom Actions Area */}
            <div className={styles.equipmentRecipeCardActionsArea}>
                {/* Resource Costs Box */}
                <div className={styles.equipmentRecipeCardCostsBox}>
                    <span className={styles.equipmentRecipeCardCostsTitle}>
                        Required Resources
                    </span>
                    <div className={styles.equipmentRecipeCardCostsGrid}>
                        <div className={styles.equipmentRecipeCardCostRow}>
                            <span className={styles.equipmentRecipeCardCostLabel}>Fuel:</span>
                            <span className={styles.equipmentRecipeCardCostValue}>
                                {formatCost(costs?.fuel)}
                            </span>
                        </div>
                        <div className={styles.equipmentRecipeCardCostRow}>
                            <span className={styles.equipmentRecipeCardCostLabel}>Ammo:</span>
                            <span className={styles.equipmentRecipeCardCostValue}>
                                {formatCost(costs?.ammo)}
                            </span>
                        </div>
                        <div className={styles.equipmentRecipeCardCostRow}>
                            <span className={styles.equipmentRecipeCardCostLabel}>Steel:</span>
                            <span className={styles.equipmentRecipeCardCostValue}>
                                {formatCost(costs?.steel)}
                            </span>
                        </div>
                        <div className={styles.equipmentRecipeCardCostRow}>
                            <span className={styles.equipmentRecipeCardCostLabel}>Bauxite:</span>
                            <span className={styles.equipmentRecipeCardCostValue}>
                                {formatCost(costs?.bauxite)}
                            </span>
                        </div>
                        {showRareEarths && (
                            <div className={styles.equipmentRecipeCardCostRareEarthsRow}>
                                <span className={styles.equipmentRecipeCardCostLabel}>
                                    Rare Earths:
                                </span>
                                <span className={styles.equipmentRecipeCardCostValue}>
                                    {formatCost(costs?.rareEarths)}
                                </span>
                            </div>
                        )}
                    </div>
                </div>

                {/* Craft Button */}
                <button
                    onClick={() => onCraft(recipe)}
                    disabled={isButtonDisabled}
                    className={styles.equipmentRecipeCardCraftButton}
                >
                    {isCrafting
                        ? 'Assembly in Progress...'
                        : isDiscovered
                            ? 'Assemble Equipment'
                            : 'Recipe Locked'}
                </button>
            </div>
        </div>
    );
};