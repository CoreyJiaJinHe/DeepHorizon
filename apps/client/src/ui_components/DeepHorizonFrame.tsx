import React, { useReducer, useRef, useEffect, useState, useMemo } from 'react';
// Import the CSS module
import styles from './DeepHorizonFrame.module.css';
import { useClickOutside } from '../hooks/useClickOutside'
import { OverlayWrapper } from './overlays/OverlayWrapper';

import fuelIcon from '@assets/icons/fuel.png';
import ammoIcon from '@assets/icons/ammo.png';
import steelIcon from '@assets/icons/steel.png';
import bauxiteIcon from '@assets/icons/bauxite.png';

import { InventoryShelf } from './overlays/InventoryOverlay';
import { AssemblyGantry } from './overlays/AssemblyGantry';
import { useGameInventoryData } from '../context/InventoryDataContext';
import { FleetOrganizer } from './overlays/FleetOrganizer/FleetOrganizer';

import { RefitYard } from './overlays/RefitYard/RefitYard'
import { RepairBay } from './overlays/RepairBay/RepairBay';
import { ResupplyDock } from './overlays/ResupplyDock/ResupplyPanel';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { PadlockIcon } from './shared_components/stat_icons/PadlockIcon';
import { StageHealthBar } from './shared_components/StageHealthBar';
import { ExerciseOverlay } from './ExerciseOverlay';
import { FleetSelectorOverlay } from './FleetSelectorOverlay';
import { ModalBackdrop } from './shared_components/ModalBackdrop';
import { useSubOverlay } from './SubOverlayProvider';
import type { StatsMap, WorldDto, WorldStageDto } from '@deephorizon/shared';



// ============================================================================
// REDUCER & STATE DEFINITIONS
// ============================================================================
type ViewType =
    | 'home'
    | 'base'
    | 'fleet'
    | 'resupply'
    | 'refit'
    | 'repair'
    | 'build'
    | 'improve'
    | 'glossary'
    | 'info'
    | 'quest'
    | 'item'
    | 'shop'
    | 'sortie'
    | 'exercise'
    | 'expeditions';

interface OverlayConfig {
    header: string;
    showBackButton?: boolean;
    highPriority?: boolean;
    render: (apiUrl: string, handleNavigation: (view: ViewType) => void) => React.ReactNode;
}

const OVERLAY_MODULES: Record<string, OverlayConfig> = {
    fleet: {
        header: 'FLEET ORGANIZER',
        showBackButton: false,
        highPriority: true,
        render: (apiUrl, handleNav) => <FleetOrganizer apiUrl={apiUrl} onBack={() => handleNav('home')} />,
    },
    build: {
        header: 'ARSENAL',
        showBackButton: true, // Needs back button in bottom-right
        highPriority: true,
        render: (apiUrl, handleNav) => <AssemblyGantry apiUrl={apiUrl} onBack={() => handleNav('home')} />,
    },
    refit: {
        header: 'REFIT',
        showBackButton: false,
        highPriority: true,
        render: (apiUrl) => <RefitYard apiUrl={apiUrl} />,
    },
    item: {
        header: 'QUARTERMASTER STORAGE & INVENTORY PROFILE',
        showBackButton: true, // Needs back button in bottom-right
        highPriority: true,
        render: (apiUrl, handleNav) => <InventoryShelf onBack={() => handleNav('home')} />,
    },
    // Default fallback panels for simple modules
    resupply: {
        header: 'RESUPPLY COMMAND MODULE',
        highPriority: true,
        showBackButton: false,
        render: (apiUrl) => <ResupplyDock apiUrl={apiUrl} />,
    },
    repair: {
        header: 'REPAIR COMMAND MODULE',
        showBackButton: false,
        highPriority: true,
        render: (apiUrl, handleNav) => <RepairBay apiUrl={apiUrl} onBack={() => handleNav('home')} />,
    },
    base: {
        header: 'BASE COMMAND MODULE',
        showBackButton: false,
        render: () => <p>Custom content for Base module.</p>,
    },
    improve: {
        header: 'IMPROVE COMMAND MODULE',
        showBackButton: false,
        render: () => <p>Custom content for Improve module.</p>,
    },
    sortie: {
        header: 'Sortie',
        showBackButton: false,
        render: (apiUrl) => <SortieOverlay apiUrl={apiUrl} />,
    },
    exercise: {
        header: 'Exercise',
        showBackButton: false,
        render: (apiUrl) => <ExerciseOverlay apiUrl={apiUrl} />,
    },
};

