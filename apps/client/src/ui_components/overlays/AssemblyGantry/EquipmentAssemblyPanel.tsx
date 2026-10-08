import React, { useState, useEffect, useMemo, useRef } from 'react';
import { type BaseApiPropsRareEarthsExtended, type EquipmentRecipeData, type CraftResultItem  } from './types'
import {
    EQUIPMENT_TAG,
    EQUIPMENT_TAG_LABELS,
} from '@deephorizon/shared'; // Adjust path according to your structure
import { usePagination } from '../../../hooks/useTablePagination.ts'
import { ResourceInputPanel, type ResourceInputState } from '../../shared_components/ResourceInputPanel.tsx';

import { EquipmentRecipeCard } from './EquipmentRecipeCard.tsx'
import { EquipmentConstructFinishModal } from './EquipmentConstructFinishModal.tsx'
import styles from './EquipmentAssemblyPanel.module.css'
import { useGameInventoryData } from '../../../context/InventoryDataContext.tsx';
//TODO: Incorporate the InventoryDataContext here. Disable crafting buttons if resources are insufficient.
export const EquipmentAssemblyPanel = ({
    apiUrl,
    isLoading,
    setIsLoading,
    error,
    setError,
    showRareEarths }: BaseApiPropsRareEarthsExtended) => {
    const { resources, fetchResources } = useGameInventoryData();


    const [craftingRecipes, setCraftingRecipes] = useState<EquipmentRecipeData[]>([]);
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>('all');
    const [onlyDiscovered, setOnlyDiscovered] = useState<boolean>(false);
    const [isCrafting, setIsCrafting] = useState<boolean>(false);

    const [isRandomPanelOpen, setIsRandomPanelOpen] = useState<boolean>(false);

    const bookRef = useRef<HTMLDivElement>(null);
    // Fetch Player Recipes
    useEffect(() => {
        const fetchPlayerCraftingRecipes = async () => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await fetch(`${apiUrl}/api/player/discovered-crafting-recipes`, {
                    method: 'GET',
                    credentials: 'include',
                });
                if (!response.ok) {
                    throw new Error(`Failed to fetch craftable recipes: ${response.statusText}`);
                }
                const data = await response.json();
                if (data.success) {
                    setCraftingRecipes(data.data);
                } else {
                    throw new Error("Invalid API response format");
                }
            } catch (err) {
                console.error('Error fetching equipment recipe data:', err);
                setError('Failed to load equipment recipe data.');
            } finally {
                setIsLoading(false);
            }
        };

        fetchPlayerCraftingRecipes();
    }, [apiUrl, setError, setIsLoading]);

    // Filter Logic
    const filteredRecipes = useMemo(() => {
        return craftingRecipes.filter((item) => {
            // Filter by name search
            if (searchQuery.trim() !== '') {
                const term = searchQuery.toLowerCase().trim();
                const recipeName = item.isDiscovered ? item.name.toLowerCase() : 'unknown recipe';
                if (!recipeName.includes(term)) {
                    return false;
                }
            }

            // Hide rare earths recipes if flag is false
            if (!showRareEarths && item.recipe?.costs?.rareEarths !== undefined && item.recipe.costs.rareEarths > 0) {
                return false;
            }

            // Filter by discovery state
            if (onlyDiscovered && !item.isDiscovered) {
                return false;
            }

            // Filter by type tag
            if (selectedTypeFilter !== 'all' && item.type !== selectedTypeFilter) {
                return false;
            }

            return true;
        });
    }, [craftingRecipes, searchQuery, showRareEarths, onlyDiscovered, selectedTypeFilter]);


    // Pagination Hook (2 items per spread - left and right page)
    const {
        currentPage,
        setCurrentPage,
        totalPages,
        displayedItems,
        handleWheelPagination
    } = usePagination<EquipmentRecipeData>({
        items: filteredRecipes,
        itemsPerPage: 2
    });
    useEffect(() => {
        const bookElement = bookRef.current;
        if (!bookElement) return;

        const onWheel = (e: WheelEvent) => {
            // Cast native WheelEvent to React.WheelEvent to satisfy TypeScript
            handleWheelPagination(e as unknown as React.WheelEvent<HTMLDivElement>);
        };

        bookElement.addEventListener('wheel', onWheel, { passive: false });
        return () => {
            bookElement.removeEventListener('wheel', onWheel);
        };
    }, [handleWheelPagination]);


    // Backend Craft Action Stub
    const [craftResults, setCraftResults] = useState<CraftResultItem[]>([]);
    const [isCraftResultPanelOpen, setIsCraftResultPanelOpen] = useState<boolean>(false);

    const handleCraftEquipment = async (recipe: EquipmentRecipeData, count: number = 1) => {
        if (!recipe.isDiscovered || isCrafting) return;

        setIsCrafting(true);
        try {
            console.log(`[CRAFTING-EQUIPMENT] Crafting item with template code: ${recipe.equipmentTemplateCode}`);
            const response = await fetch(`${apiUrl}/api/player/craft-specific-equipment`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body: JSON.stringify({ equipmentTemplateCode: recipe.equipmentTemplateCode, count })
                })
            const resBody = await response.json();
            if (response.ok && resBody.success && resBody.data) {
                // Normalize single object or array into an array
                const normalizedResults = Array.isArray(resBody.data)
                    ? resBody.data
                    : [resBody.data];

                setCraftResults(normalizedResults);
                setIsCraftResultPanelOpen(true);
                fetchResources(); 
            } else {
                setError(resBody.message || 'Failed to craft equipment.');
            }
            // Open modal regardless so user sees success details or the failure refund message
            setIsCraftResultPanelOpen(true);
        } catch (err) {
            console.error('Error crafting equipment:', err);
            setError('Error processing craft request.');
            setIsCraftResultPanelOpen(true);
        } finally {
            setIsCrafting(false);
        }
    };
    // Backend Random Craft Submit Action
    const handleRandomCraft = async (resources: ResourceInputState, count: number = 1) => {
        if (isCrafting) return;

        setIsCrafting(true);
        try {
            console.log('Submitting Random Crafting Resources:', resources);
            const response = await fetch(`${apiUrl}/api/player/craft-random-equipment`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body: JSON.stringify({
                        ...resources,
                        count
                    })
                })
            const resBody = await response.json();
            console.log("resBody", resBody)
            if (response.ok && resBody.success && Array.isArray(resBody.data)) {
                setCraftResults(resBody.data);
                setIsCraftResultPanelOpen(true);
                fetchResources(); 
            } else {
                setError(resBody.message || 'Failed to process random craft request.');
                setCraftResults(
                    Array.from({ length: count }, () => ({
                        outcome: 'TOTAL_FAILURE',
                        equipmentTemplateCode: 'UNKNOWN',
                        name: null,
                        description: null,
                        rarity: null,
                        type: null,
                    }))
                );
                setIsCraftResultPanelOpen(true);
            }

            // Open modal regardless so user sees success details or the failure refund message
            setIsCraftResultPanelOpen(true);
        } catch (err) {
            console.error('Error crafting equipment:', err);
            setError('Error processing craft request.');

            setCraftResults(
                Array.from({ length: count }, () => ({
                    outcome: 'TOTAL_FAILURE',
                    equipmentTemplateCode: 'UNKNOWN',
                    name: null,
                    description: null,
                    rarity: null,
                    type: null,
                }))
            );
            setIsCraftResultPanelOpen(true);
        } finally {
            setIsCrafting(false);
        }
    };
    const canAffordRecipe = (recipe: EquipmentRecipeData | null, count: number = 1): boolean => {
    if (!recipe?.recipe?.costs) return false;
    const costs = recipe.recipe.costs;

    const fuelCost = (costs.fuel ?? 0) * count;
    const ammoCost = (costs.ammo ?? 0) * count;
    const steelCost = (costs.steel ?? 0) * count;
    const bauxiteCost = (costs.bauxite ?? 0) * count;
    const rareEarthsCost = showRareEarths ? (costs.rareEarths ?? 0) * count : 0;

    return (
        (resources.fuel ?? 0) >= fuelCost &&
        (resources.ammo ?? 0) >= ammoCost &&
        (resources.steel ?? 0) >= steelCost &&
        (resources.bauxite ?? 0) >= bauxiteCost &&
        (resources.rare_earths ?? 0) >= rareEarthsCost
    );
};

    if (isLoading) {
        return <div style={{ padding: '32px', textAlign: 'center', color: '#888' }}>Loading Recipe Book...</div>;
    }

    // if (error) {
    //     return <div style={{ padding: '32px', textAlign: 'center', color: '#d32f2f' }}>{error}</div>;
    // }

    const leftRecipe = displayedItems[0] || null;
    const rightRecipe = displayedItems[1] || null;

    console.log(craftingRecipes)

    return (
        <>
            <div className={styles.equipmentAssemblyPanelContainer}>
                {/* {error && (
                    <div className={styles.equipmentAssemblyPanelErrorBanner}>
                        <span>{error}</span>
                        <button
                            onClick={() => setError(null)}
                            className={styles.equipmentAssemblyPanelErrorCloseBtn}
                        >
                            ✕
                        </button>
                    </div>
                )} */}
                <h2 className={styles.equipmentAssemblyPanelTitle}>Equipment Factory</h2>

                {/* Sub Container (Strict Vertical Column) */}
                <div className={styles.equipmentAssemblyPanelSubContainer}>
                    {/* ROW 1: Filter Control Bar */}
                    <div className={styles.equipmentAssemblyPanelFilterBar}>
                        {/* Left: Inputs */}
                        <div className={styles.equipmentAssemblyPanelFilterInputsGroup}>
                            <label htmlFor="name-search" className={styles.equipmentAssemblyPanelLabel}>
                                Search:
                                <input
                                    id="name-search"
                                    type="text"
                                    placeholder="Filter by name..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className={styles.equipmentAssemblyPanelSearchInput}
                                />
                            </label>

                            <label htmlFor="tag-filter" className={styles.equipmentAssemblyPanelLabel}>
                                Category:
                                <select
                                    id="tag-filter"
                                    value={selectedTypeFilter}
                                    onChange={(e) => setSelectedTypeFilter(e.target.value)}
                                    className={styles.equipmentAssemblyPanelSelectInput}
                                >
                                    <option value="all">All Types</option>
                                    {EQUIPMENT_TAG.map((tag) => (
                                        <option key={tag} value={tag}>
                                            {EQUIPMENT_TAG_LABELS[tag]}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        </div>

                        {/* Center: Page Count */}
                        <div className={styles.equipmentAssemblyPanelPageCounter}>
                            {currentPage + 1} of {totalPages || 1}
                        </div>

                        {/* Right: Actions */}
                        <div className={styles.equipmentAssemblyPanelActionsGroup}>
                            <label htmlFor="discovered-only" className={styles.equipmentAssemblyPanelCheckboxLabel}>
                                <input
                                    type="checkbox"
                                    id="discovered-only"
                                    checked={onlyDiscovered}
                                    onChange={(e) => setOnlyDiscovered(e.target.checked)}
                                    className={styles.equipmentAssemblyPanelCheckbox}
                                />
                                Show Discovered Only
                            </label>

                            <button
                                onClick={() => setIsRandomPanelOpen(true)}
                                className={styles.equipmentAssemblyPanelActionButton}
                            >
                                Open Material Matrix
                            </button>
                        </div>
                    </div>

                    {/* ROW 2: Recipe Book Container (STRETCHES TO FILL SPACE) */}
                    <div ref={bookRef} className={styles.equipmentAssemblyPanelBookContainer}>
                        {/* Spine Gradient Divider */}
                        <div className={styles.equipmentAssemblyPanelBookSpine} />

                        {/* Left Page */}
                        <div className={styles.equipmentAssemblyPanelBookPageLeft}>
                            <EquipmentRecipeCard
                                recipe={leftRecipe}
                                showRareEarths={showRareEarths}
                                onCraft={handleCraftEquipment}
                                isCrafting={isCrafting}
                                canAfford={canAffordRecipe(leftRecipe)}
                            />
                            <div className={styles.equipmentAssemblyPanelPageNumberLeft}>
                                {currentPage * 2 + 1}
                            </div>
                        </div>

                        {/* Right Page */}
                        <div className={styles.equipmentAssemblyPanelBookPageRight}>
                            <EquipmentRecipeCard
                                recipe={rightRecipe}
                                showRareEarths={showRareEarths}
                                onCraft={handleCraftEquipment}
                                isCrafting={isCrafting}
                                canAfford={canAffordRecipe(rightRecipe)}
                            />
                            <div className={styles.equipmentAssemblyPanelPageNumberRight}>
                                {leftRecipe ? currentPage * 2 + 2 : ''}
                            </div>
                        </div>
                    </div>

                    {/* ROW 3: Pagination Controls */}
                    <div className={styles.equipmentAssemblyPanelPaginationBar}>
                        <button
                            onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
                            disabled={currentPage === 0}
                            className={styles.equipmentAssemblyPanelNavButton}
                        >
                            &larr; Previous Page
                        </button>
                        <span className={styles.equipmentAssemblyPanelScrollHint}>
                            Scroll mouse wheel over book to flip pages
                        </span>
                        <button
                            onClick={() => setCurrentPage((p) => Math.min(totalPages - 1, p + 1))}
                            disabled={currentPage >= totalPages - 1}
                            className={styles.equipmentAssemblyPanelNavButton}
                        >
                            Next Page &rarr;
                        </button>
                    </div>
                </div>

                {/* Click-Outside Backdrop for Slide-over Panel */}
                {isRandomPanelOpen && (
                    <div
                        onClick={() => setIsRandomPanelOpen(false)}
                        className={styles.equipmentAssemblyPanelBackdrop}
                    />
                )}

                {/* Imported Sub-component Panel */}
                <ResourceInputPanel
                    mode="count"
                    isOpen={isRandomPanelOpen}
                    onClose={() => setIsRandomPanelOpen(false)}
                    showRareEarths={showRareEarths}
                    title="Custom Development Synthesis"
                    submitLabel="Initiate Random Craft"
                    submittingLabel="Synthesizing..."
                    onSubmit={handleRandomCraft}
                />
            </div>
            {isCraftResultPanelOpen && (
                <EquipmentConstructFinishModal
                    results={craftResults}
                    onClose={() => {
                        setIsCraftResultPanelOpen(false);
                        setCraftResults([]);
                    }}
                />
            )}
        </>
    );
};
