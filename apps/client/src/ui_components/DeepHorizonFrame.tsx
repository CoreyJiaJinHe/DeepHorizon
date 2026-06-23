import React, { useState, useEffect, useRef } from 'react';
// 1. Import the CSS module
import styles from './DeepHorizonFrame.module.css';

interface PlayerData {
    level: number;

    fuel?: number;
    ammo?: number;
    steel?: number;
    bauxite?: number;

    fleetSize?: number;
    // Expand this interface as your backend structure grows
}
interface DeepHorizonFrameProps {
    initialPlayerData: PlayerData | null;
    apiUrl: string;
    userName: string;
    onLogout: () => Promise<void>;
}

// Internal Theme Type Definition
const STAGE_THEMES = ['dark', 'light', 'beige'] as const
type StageTheme = typeof STAGE_THEMES[number];

export const DeepHorizonFrame: React.FC<DeepHorizonFrameProps> = ({
    initialPlayerData,
    apiUrl,
    userName,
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
    const [isSortieOpen, setIsSortieOpen] = useState(false);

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
        setIsSortieOpen(false); // Close menu after choice
    };

    // Easily extendable Left Sidebar button configuration array
    const sidebarButtons = [
        { id: 'fleet', label: 'Fleet' },
        { id: 'resupply', label: 'Resupply' },
        { id: 'refit', label: 'Refit' },
        { id: 'repair', label: 'Repair' },
        { id: 'build', label: 'Build' },
        { id: 'base', label: 'Base' },
        { id: 'improve', label: 'Improve' },
    ];








    const frameRef = useRef<HTMLDivElement>(null);

    // Track viewport scale to dynamically calculate button dimensions
    const [windowWidth, setWindowWidth] = useState(window.innerWidth);
    const [windowHeight, setWindowHeight] = useState(window.innerHeight);

    useEffect(() => {
        const handleResize = () => {
            setWindowWidth(window.innerWidth);
            setWindowHeight(window.innerHeight);
        }

        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // MATHEMATICAL BASIS FOR THE HUBS RADIUS:
    // Dynamically scales between 180px and 260px based on screen size (14% of width)
    const hubSize = Math.max(180, Math.min(260, windowWidth * 0.14));

    // Set the precise distance from the screen edge (almost touching the corner)
    const edgeMargin = 12;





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
                        <span className={styles.levelBadge}>LVL {initialPlayerData?.level || 1}</span>
                    </div>
                    <div className={styles.metaPlaceholders}>
                        <div className={styles.metaPlaceholder}>Placeholder 1</div>
                        <div className={styles.metaPlaceholder}>Placeholder 2</div>
                        <div className={styles.metaPlaceholder}>Placeholder 3</div>
                    </div>
                    <button onClick={onLogout} className={styles.abortBtn}>Abort Session</button>
                </div>

                {/* Row B: Navigation & Resource Hub */}
                <div className={styles.gameNavBar}>
                    <div className={styles.navButtonsGroup}>
                        <button onClick={() => handleNavClick('shop')} className={styles.navBtn}>Item Shop</button>
                        <button onClick={() => handleNavClick('glossary')} className={styles.navBtn}>Glossary</button>
                        <button onClick={() => handleNavClick('info')} className={styles.navBtn}>Player Info</button>
                        <button onClick={() => handleNavClick('quest')} className={styles.navBtn}>Quest</button>
                        <button 
                            onClick={handleCycleTheme}
                            className={styles.themeToggleBtn}
                            >
                            Current Console Mode: {currentTheme.toUpperCase()}
                        </button>
                    </div>

                    {/* 2x2 Resource Matrix Block */}
                    <div className={styles.resourceMatrix}>
                        <div className={styles.resourceCell}><span>🪙</span> 12,500</div>
                        <div className={styles.resourceCell}><span>💎</span> 4,800</div>
                        <div className={styles.resourceCell}><span>⚡</span> 350/500</div>
                        <div className={styles.resourceCell}><span>📦</span> 89</div>
                    </div>
                </div>
            </header>

            {/* =========================================================
          2. CORE LAYOUT: SIDEBAR & CENTRAL CANVAS
          ========================================================= */}
            <div className={styles.mainLayoutContent}>
                {/* Left Side Menu - Dynamically scaleable */}
                <aside className={styles.leftSidebar}>
                    {sidebarButtons.map((btn) => (
                        <button
                            key={btn.id}
                            onClick={() => handleCommandClick(btn.id)}
                            className={styles.sidebarBtn}
                        >
                            {btn.label}
                        </button>
                    ))}
                </aside>

                {/* Dynamic Background Viewport (Base Layer Canvas) */}
                <main className={styles.ambientViewport}>
                    <div className={styles.viewportContent}>
                        {/* Standard base graphics or scene renders inside here */}
                    </div>

                    {/* =========================================================
              3. LOWER RIGHT HUB: RADIAL SORTIE SLIDEOUT (Dynamic Engine)
              ========================================================= */}
                    {(() => {
                        // Read the exact rendered positions of the game container
                        const rect = frameRef.current?.getBoundingClientRect();

                        // Fallback to viewport defaults if ref hasn't rendered on initial tick
                        const targetTop = rect ? rect.bottom : windowHeight;
                        const targetLeft = rect ? rect.right : windowWidth;

                        return (
                            <div
                                className={styles.sortieControlHub}
                                style={{
                                    position: 'fixed',
                                    bottom: '12px',     /* Absolute distance from the bottom window edge */
                                    right: '12px',      /* Absolute distance from the right window edge */
                                    width: `${hubSize}px`,
                                    height: `${hubSize}px`,
                                    overflow: 'visible'
                                }}
                            >

                                {/* Core Circular Trigger Toggle */}
                                <button
                                    onClick={() => setIsSortieOpen(!isSortieOpen)}
                                    className={`${styles.circleSortieBtn} ${isSortieOpen ? styles.btnActive : ''}`}
                                >
                                    Sortie
                                </button>
                                {/* Fan-out menu nodes */}
                                <div className={`${styles.sortieFanMenu} ${isSortieOpen ? styles.fanActive : ''}`}>
                                    <button onClick={() => handleSortieAction('sortie')} className={`${styles.fanNode} ${styles.nodeSortie}`}>Sortie</button>
                                    <button onClick={() => handleNavClick('exercise')} className={`${styles.fanNode} ${styles.nodeExercise}`}>Exercise</button>
                                    <button onClick={() => handleNavClick('expeditions')} className={`${styles.fanNode} ${styles.nodeExpeditions}`}>Expeditions</button>
                                </div>

                            </div>
                        );
                    })()}
                </main>
            </div>

            {/* --- FUTURE OVERLAY LAYER TARGET --- */}
            {/* Overlays like <InventoryModal /> will be conditionally mounted here 
          using CSS absolute positioning to cover the viewport without breaking layout. */}
        </div>
    );
};