// Moved out of render body to prevent array allocations on window resize/state updates
const SIDEBAR_BUTTONS: { id: ViewType; label: string }[] = [
    { id: 'fleet', label: 'Fleet' },
    { id: 'resupply', label: 'Resupply' },
    { id: 'refit', label: 'Refit' },
    { id: 'repair', label: 'Repair' },
    { id: 'build', label: 'Build' },
    { id: 'base', label: 'Base' },
    { id: 'improve', label: 'Improve' },
];

interface UIState {
    currentView: ViewType;
    isSortieFanOpen: boolean;
}

type UIAction =
    | { type: 'SET_VIEW'; payload: ViewType }
    | { type: 'TOGGLE_SORTIE_FAN' }
    | { type: 'CLOSE_SORTIE_FAN' };

const initialUIState: UIState = {
    currentView: 'home',
    isSortieFanOpen: false,
};

function uiReducer(state: UIState, action: UIAction): UIState {
    switch (action.type) {
        case 'SET_VIEW':
            return {
                ...state,
                currentView: action.payload,
                isSortieFanOpen: false, // Auto-close fan menu on navigation
            };
        case 'TOGGLE_SORTIE_FAN':
            return {
                ...state,
                isSortieFanOpen: !state.isSortieFanOpen,
            };
        case 'CLOSE_SORTIE_FAN':
            return {
                ...state,
                isSortieFanOpen: false,
            };
        default:
            return state;
    }
}

const isSortieModeView = (view: ViewType): boolean => {
    const viewName: string = view;
    return viewName === 'sortie' || viewName === 'exercise' || viewName === 'expeditions';
};

const getHubButtonLabel = (currentView: ViewType, isFanOpen: boolean): string => {
    if (isFanOpen) {
        return 'Home';
    }
    if (currentView === 'home') {
        return 'Sortie';
    }

    const viewName: string = currentView;
    switch (viewName) {
        case 'sortie':
            return 'Sortie';
        case 'exercise':
            return 'Exercise';
        case 'expeditions':
            return 'Expedition';
        default:
            return 'Home';
    }
};

interface PlayerData {
    level: number;
    fleetSize?: number;
    rosterSize?: number;
    // Expand this interface as your backend structure grows
}

interface DeepHorizonFrameProps {
    initialPlayerData: PlayerData | null;
    apiUrl: string;
    userName: string;
    onClose: () => void;
    onLogout: () => Promise<void>;
}

// Internal Theme Type Definition
const STAGE_THEMES = ['dark', 'light', 'beige'] as const;
type StageTheme = (typeof STAGE_THEMES)[number];

