
import React, { useState, useEffect, useReducer } from 'react';
import { ShipClassCreatorPanel } from './ship-class/ShipClassCreatorPanel';
import { EquipmentCreatorPanel } from './equipment/EquipmentCreatorPanel'
import styles from './DeveloperFrame.module.css';
import EnemyCreatorPanel from './enemy-creator/EnemyCreatorPanel';
import WorldCreatorPanel from './world/WorldCreatorPanel'

// 1. Explicitly list our supported workspaces
export type WorkspaceTab = 'ship-class' | 'expedition' | 'equipment' | 'enemies' | 'world'| 'idle';

// 2. Define the structural UI state
interface DeveloperUiState {
  activeTab: WorkspaceTab;
  sidebarOpen: boolean;
  /**
   * FUTURE INTER-PANEL RELATIONAL LINKING & WORKSPACE MEMORY
   * Do not remove: Acts as a global clipboard/deep-link parameter when jumping between panels.
   * Example case: If a developer edits a Ship Class and needs to instantly fix an Equipment item,
   * this ID routes that specific asset (e.g., 'GUN_203MM') directly into the Equipment Workspace's focused state.
   */
  panelContextId: string | null; // For tracking active item IDs across switches if needed
}

// 3. Define action types
type DeveloperUiAction =
  | { type: 'SWITCH_TAB'; payload: WorkspaceTab }
  | { type: 'TOGGLE_SIDEBAR' }
  | { type: 'CLOSE_ACTIVE_PANEL' }
  | { type: 'SET_CONTEXT_ID'; payload: string | null };

const INITIAL_DEV_UI_STATE: DeveloperUiState = {
  activeTab: 'ship-class', // Defaulting to your active panel context
  sidebarOpen: true,
  panelContextId: null,
};

function developerUiReducer(state: DeveloperUiState, action: DeveloperUiAction): DeveloperUiState {
  switch (action.type) {
    case 'SWITCH_TAB':
      return {
        ...state,
        activeTab: action.payload,
        /**
         * Context Scrubbing/Housekeeping Rule:
         * If shifting tabs, we overwrite the context clipboard with either an explicit deep-link target
         * passed in the action payload, or reset it to null to ensure the newly mounted workspace panel
         * doesn't accidentally ingest residual target IDs left over from the previous panel.
         */
        // Proactive housekeeping: clear item sub-contexts when shifting workspaces
        panelContextId: null,
      };
    case 'TOGGLE_SIDEBAR':
      return {
        ...state,
        sidebarOpen: !state.sidebarOpen,
      };
    case 'CLOSE_ACTIVE_PANEL':
      return {
        ...state,
        activeTab: 'idle',
        panelContextId: null,
      };
    default:
      return state;
  }
}

interface DeveloperFrameProps {
  apiUrl: string;
  onClose: () => void;
}

export function DeveloperFrame({ apiUrl, onClose }: DeveloperFrameProps) {
  // Mount the central UI reducer engine
  const [uiState, dispatch] = useReducer(developerUiReducer, INITIAL_DEV_UI_STATE);

  const handleTabSwitch = (tab: WorkspaceTab) => {
    dispatch({ type: 'SWITCH_TAB', payload: tab });
  };

  const handleExitFrame = () => {
    dispatch({ type: 'CLOSE_ACTIVE_PANEL' });
    onClose();
  };
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  return (
    <div className={styles.developerFrameRoot} data-dev-theme={theme}>
      {/* Global Navigation Bar */}
      <nav className={styles.developerFrameNavbar}>
        <div className={styles.developerFrameNavLogo}>
          Developer Tools
        </div>

        <div className={styles.developerFrameNavbarThemeGroup}>
          <p>Current Theme: </p>
          <button onClick={toggleTheme} style={{minWidth:'30%', fontSize:'20px'}}><strong>{theme}</strong></button>
        </div>

        <ul className={styles.developerFrameNavLinks}>
          <li
            onClick={() => handleTabSwitch('ship-class')}
            className={`${styles.developerFrameNavItem} ${uiState.activeTab === 'ship-class' ? styles.developerFrameNavItemActive : ''}`}
          >
            Ship Class
          </li>
          <li
            onClick={() => handleTabSwitch('expedition')}
            className={`${styles.developerFrameNavItem} ${uiState.activeTab === 'expedition' ? styles.developerFrameNavItemActive : ''}`}
          >
            Expedition
          </li>
          <li
            onClick={() => handleTabSwitch('equipment')}
            className={`${styles.developerFrameNavItem} ${uiState.activeTab === 'equipment' ? styles.developerFrameNavItemActive : ''}`}
          >
            Equipment
          </li>
          <li
            onClick={() => handleTabSwitch('enemies')}
            className={`${styles.developerFrameNavItem} ${uiState.activeTab === 'enemies' ? styles.developerFrameNavItemActive : ''}`}
          >
            Enemies
          </li>
          <li
            onClick={() => handleTabSwitch('world')}
            className={`${styles.developerFrameNavItem} ${uiState.activeTab === 'world' ? styles.developerFrameNavItemActive : ''}`}
          >
            World
          </li>
        </ul>

        <div className={styles.developerFrameExitWrapper}>
          <button
            type="button"
            onClick={onClose}
            className={styles.developerFrameExitBtn}
          >
            Exit Dev
          </button>
        </div>
      </nav>

      {/* Unified Core Workspace Switchboard */}
      {(() => {
        switch (uiState.activeTab) {
          case 'ship-class':
            return <ShipClassCreatorPanel apiUrl={apiUrl} />;

          case 'expedition':
            return (
              <div className={styles.developerFrameWorkspace}>
                <h3>🗺️ Expedition Pipeline Workspace</h3>
                {/* <ExpeditionManagementPanel apiUrl={apiUrl} /> */}
                <p>Ready for Expedition mapping modules insertion.</p>
              </div>
            );

          case 'equipment':
            return (
              <EquipmentCreatorPanel apiUrl={apiUrl} />
            );

          case 'enemies':
            return (
              <EnemyCreatorPanel apiUrl={apiUrl}/>
            );
          case 'world':
            return(
              <WorldCreatorPanel apiUrl={apiUrl}/>
            );
          case 'idle':
          default:
            return (
              <div className={styles.developerFrameWorkspaceIdle}>
                <h3>💤 IDE STATE</h3>
                <p>Select a registry block tool above to initialize a developer pipeline sub-workspace.</p>
              </div>
            );
        }
      })()}

    </div>
  );
}