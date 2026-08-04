import React, { useState, useEffect, useMemo, useRef, type CSSProperties } from 'react';
import { type BaseApiPropsRareEarthsExtended } from './types'
import {
    EQUIPMENT_TAG,
    EQUIPMENT_TAG_LABELS,
    type EquipmentTag,
} from '@deephorizon/shared'; // Adjust path according to your structure
import { usePagination } from './hooks/useTablePagination.ts'
import { ResourceInputPanel, type ResourceInputState } from '../components/ResourceInputPanel.tsx';
interface RecipeCosts {
    fuel: number;
    ammo: number;
    steel: number;
    bauxite: number;
    rareEarths?: number;
}
export interface EquipmentData {
    equipmentTemplateCode: string;
    name: string;
    description: string;
    rarity: number;
    type: EquipmentTag;
}

export interface EquipmentRecipeData extends EquipmentData{
    isDiscovered: boolean;
    imageUrl?: string; // Standard pattern: dynamic asset path from backend
    recipe: {
        costs?: RecipeCosts | null;
    } | null;
}

export const EquipmentAssemblyPanel = ({
    apiUrl,
    isLoading,
    setIsLoading,
    error,
    setError,
    showRareEarths }: BaseApiPropsRareEarthsExtended) => {
    const [craftingRecipes, setCraftingRecipes] = useState<EquipmentRecipeData[]>([]);
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>('all');
    const [onlyDiscovered, setOnlyDiscovered] = useState<boolean>(false);
    const [isCrafting, setIsCrafting] = useState<boolean>(false);

    const [isGachaPanelOpen, setIsGachaPanelOpen] = useState<boolean>(false);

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
    const handleCraftEquipment = async (recipe: EquipmentRecipeData) => {
        if (!recipe.isDiscovered || isCrafting) return;

        setIsCrafting(true);
        try {
            console.log(`[STUB] Crafting item with template code: ${recipe.equipmentTemplateCode}`);

            /* TODO: Implement backend craft API call
            const response = await fetch(`${apiUrl}/api/player/craft-equipment`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ templateCode: recipe.equipmentTemplateCode })
            });
            ...
            */

        } catch (err) {
            console.error('Error crafting equipment:', err);
        } finally {
            setIsCrafting(false);
        }
    };
    // Backend Gacha Craft Submit Action
    const handleGachaSubmit = async (resources: ResourceInputState, fastBuild: boolean) => {
        console.log('[STUB] Submitting Gacha Crafting Resources:', resources, 'Fast Build:', fastBuild);
        /* TODO: Backend Call
        await fetch(`${apiUrl}/api/player/gacha-craft`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ resources, fastBuild })
        });
        */
    };

    if (isLoading) {
        return <div style={{ padding: '32px', textAlign: 'center', color: '#888' }}>Loading Recipe Book...</div>;
    }

    if (error) {
        return <div style={{ padding: '32px', textAlign: 'center', color: '#d32f2f' }}>{error}</div>;
    }

    const leftRecipe = displayedItems[0] || null;
    const rightRecipe = displayedItems[1] || null;

    console.log(craftingRecipes)

    return (
    <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        padding: '16px',
        boxSizing: 'border-box'
    }}>
        <h2 style={{ fontSize: '1.25rem', fontWeight: '700', padding: '0.5rem 0', flexShrink: 0 }}>Equipment Factory</h2>
        
        {/* Sub Container (Strict Vertical Column) */}
        <div style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '12px',
            width: '100%',
            height: '100%',
            backgroundColor: '#2e3b4e',
            padding: '12px 16px',
            borderRadius: '8px',
            boxSizing: 'border-box',
            color: '#ffffff'
        }}>
            {/* ROW 1: Filter Control Bar */}
            <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '16px',
                width: '100%',
                flexShrink: 0
            }}>
                {/* Left: Inputs */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flex: 1 }}>
                    <label htmlFor="name-search" style={{ fontSize: '14px' }}>
                        Search:
                        <input
                            id="name-search"
                            type="text"
                            placeholder="Filter by name..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            style={{ marginLeft: '8px', padding: '4px 8px' }}
                        />
                    </label>

                    <label htmlFor="tag-filter" style={{ fontSize: '14px' }}>
                        Category:
                        <select
                            id="tag-filter"
                            value={selectedTypeFilter}
                            onChange={(e) => setSelectedTypeFilter(e.target.value)}
                            style={{ marginLeft: '8px', padding: '4px 8px' }}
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
                <div style={{ fontSize: '14px', whiteSpace: 'nowrap' }}>
                    {currentPage + 1} of {totalPages || 1}
                </div>

                {/* Right: Actions */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flex: 1, justifyContent: 'flex-end' }}>
                    <label htmlFor="discovered-only" style={{ fontSize: '14px', cursor: 'pointer' }}>
                        <input
                            type="checkbox"
                            id="discovered-only"
                            checked={onlyDiscovered}
                            onChange={(e) => setOnlyDiscovered(e.target.checked)}
                            style={{ marginRight: '6px' }}
                        />
                        Show Discovered Only
                    </label>

                    <button
                        onClick={() => setIsGachaPanelOpen(true)}
                        style={{ padding: '6px 12px', cursor: 'pointer' }}
                    >
                        Open Material Matrix
                    </button>
                </div>
            </div>

            {/* ROW 2: Recipe Book Container (STRETCHES TO FILL SPACE) */}
            <div ref={bookRef} style={{
                position: 'relative',
                display: 'flex',
                width: '100%',
                flex: 1,
                minHeight: 0,
                backgroundColor: '#fdfbf7',
                borderRadius: '12px',
                border: '4px solid #3e2723',
                boxShadow: '0 10px 25px rgba(0,0,0,0.3)',
                overflow: 'visible',
                fontFamily: 'Georgia, serif',
                color: '#2c1810',
                userSelect: 'none'
            }}>
                {/* Spine Gradient Divider */}
                <div style={{
                    position: 'absolute',
                    top: 0,
                    bottom: 0,
                    left: '50%',
                    width: '32px',
                    transform: 'translateX(-50%)',
                    background: 'linear-gradient(to right, rgba(0,0,0,0.05), rgba(0,0,0,0.15), rgba(0,0,0,0.05))',
                    zIndex: 10,
                    pointerEvents: 'none'
                }} />

                {/* Left Page */}
                <div style={{
                    flex: 1,
                    padding: '24px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    position: 'relative',
                    boxSizing: 'border-box',
                    borderRight: '1px solid #d7ccc8'
                }}>
                    <RecipeCard
                        recipe={leftRecipe}
                        showRareEarths={showRareEarths}
                        onCraft={handleCraftEquipment}
                        isCrafting={isCrafting}
                    />
                    <div style={{ fontSize: '12px', color: '#8d6e63', marginTop: '12px', fontFamily: 'sans-serif', textAlign: 'left' }}>
                        {currentPage * 2 + 1}
                    </div>
                </div>

                {/* Right Page */}
                <div style={{
                    flex: 1,
                    padding: '24px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    position: 'relative',
                    boxSizing: 'border-box'
                }}>
                    <RecipeCard
                        recipe={rightRecipe}
                        showRareEarths={showRareEarths}
                        onCraft={handleCraftEquipment}
                        isCrafting={isCrafting}
                    />
                    <div style={{ fontSize: '12px', color: '#8d6e63', marginTop: '12px', fontFamily: 'sans-serif', textAlign: 'right' }}>
                        {leftRecipe ? currentPage * 2 + 2 : ''}
                    </div>
                </div>
            </div>

            {/* ROW 3: Pagination Controls */}
            <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                width: '100%',
                flexShrink: 0
            }}>
                <button
                    onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
                    disabled={currentPage === 0}
                    style={{
                        padding: '8px 16px',
                        backgroundColor: '#3e2723',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '4px',
                        fontFamily: 'Georgia, serif',
                        fontSize: '14px',
                        transition: 'background-color 0.2s',
                        opacity: currentPage === 0 ? 0.5 : 1,
                        cursor: currentPage === 0 ? 'not-allowed' : 'pointer'
                    }}
                >
                    &larr; Previous Page
                </button>
                <span style={{ fontSize: '12px', color: '#ccc' }}>
                    Scroll mouse wheel over book to flip pages
                </span>
                <button
                    onClick={() => setCurrentPage((p) => Math.min(totalPages - 1, p + 1))}
                    disabled={currentPage >= totalPages - 1}
                    style={{
                        padding: '8px 16px',
                        backgroundColor: '#3e2723',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '4px',
                        fontFamily: 'Georgia, serif',
                        fontSize: '14px',
                        transition: 'background-color 0.2s',
                        opacity: currentPage >= totalPages - 1 ? 0.5 : 1,
                        cursor: currentPage >= totalPages - 1 ? 'not-allowed' : 'pointer'
                    }}
                >
                    Next Page &rarr;
                </button>
            </div>
        </div>

        {/* Click-Outside Backdrop for Slide-over Panel */}
        {isGachaPanelOpen && (
            <div
                onClick={() => setIsGachaPanelOpen(false)}
                style={{
                    position: 'fixed',
                    inset: 0,
                    backgroundColor: 'rgba(0, 0, 0, 0.5)',
                    zIndex: 49,
                    transition: 'opacity 0.3s ease'
                }}
            />
        )}

        {/* Imported Sub-component Panel */}
        <ResourceInputPanel
            isOpen={isGachaPanelOpen}
            onClose={() => setIsGachaPanelOpen(false)}
            showRareEarths={showRareEarths}
            allowFastBuild={false}
            title="Custom Development Synthesis"
            submitLabel="Initiate Random Craft"
            submittingLabel="Synthesizing..."
            onSubmit={handleGachaSubmit}
        />
    </div>
);
};