export const DeepHorizonFrame: React.FC<DeepHorizonFrameProps> = ({
    initialPlayerData,
    apiUrl,
    userName,
    onClose,
    onLogout,
}) => {
    const queryClient = useQueryClient();
    const { isSubOverlayOpen, setActiveSubOverlay } = useSubOverlay();

    // Seed the query cache immediately with initial player data to prevent prop-drilling down to child modules
    useEffect(() => {
        if (initialPlayerData?.fleetSize) {
            queryClient.setQueryData(['playerFleetSlots', apiUrl], initialPlayerData.fleetSize);
        }
    }, [initialPlayerData, apiUrl, queryClient]);

    console.log('initialPlayerData', initialPlayerData);

    const {
        resources,
        fetchResources,
        syncResources,
        fetchInventory,
    } = useGameInventoryData();

    // Theme state configuration (Defaults to dark, unexposed to UI for now)
    const [currentTheme, setCurrentTheme] = useState<StageTheme>('dark');
    const handleCycleTheme = () => {
        const currentIndex = STAGE_THEMES.indexOf(currentTheme);
        const nextIndex = (currentIndex + 1) % STAGE_THEMES.length;
        setCurrentTheme(STAGE_THEMES[nextIndex]);
    };

    // Sortie Menu Expansion State
    // FIXED: Click-outside hook now accurately dispatches to the central UI state tracking matrix
    const sortieRef = useRef<HTMLDivElement>(null);
    useClickOutside(sortieRef, () => {
        if (state.isSortieFanOpen) {
            dispatch({ type: 'CLOSE_SORTIE_FAN' });
        }
    });

    const lastCheckTimeRef = useRef<number>(Date.now());
    const [state, dispatch] = useReducer(uiReducer, initialUIState);

    // Clear any active sub-overlay when changing top-level views
    useEffect(() => {
        setActiveSubOverlay(null);
    }, [state.currentView, setActiveSubOverlay]);

    // --- Core Action Coordinator ---
    const handleNavigation = async (targetView: ViewType) => {
        dispatch({ type: 'SET_VIEW', payload: targetView });
        // Lazy resource catch-up checker when returning Home
        if (targetView === 'home') {
            const now = Date.now();
            const sixtySeconds = 60 * 1000;

            if (now - lastCheckTimeRef.current >= sixtySeconds) {
                console.log('[Resource Sync] 1 minute elapsed. Triggering catch-up passive generation...');
                await syncResources();
                lastCheckTimeRef.current = Date.now();
            }
        }
    };

    // Initial load on mount
    useEffect(() => {
        fetchResources();
    }, [apiUrl, fetchResources]);

    // Lazy load or refresh data through Context state dynamically on navigation
    useEffect(() => {
        if (state.currentView === 'item') {
            fetchInventory();
        }
    }, [state.currentView, apiUrl, fetchInventory]);

    const sortieModeActive = isSortieModeView(state.currentView);

    // --- Dynamic Control Hub Action ---
    const handleMainHubClick = (e: React.MouseEvent) => {
        if (state.isSortieFanOpen) {
            handleNavigation('home');
            return;
        }

        if (state.currentView !== 'home') {
            // If an overlay is open, this button morphs into 'Home' and resets the view
            handleNavigation('home');
        } else {
            // Default behavior on base screen: Toggles the fan-out options
            dispatch({ type: 'TOGGLE_SORTIE_FAN' });
        }
    };

    const handleHubMouseEnter = () => {
        if (!sortieModeActive) return;
        if (!state.isSortieFanOpen) {
            dispatch({ type: 'TOGGLE_SORTIE_FAN' });
        }
    };

    const handleHubMouseLeave = () => {
        if (!sortieModeActive) return;
        if (state.isSortieFanOpen) {
            dispatch({ type: 'CLOSE_SORTIE_FAN' });
        }
    };

    // const [isSubOverlayOpen, setIsSubOverlayOpen] = useState(false);

    // // Reset sub-overlay flag whenever view changes
    // useEffect(() => {
    //     setIsSubOverlayOpen(false);
    // }, [state.currentView]);

    // const overlayModules = useMemo<Record<string, OverlayConfig>>(() => ({
    //     fleet: {
    //         header: 'FLEET ORGANIZER',
    //         showBackButton: false,
    //         highPriority: true,
    //         render: (apiUrl, handleNav) => <FleetOrganizer apiUrl={apiUrl} onBack={() => handleNav('home')} />,
    //     },
    //     build: {
    //         header: 'ARSENAL',
    //         showBackButton: true,
    //         highPriority: true,
    //         render: (apiUrl, handleNav) => <AssemblyGantry apiUrl={apiUrl} onBack={() => handleNav('home')} />,
    //     },
    //     refit: {
    //         header: 'REFIT',
    //         showBackButton: false,
    //         highPriority: true,
    //         render: (apiUrl) => <RefitYard apiUrl={apiUrl} />,
    //     },
    //     item: {
    //         header: 'QUARTERMASTER STORAGE & INVENTORY PROFILE',
    //         showBackButton: true,
    //         highPriority: true,
    //         render: (_, handleNav) => <InventoryShelf onBack={() => handleNav('home')} />,
    //     },
    //     resupply: {
    //         header: 'RESUPPLY COMMAND MODULE',
    //         highPriority: true,
    //         showBackButton: false,
    //         render: (apiUrl) => <ResupplyDock apiUrl={apiUrl} />,
    //     },
    //     repair: {
    //         header: 'REPAIR COMMAND MODULE',
    //         showBackButton: false,
    //         highPriority: true,
    //         render: (apiUrl, handleNav) => <RepairBay apiUrl={apiUrl} onBack={() => handleNav('home')} />,
    //     },
    //     base: {
    //         header: 'BASE COMMAND MODULE',
    //         showBackButton: false,
    //         render: () => <p>Custom content for Base module.</p>,
    //     },
    //     improve: {
    //         header: 'IMPROVE COMMAND MODULE',
    //         showBackButton: false,
    //         render: () => <p>Custom content for Improve module.</p>,
    //     },
    //     sortie: {
    //         header: 'Sortie',
    //         showBackButton: false,
    //         render: (apiUrl) => (
    //             <SortieOverlay
    //                 apiUrl={apiUrl}
    //                 onSubOverlayChange={setIsSubOverlayOpen}
    //             />
    //         ),
    //     },
    //     exercise: {
    //         header: 'Exercise',
    //         showBackButton: false,
    //         render: (apiUrl) => (
    //             <ExerciseOverlay
    //                 apiUrl={apiUrl}
    //                 onSubOverlayChange={setIsSubOverlayOpen}
    //             />
    //         ),
    //     },
    // }), [setIsSubOverlayOpen]);

    const [profile, setProfile] = useState({
        level: initialPlayerData?.level ?? 1,
        fleetSize: initialPlayerData?.fleetSize ?? 1,
        rosterSize: initialPlayerData?.rosterSize ?? 0,
    });

    // Synchronize local resource state if initialPlayerData changes externally
    useEffect(() => {
        if (initialPlayerData) {
            setProfile({
                level: initialPlayerData.level ?? 1,
                fleetSize: initialPlayerData.fleetSize ?? 1,
                rosterSize: initialPlayerData?.rosterSize ?? 0,
            });
        }
    }, [initialPlayerData]);

    const frameRef = useRef<HTMLDivElement>(null);

    // Track viewport scale to dynamically calculate button dimensions
    const [windowWidth, setWindowWidth] = useState(window.innerWidth);
    useEffect(() => {
        const handleResize = () => setWindowWidth(window.innerWidth);
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // MATHEMATICAL BASIS FOR THE HUBS RADIUS:
    // Dynamically scales between 180px and 260px based on screen size (14% of width)
    const hubSize = Math.max(180, Math.min(260, windowWidth * 0.14));
    const hubRadius = hubSize / 2;

    const isTopOverlayOpen = state.currentView === 'item';

    // Map theme values to data attributes for CSS targeting
    return (
        <div ref={frameRef} className={styles.frameContainer} data-theme={currentTheme}>
            {/* =========================================================
            1. TOP ROW: META BAR & GAME NAVIGATION BAR
            ========================================================= */}
            <header className={styles.topBarArea}>
                {/* Row A: Meta Profile Bar */}
                <div className={styles.metaProfileBar}>
                    <div className={styles.profileMeta}>
                        <span className={styles.username}>{userName}</span>
                        <span className={styles.levelBadge}>LVL {profile.level || 1}</span>
                        <div className={styles.metaPlaceholder}># Fleet: {profile.fleetSize}</div>
                        <div className={styles.metaPlaceholder}>Roster: {profile.rosterSize}</div>
                    </div>
                    <div className={styles.rightGroup}>
                        <div className={styles.metaPlaceholders}>
                            <div className={styles.metaPlaceholder}>Placeholder 1</div>
                            <div>IR Materials: {resources.instant_construction.toLocaleString()}</div>
                            <div>IC Materials: {resources.instant_repair.toLocaleString()}</div>
                            <div>Development Materials: {resources.development_material.toLocaleString()}</div>
                            <div>Improvement Materials: {resources.improvement_material.toLocaleString()}</div>
                        </div>
                        <button onClick={onClose} className={styles.abortBtn}>Abort Session</button>
                    </div>
                </div>

                {/* Row B: Navigation & Resource Hub */}
                <div className={styles.gameNavBar}>
                    <div className={styles.navButtonsGroup}>
                        <button onClick={() => handleNavigation('home')} className={styles.navBtn}>Home</button>
                        <button onClick={() => handleNavigation('glossary')} className={styles.navBtn}>Glossary</button>
                        <button onClick={() => handleNavigation('info')} className={styles.navBtn}>Player Info</button>
                        <button onClick={() => handleNavigation('quest')} className={styles.navBtn}>Missions</button>
                        <button
                            onClick={() => handleNavigation('item')}
                            className={`${styles.navBtn} ${state.currentView === 'item' ? styles.activeNavBtn : ''}`}
                        >
                            Items
                        </button>
                        <button onClick={() => handleNavigation('shop')} className={styles.navBtn}>Item Shop</button>
                        <button onClick={handleCycleTheme} className={styles.themeToggleBtn}>
                            Theme: {currentTheme.toUpperCase()}
                        </button>
                    </div>

                    {/* 2x2 Resource Matrix Block */}
                    <div className={styles.resourceMatrix}>
                        <div className={styles.resourceCell} title="Fuel">
                            <span><img src={fuelIcon} alt="Fuel" /></span> {resources.fuel.toLocaleString()}
                        </div>
                        <div className={styles.resourceCell} title="Steel">
                            <span><img src={steelIcon} alt="Steel" /></span> {resources.steel.toLocaleString()}
                        </div>
                        <div className={styles.resourceCell} title="Ammo">
                            <span><img src={ammoIcon} alt="Ammo" /></span> {resources.ammo.toLocaleString()}
                        </div>
                        <div className={styles.resourceCell} title="Bauxite">
                            <span><img src={bauxiteIcon} alt="Bauxite" /></span> {resources.bauxite.toLocaleString()}
                        </div>
                    </div>
                </div>
            </header>

            {/* =========================================================
            2. CORE LAYOUT: SIDEBAR & CENTRAL CANVAS
            ========================================================= */}
            <div className={styles.mainLayoutContent}>
                {/* Left Side Menu - Dynamically scaleable and dynamic visibility toggled*/}
                <aside className={`${styles.leftSidebar} ${isTopOverlayOpen ? styles.sidebarHidden : ''}`}>
                    {SIDEBAR_BUTTONS.map((btn) => (
                        <button
                            key={btn.id}
                            onClick={() => handleNavigation(btn.id)}
                            className={`${styles.sidebarBtn} ${state.currentView === btn.id ? styles.activeSidebarBtn : ''}`}
                        >
                            {btn.label}
                        </button>
                    ))}
                </aside>

                {/* Main Viewport Workspace Container */}
                <main className={styles.ambientViewport}>
                    {/* The Background Base Layer Context */}
                    <div className={styles.viewportContent}>
                        <h2>Main Base Viewport Layer</h2>
                        <p>This background layer remains active behind sliding command nodes.</p>
                    </div>
                    {/* =========================================================
                        DYNAMIC OVERLAY ENGINE (Single Shell Instance Per View)
                    ========================================================= */}
                    {Object.entries(OVERLAY_MODULES).map(([viewId, config]) => {
                        const isOpen = state.currentView === viewId;

                        return (
                            <OverlayWrapper
                                key={viewId}
                                isOpen={isOpen}
                                headerText={config.header}
                                onClose={() => handleNavigation('home')}
                                showBackButton={config.showBackButton ?? false}
                                className={config.highPriority ? 'highPriorityLayer' : ''}
                            >
                                {/* 
                                    Mount content ONLY when open. 
                                    This prevents background updates/mounting overhead 
                                    while preserving slide CSS transitions on the wrapper itself.
                                    */}
                                {isOpen && config.render(apiUrl, handleNavigation)}
                            </OverlayWrapper>
                        );
                    })}
                </main>
            </div>

            {/* =========================================================
            3. LOWER RIGHT HUB: RADIAL SORTIE SLIDEOUT (Dynamic Engine)
            ========================================================= */}
            <div
                className={styles.sortieControlHub}
                ref={sortieRef}
                onMouseEnter={sortieModeActive ? handleHubMouseEnter : undefined}
                onMouseLeave={sortieModeActive ? handleHubMouseLeave : undefined}
                style={{
                    position: 'fixed',
                    bottom: '12px',
                    right: '12px',
                    width: `${hubSize}px`,
                    height: `${hubSize}px`,
                    overflow: 'visible',
                    '--hub-offset': `${hubRadius}px`,
                } as React.CSSProperties}
            >
                {/* Core Circular Trigger Toggle - Safely hidden during active overlay checks */}
                {!isSubOverlayOpen && (
                    <>
                        <button
                            onClick={handleMainHubClick}
                            className={`${styles.circleSortieBtn} ${state.currentView !== 'home' && !sortieModeActive ? styles.circleHomeMode : ''
                                } ${state.isSortieFanOpen ? styles.btnActive : ''}`}
                        >
                            {getHubButtonLabel(state.currentView, state.isSortieFanOpen)}
                        </button>

                        {/* Fan-out menu nodes */}
                        <div className={`${styles.sortieFanMenu} ${state.isSortieFanOpen ? styles.fanActive : ''}`}>
                            <button onClick={() => handleNavigation('sortie')} className={`${styles.fanNode} ${styles.nodeSortie}`}>Sortie</button>
                            <button onClick={() => handleNavigation('exercise')} className={`${styles.fanNode} ${styles.nodeExercise}`}>Exercise</button>
                            <button onClick={() => handleNavigation('expeditions')} className={`${styles.fanNode} ${styles.nodeExpeditions}`}>Expeditions</button>
                        </div>
                    </>
                )}
            </div>

            {/* --- FUTURE OVERLAY LAYER TARGET --- */}
            {/* Overlays like <InventoryModal /> will be conditionally mounted here 
          using CSS absolute positioning to cover the viewport without breaking layout. */}
        </div>
    );
};


//TODO: Implement the UI, and the GameConfigs for each World. I am undecided again about the database stuff. 
// I feel like it is unnecessary to have db tables for this.
// export interface PlayerProgress {
//     clearCount: number;
//     isCleared: boolean;
//     currentPhase: number;
//     phaseClearCount: number;
// }

// export interface WorldStage {
//     id: number;
//     stageType: 'normal' | 'special';
//     name: string;
//     description: string | null;
//     clearsRequired: number;
//     hasBossHealthBar: boolean;
//     nodeCount: number;
//     playerProgress: PlayerProgress | null;
//     recommendedFleetStats?: StatsMap;
// }

// export interface World {
//     id: number;
//     name: string;
//     description: string | null;
//     stages: WorldStage[];
// }

interface SortieOverlayProps {
    apiUrl: string;
    onSelectStage?: (worldTemplateId: number, stageId: number) => void;
    // onSubOverlayChange?: any;
}

export const SortieOverlay: React.FC<SortieOverlayProps> = ({ apiUrl, onSelectStage }) => {
    const queryClient = useQueryClient();

    // 1. World Query
    const {
        data: worlds = [],
        isLoading: isWorldSortieLoading,
        refetch: fetchWorld,
    } = useQuery<WorldDto[]>({
        queryKey: ['world', apiUrl],
        queryFn: async () => {
            const response = await fetch(`${apiUrl}/api/world/get-worlds-and-stages`, {
                method: 'GET',
                credentials: 'include',
            });
            const data = await response.json();
            if (data.success && Array.isArray(data.data)) {
                return data.data;
            }
            throw new Error('Invalid API response format');
        },
        enabled: Boolean(apiUrl),
    });

    const [extraOperationView, setExtraOperationView] = useState<boolean>(false);
    const [currentWorldIndex, setCurrentWorldIndex] = useState<number>(0);
    const [selectedStage, setSelectedStage] = useState<{
        worldId: number;
        stageId: number;
        description: string;
        recommendedFleetStats: StatsMap;
    } | null>(null);

    const isLoading = isWorldSortieLoading;

    const currentWorld = worlds[currentWorldIndex] || {
        id: currentWorldIndex + 1,
        name: `World ${currentWorldIndex + 1}`,
        description: null,
        stages: [],
    };

    const handleStageCardClick = (worldId: number, stageId: number) => {
        const world = worlds.find((w) => w.id === worldId) ?? currentWorld;
        const stage = world.stages.find((s) => s.id === stageId);
        const description = stage?.description ?? '';
        const recommendedFleetStats = stage?.recommendedFleetStats ?? {};

        setSelectedStage({ worldId, stageId, description, recommendedFleetStats });
        onSelectStage?.(worldId, stageId);
    };

    const handleClosePreview = () => {
        setSelectedStage(null);
    };
    const { setActiveSubOverlay } = useSubOverlay();

    useEffect(() => {
        setActiveSubOverlay(selectedStage ? 'stage-preview' : null);
        return () => setActiveSubOverlay(null);
    }, [selectedStage, setActiveSubOverlay]);

    // useEffect(() => {
    //     onSubOverlayChange?.(Boolean(selectedStage));
    //     return () => onSubOverlayChange?.(false);
    // }, [selectedStage, onSubOverlayChange]);

    // Helper to render an individual stage card based on state
    const renderStageCard = (targetStageId: number) => {
        const stage = currentWorld.stages.find((s: WorldStageDto) => s.id === targetStageId);

        // 1. Unimplemented (Stage data doesn't exist in fetched world yet)
        if (!stage) {
            return (
                <div
                    key={targetStageId}
                    style={{
                        border: '1px dashed #666',
                        padding: '16px',
                        textAlign: 'center',
                        opacity: 0.5,
                        position: 'relative',
                        minHeight: '120px',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'center',
                        alignItems: 'center',
                    }}
                >
                    <div style={{ fontSize: '14px', fontStyle: 'italic' }}>Coming Soon</div>
                </div>
            );
        }

        const isUnlocked = stage.playerProgress !== null;

        // 2. Locked and Implemented (Stage exists but no progress record)
        if (!isUnlocked) {
            return (
                <div
                    key={targetStageId}
                    style={{
                        border: '1px solid #444',
                        padding: '16px',
                        textAlign: 'center',
                        backgroundColor: 'var(--bg-main)',
                        position: 'relative',
                        minHeight: '120px',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'center',
                        alignItems: 'center',
                        cursor: 'not-allowed',
                    }}
                >
                    <div style={{ fontSize: '20px', marginBottom: '8px' }}><PadlockIcon /></div>
                    <div style={{ fontWeight: 'bold', letterSpacing: '2px' }}>???</div>
                </div>
            );
        }

        // 3. Unlocked and Accessible
        return (
            <div
                key={targetStageId}
                onClick={() => handleStageCardClick(currentWorld.id, stage.id)}
                style={{
                    border: '2px solid #4a90e2',
                    padding: '16px',
                    textAlign: 'left',
                    backgroundColor: 'var(--bg-main)',
                    position: 'relative',
                    minHeight: '120px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'flex-end',
                    alignItems: 'flex-start',
                    cursor: 'pointer',
                    transition: 'transform 0.1s ease',
                }}
            >
                {/* Top Left: Stage Identifier / Stub */}
                <div style={{ position: 'absolute', top: '8px', left: '8px', fontSize: '12px' }}>
                    Region {stage.id}
                </div>

                {/* Top Right: Health Bar Indicator */}
                <div style={{ position: 'absolute', top: '8px', right: '8px', fontSize: '12px', width: '30%' }}>
                    {!stage.hasBossHealthBar && (
                        <StageHealthBar
                            clearsRequired={5}
                            currentClears={stage.playerProgress?.clearCount || 0}
                        />
                    )}
                </div>

                {/* Bottom, Aligned Left: Stage Name Heading */}
                <div style={{ width: '100%', fontWeight: 'bold', fontSize: '20px' }}>
                    {stage.name}
                </div>
            </div>
        );
    };

    return (
        <div
            style={{
                position: 'relative',
                padding: '20px',
                color: 'var(--color-text)',
                backgroundColor: 'var(--bg-main)',
                fontFamily: 'sans-serif',
                display: 'flex',
                flexDirection: 'column',
                height: '100%',
                overflow: 'hidden',
            }}
        >
            {isLoading ? (
                <div style={{ textAlign: 'center', padding: '40px' }}>Loading Sortie Data...</div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
                    <div
                        className={'styles.SortieOverlayHeaderRow'}
                        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}
                    >
                        <h2 style={{ color: 'var(--color-text)' }}>{currentWorld.name}: Active Operations</h2>
                        <div>
                            <button
                                onClick={() => setExtraOperationView(false)}
                                style={{
                                    marginRight: '10px',
                                    padding: '6px 12px',
                                    background: !extraOperationView ? '#4a90e2' : '#333',
                                    color: '#fff',
                                    border: 'none',
                                    cursor: 'pointer',
                                }}
                            >
                                Normal Operations
                            </button>
                            <button
                                onClick={() => setExtraOperationView(true)}
                                style={{
                                    padding: '6px 12px',
                                    background: extraOperationView ? '#e24a4a' : '#333',
                                    color: '#fff',
                                    border: 'none',
                                    cursor: 'pointer',
                                }}
                            >
                                Extra Operations
                            </button>
                        </div>
                    </div>

                    <div
                        className={'styles.SortieOverlayMainContent'}
                        style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, marginBottom: '20px' }}
                    >
                        {!extraOperationView ? (
                            // Normal Stages: 2x2 Grid (Stages 1 to 4)
                            <div
                                className={'styles.SortieOverlayMainGrid'}
                                style={{
                                    display: 'grid',
                                    gridTemplateColumns: 'repeat(2, 1fr)',
                                    gridTemplateRows: 'repeat(2, 1fr)',
                                    gap: '16px',
                                    flex: 1,
                                    minHeight: 0,
                                }}
                            >
                                {[1, 2, 3, 4].map((stageId) => renderStageCard(stageId))}
                            </div>
                        ) : (
                            // Extra Operations / Special Stages (Stages 5 to 7)
                            <div>
                                <h3 style={{ marginBottom: '12px', color: '#e24a4a' }}>Monthly Special Operations</h3>
                                <div style={{ display: 'flex', flexDirection: 'column', flex: 1, gap: '16px' }}>
                                    {[5, 6, 7].map((stageId) => renderStageCard(stageId))}
                                </div>
                            </div>
                        )}

                        <div className={'styles.SortieOverlayExtraOperationsButtonHolder'} style={{ marginTop: '16px', textAlign: 'right' }}>
                            {/* Additional control placeholders if needed */}
                        </div>
                    </div>

                    {/* World Selection Row (Supports 8 buttons as requested) */}
                    <div
                        className={'styles.SortieOverlayWorldButtonRow'}
                        style={{
                            display: 'flex',
                            gap: '8px',
                            overflowX: 'auto',
                            paddingBottom: '8px',
                            marginBottom: '20px',
                            marginTop: 'auto',
                        }}
                    >
                        {Array.from({ length: 8 }, (_, index) => {
                            const worldNum = index + 1;
                            const isSelected = currentWorldIndex === index;
                            return (
                                <button
                                    key={worldNum}
                                    onClick={() => {
                                        setCurrentWorldIndex(index);
                                        setExtraOperationView(false);
                                    }}
                                    style={{
                                        padding: '10px 16px',
                                        backgroundColor: isSelected ? '#4a90e2' : '#222',
                                        color: '#fff',
                                        border: '1px solid #444',
                                        cursor: 'pointer',
                                        fontWeight: isSelected ? 'bold' : 'normal',
                                        borderRadius: '4px',
                                    }}
                                >
                                    Zone {worldNum}
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Right-extending Stage Preview Drawer + Click-Outside Backdrop */}
            {/* Stage Preview Modal */}
            {selectedStage && (
                <ModalBackdrop onClose={handleClosePreview}>
                    <div
                        style={{
                            width: 'min(1280px, 94vw)',
                            height: 'min(860px, 90vh)',
                            maxHeight: '100%',
                        }}
                    >
                        <WorldStagePreviewOverlay
                            worldId={selectedStage.worldId}
                            stageId={selectedStage.stageId}
                            description={selectedStage.description}
                            apiUrl={apiUrl}
                            recommendedFleetStats={selectedStage.recommendedFleetStats}

                        />
                    </div>
                </ModalBackdrop>
            )}
        </div>
    );
};

interface WorldStagePreviewProps {
    worldId?: number;
    stageId?: number;
    description?: string;
    apiUrl: string;
    recommendedFleetStats?: StatsMap;
}

export const WorldStagePreviewOverlay: React.FC<WorldStagePreviewProps> = ({
    worldId,
    stageId,
    description,
    apiUrl,
    recommendedFleetStats
}) => {
    return (
        <div
            style={{
                display: 'flex',
                flexDirection: 'row',
                width: '100%',
                height: '100%',
                backgroundColor: 'var(--bg-main, #1a1a1a)',
                color: 'var(--color-text, #fff)',
                overflow: 'hidden',
                boxSizing: 'border-box',
            }}
        >
            {/* Left (30%): Stage Details */}
            <div
                style={{
                    width: '30%',
                    minWidth: 0,
                    height: '100%',
                    padding: '20px',
                    backgroundColor: 'var(--bg-main)',
                    color: 'var(--color-text, #fff)',
                    overflowY: 'auto',
                    boxSizing: 'border-box',
                }}
            >
                <h3>Stage Details - World {worldId || 1}, Stage {stageId || 1}</h3>
                <p>Select fleet configuration and prepare for sortie.</p>
                <p>{description}</p>
            </div>

            {/* Right (70%): Fleet Selector UI */}
            <div
                style={{
                    width: '70%',
                    minWidth: 0,
                    height: '100%',
                    minHeight: 0,
                    overflow: 'hidden',
                    boxSizing: 'border-box',
                }}
            >
                <FleetSelectorOverlay apiUrl={apiUrl} overrideText={'Start Sortie'} recommendedTotalStats={recommendedFleetStats} />
            </div>
        </div>
    );
};