import React, { useReducer, useRef, useEffect, useState } from 'react';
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
import { type CoreResources, type SecondaryCoreResources } from '@deephorizon/shared'
import { FleetOrganizer } from './overlays/FleetOrganizer/FleetOrganizer';

import {RefitYard} from './overlays/RefitYard'



// ============================================================================
// REDUCER & STATE DEFINITIONS
// ============================================================================
type ViewType = 'home' | 'base' | 'fleet' | 'resupply' | 'refit' | 'repair' | 'build' | 'improve' | 'item';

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
    render: (apiUrl, handleNav) => <RefitYard apiUrl={apiUrl} onBack={() => handleNav('home')} />,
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
    showBackButton: false,
    render: () => <p>Custom content for Resupply module.</p>,
  },
  repair: {
    header: 'REPAIR COMMAND MODULE',
    showBackButton: false,
    render: () => <p>Custom content for Repair module.</p>,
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

interface PlayerData extends
    Partial<Record<CoreResources, number>>,
    Partial<Record<SecondaryCoreResources, number>> {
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
const STAGE_THEMES = ['dark', 'light', 'beige'] as const
type StageTheme = typeof STAGE_THEMES[number];

export const DeepHorizonFrame: React.FC<DeepHorizonFrameProps> = ({
    initialPlayerData,
    apiUrl,
    userName,
    onClose,
    onLogout,
}) => {
    // Theme state configuration (Defaults to dark, unexposed to UI for now)
    const [currentTheme, setCurrentTheme] = useState<StageTheme>('dark');

    const handleCycleTheme = () => {
        const currentIndex = STAGE_THEMES.indexOf(currentTheme);
        const nextIndex = (currentIndex + 1) % STAGE_THEMES.length;
        setCurrentTheme(STAGE_THEMES[nextIndex]);
    };


    // Sortie Menu Expansion State
    // FIXED: Click-outside hook now accurately dispatches to the central UI state tracking matrix
    const sortieRef = useRef<HTMLDivElement>(null)
    useClickOutside(sortieRef, () => {
        if (state.isSortieFanOpen) {
            dispatch({ type: 'CLOSE_SORTIE_FAN' });
        }
    });

    const lastCheckTimeRef = useRef<number>(Date.now());
    const [state, dispatch] = useReducer(uiReducer, initialUIState);
    // --- Core Action Coordinator ---
    const handleNavigation = async (targetView: ViewType) => {
        dispatch({ type: 'SET_VIEW', payload: targetView });

        // Lazy resource catch-up checker when returning Home
        if (targetView === 'home') {
            const now = Date.now();
            const sixtySeconds = 60 * 1000;

            if (now - lastCheckTimeRef.current >= sixtySeconds) {
                console.log("[Resource Sync] 1 minute elapsed. Triggering catch-up passive generation...");
                try {
                    // Note: Ensure credentials pass correctly through for Fastify session validation
                    const response = await fetch(`${apiUrl}/api/player/sync-resources`, {
                        method: 'POST',
                        credentials: 'include'
                    });
                    const data = await response.json();

                    if (response.ok && data.success) {
                        console.log("[Resource Sync] Live catch-up complete:", data.data);

                        // Dynamically update state using data matching the backend's resource data payload
                        setResources((prev) => ({
                            ...prev,
                            fuel: data.data.fuel ?? resources.fuel,
                            ammo: data.data.ammo ?? resources.ammo,
                            steel: data.data.steel ?? resources.steel,
                            bauxite: data.data.bauxite ?? resources.bauxite,
                            rareEarths: data.data.rareEarths ?? resources.rareEarths
                        }));

                        lastCheckTimeRef.current = Date.now();
                    }
                } catch (err) {
                    console.error("Resource background sync failed:", err);
                }
            }
        }
    };

    const { fetchInventory } = useGameInventoryData()
    // Lazy load or refresh data through Context state dynamically on navigation
    useEffect(() => {
        if (state.currentView === 'item') {
            fetchInventory(apiUrl);
        }
    }, [state.currentView, apiUrl, fetchInventory]);


    // --- Dynamic Control Hub Action ---
    const handleMainHubClick = (e: React.MouseEvent) => {
        if (state.currentView !== 'home') {
            // If an overlay is open, this button morphs into 'Home' and resets the view
            handleNavigation('home');
        } else {
            // Default behavior on base screen: Toggles the fan-out options
            dispatch({ type: 'TOGGLE_SORTIE_FAN' });
        }
    };
    // --- Core State Tracking for Live Resources ---
    const [resources, setResources] = useState({
        fuel: initialPlayerData?.fuel ?? 0,
        ammo: initialPlayerData?.ammo ?? 0,
        steel: initialPlayerData?.steel ?? 0,
        bauxite: initialPlayerData?.bauxite ?? 0,
        rareEarths: initialPlayerData?.rare_earths ?? 0,

        instant_construction: initialPlayerData?.instant_construction ?? 0,
        instant_repair: initialPlayerData?.instant_repair ?? 0,
        development_material: initialPlayerData?.development_material ?? 0,
        improvement_material: initialPlayerData?.improvement_material ?? 0,
    });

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
            setResources((prev) => ({
                ...prev, // Keep existing construction/material values intact!
                fuel: initialPlayerData.fuel ?? 0,
                ammo: initialPlayerData.ammo ?? 0,
                steel: initialPlayerData.steel ?? 0,
                bauxite: initialPlayerData.bauxite ?? 0,
                rareEarths: initialPlayerData?.rare_earths ?? 0,
            }));
        }
    }, [initialPlayerData]);

    // --- STUBS: Navigation Handlers ---
    const handleNavClick = (view: string) => {
        console.log(`Navigating to view: ${view} via ${apiUrl}`);
        // Future state mapping for sub-overlays goes here
    };

    // --- STUBS: Left Sidebar Command Handlers ---
    const handleCommandClick = (command: string) => {
        console.log(`Executing command module: ${command}`);
    };

    // --- STUBS: Sortie Action Handlers ---
    const handleSortieAction = (mode: string) => {
        console.log(`Launching operational mode: ${mode}`);
    };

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
                        <button onClick={() => handleNavClick('glossary')} className={styles.navBtn}>Glossary</button>
                        <button onClick={() => handleNavClick('info')} className={styles.navBtn}>Player Info</button>
                        <button onClick={() => handleNavClick('quest')} className={styles.navBtn}>Missions</button>
                        <button onClick={() => handleNavigation('item')}
                            className={`${styles.navBtn} ${state.currentView === 'item' ? styles.activeNavBtn : ''}`}>
                            Items
                        </button>
                        <button onClick={() => handleNavClick('shop')} className={styles.navBtn}>Item Shop</button>
                        <button
                            onClick={handleCycleTheme}
                            className={styles.themeToggleBtn}
                        >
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
                style={{
                    position: 'fixed',
                    bottom: '12px',
                    right: '12px',
                    width: `${hubSize}px`,
                    height: `${hubSize}px`,
                    overflow: 'visible',
                    '--hub-offset': `${hubRadius}px`
                } as React.CSSProperties}
            >
                {/* Core Circular Trigger Toggle - Safely hidden during active overlay checks */}
                <button
                    onClick={handleMainHubClick}
                    disabled={state.currentView === 'item'} /* Instantly disables clicks/hovers when overlay opens */
                    className={`${styles.circleSortieBtn} ${state.currentView !== 'home' ? styles.circleHomeMode : ''
                        } ${state.isSortieFanOpen ? styles.btnActive : ''}`}
                >
                    {state.currentView === 'home' ? 'Sortie' : 'Home'}
                </button>

                {/* Fan-out menu nodes */}
                <div className={`${styles.sortieFanMenu} ${state.isSortieFanOpen ? styles.fanActive : ''}`}>
                    <button onClick={() => handleNavClick('sortie')} className={`${styles.fanNode} ${styles.nodeSortie}`}>Sortie</button>
                    <button onClick={() => handleNavClick('exercise')} className={`${styles.fanNode} ${styles.nodeExercise}`}>Exercise</button>
                    <button onClick={() => handleNavClick('expeditions')} className={`${styles.fanNode} ${styles.nodeExpeditions}`}>Expeditions</button>
                </div>
            </div>


            {/* --- FUTURE OVERLAY LAYER TARGET --- */}
            {/* Overlays like <InventoryModal /> will be conditionally mounted here 
          using CSS absolute positioning to cover the viewport without breaking layout. */}
        </div>
    );
};