interface FinishedConstructModalProps {
    data: EquipmentData | null;
    onClose: () => void;
}

export const FinishConstructModal: React.FC<FinishedConstructModalProps> = ({
    data,
    onClose,
}) => {
    return (
        <div onClick={onClose}>
            <div onClick={(e) => e.stopPropagation()}>
                {!data && (
                    <p>Craft failed. Development material will be refunded.</p>
                )}
                


            </div>
        </div>
    );
};

interface RecipeCardProps {
    recipe: EquipmentRecipeData | null;
    showRareEarths: boolean;
    onCraft: (recipe: EquipmentRecipeData) => void;
    isCrafting: boolean;
}

const RecipeCard = ({ recipe, showRareEarths, onCraft, isCrafting }: RecipeCardProps) => {
    if (!recipe) {
        return <div style={{
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#a1887f',
            fontStyle: 'italic'
        }}>Blank Page</div>;
    }

    const costs = recipe.recipe?.costs;
    const isDiscovered = recipe.isDiscovered;

    const formatCost = (val?: number) => {
        if (!isDiscovered || val === undefined || val === null) return "???";
        return val;
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', height: '100%', justifyContent: 'space-between' }}>
            <div>
                {/* Header */}
                <div style={{
                    borderBottom: '2px solid #e0d7d5',
                    paddingBottom: '12px',
                    marginBottom: '16px'
                }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                        <h3 style={{
                            margin: 0,
                            fontSize: '20px',
                            fontWeight: 'bold',
                            color: '#2c1810'
                        }}>
                            {isDiscovered ? recipe.name : "??? Unknown Recipe"}
                        </h3>
                        <span style={{
                            fontSize: '11px',
                            padding: '2px 8px',
                            borderRadius: '4px',
                            border: '1px solid #8d6e63',
                            backgroundColor: '#f5ebe6',
                            color: '#4e342e',
                            textTransform: 'uppercase',
                            fontFamily: 'sans-serif'
                        }}>
                            {EQUIPMENT_TAG_LABELS[recipe.type] || recipe.type}
                        </span>
                    </div>
                    <div style={{ fontSize: '12px', color: '#6d4c41', marginTop: '4px', fontFamily: 'sans-serif' }}>
                        Rarity: {isDiscovered ? "★".repeat(Math.min(5, Math.max(1, recipe.rarity))) : "???"}
                    </div>
                </div>

                {/* Image & Description Layout */}
                <div style={{ display: 'flex', gap: '16px', marginBottom: '16px' }}>
                    {/* Fixed 100x100 Image Box */}
                    <div style={{
                        width: '100px',
                        height: '100px',
                        minWidth: '100px',
                        minHeight: '100px',
                        backgroundColor: '#efebe9',
                        border: '2px dashed #bcaaa4',
                        borderRadius: '8px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        overflow: 'hidden'
                    }}>
                        {isDiscovered ? (
                            <img
                                src={recipe.imageUrl || `/assets/equipment/${recipe.equipmentTemplateCode}.png`}
                                alt={recipe.name}
                                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                                onError={(e) => {
                                    // Fallback text image stub if image fails to load
                                    (e.target as HTMLImageElement).style.display = 'none';
                                }}
                            />
                        ) : (
                            <span style={{
                                fontSize: '48px',
                                fontWeight: 'bold',
                                color: '#a1887f',
                                fontFamily: 'Georgia, serif'
                            }}>?</span>
                        )}
                    </div>

                    {/* Description */}
                    <p style={{
                        fontSize: '13px',
                        color: '#4e342e',
                        fontStyle: 'italic',
                        lineHeight: '1.4',
                        margin: 0,
                        flex: 1
                    }}>
                        {isDiscovered
                            ? recipe.description || "No detailed description available."
                            : "This crafting specification has not yet been discovered."}
                    </p>
                </div>
            </div>

            {/* Bottom Actions Area */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {/* Resource Costs Box */}
                <div style={{
                    backgroundColor: '#f5ebe6',
                    border: '1px solid #d7ccc8',
                    borderRadius: '6px',
                    padding: '10px',
                    fontFamily: 'sans-serif'
                }}>
                    <span style={{
                        fontSize: '11px',
                        fontWeight: 'bold',
                        fontFamily: 'Georgia, serif',
                        textTransform: 'uppercase',
                        letterSpacing: '0.5px',
                        display: 'block',
                        marginBottom: '6px',
                        color: '#3e2723'
                    }}>Required Resources</span>
                    <div style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gap: '6px',
                        fontSize: '12px'
                    }}>
                        <div style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            borderBottom: '1px solid #e0d7d5',
                            paddingBottom: '2px'
                        }}>
                            <span style={{ color: '#5d4037' }}>Fuel:</span>
                            <span style={{ fontWeight: 'bold' }}>{formatCost(costs?.fuel)}</span>
                        </div>
                        <div style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            borderBottom: '1px solid #e0d7d5',
                            paddingBottom: '2px'
                        }}>
                            <span style={{ color: '#5d4037' }}>Ammo:</span>
                            <span style={{ fontWeight: 'bold' }}>{formatCost(costs?.ammo)}</span>
                        </div>
                        <div style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            borderBottom: '1px solid #e0d7d5',
                            paddingBottom: '2px'
                        }}>
                            <span style={{ color: '#5d4037' }}>Steel:</span>
                            <span style={{ fontWeight: 'bold' }}>{formatCost(costs?.steel)}</span>
                        </div>
                        <div style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            borderBottom: '1px solid #e0d7d5',
                            paddingBottom: '2px'
                        }}>
                            <span style={{ color: '#5d4037' }}>Bauxite:</span>
                            <span style={{ fontWeight: 'bold' }}>{formatCost(costs?.bauxite)}</span>
                        </div>
                        {showRareEarths && (
                            <div style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                borderBottom: '1px solid #e0d7d5',
                                paddingBottom: '2px',
                                gridColumn: 'span 2',
                                borderTop: '1px solid #d7ccc8',
                                paddingTop: '4px',
                                marginTop: '2px'
                            }}>
                                <span style={{ color: '#5d4037' }}>Rare Earths:</span>
                                <span style={{ fontWeight: 'bold' }}>{formatCost(costs?.rareEarths)}</span>
                            </div>
                        )}
                    </div>
                </div>

                {/* Craft Button Stub */}
                <button
                    onClick={() => onCraft(recipe)}
                    disabled={!isDiscovered || isCrafting}
                    style={{
                        width: '100%',
                        padding: '10px',
                        backgroundColor: '#2e7d32',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '6px',
                        fontWeight: 'bold',
                        fontSize: '14px',
                        fontFamily: 'sans-serif',
                        textTransform: 'uppercase',
                        letterSpacing: '0.5px',
                        transition: 'background-color 0.2s',
                        opacity: !isDiscovered || isCrafting ? 0.5 : 1,
                        cursor: !isDiscovered || isCrafting ? 'not-allowed' : 'pointer'
                    }}
                >
                    {isCrafting ? 'Assembly in Progress...' : isDiscovered ? 'Assemble Equipment' : 'Recipe Locked'}
                </button>
            </div>
        </div>
    );
};