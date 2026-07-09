
import React, { useState, useEffect, useReducer } from 'react';
import { ShipClassCreatorPanel } from './ship-class/ShipClassCreatorPanel';
import {EquipmentCreatorPanel} from './equipment/EquipmentCreatorPanel'
import styles from './DeveloperFrame.module.css';

// 1. Explicitly list our supported workspaces
export type WorkspaceTab = 'ship-class' | 'expedition' | 'equipment' | 'enemies' | 'idle';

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
    <div className={styles['dev-frame-root']} data-dev-theme={theme}>
      {/* Global Navigation Bar */}
      <nav className={styles['dev-frame-navbar']}>
        {/* style={{ height: '60px', position: "sticky", top: 0, zIndex: 50, background: '#1a202c', display: 'flex', alignItems: 'center', padding: '0 20px' }}> */}
        <div className={styles['nav-logo']}>
        {/* // style={{ color: '#fff', fontWeight: 'bold', marginRight: '40px', fontFamily: 'monospace' }}> */}
          Developer Tools
        </div>
        <div className={styles['dev-frame-navbar-theme']}>
          <p>Current Theme: <strong>{theme}</strong></p>
          <button onClick={toggleTheme}>Toggle Theme</button>
        </div>
        <ul className="nav-links" style={{ display: 'flex', alignItems: 'center', gap: "30px", listStyle: 'none', margin: 0, padding: 0, fontFamily: 'monospace', color: '#cbd5e0' }}>
          <li 
            onClick={() => handleTabSwitch('ship-class')}
            style={{ 
              cursor: 'pointer', 
              color: uiState.activeTab === 'ship-class' ? '#ecc94b' : 'inherit',
              fontWeight: uiState.activeTab === 'ship-class' ? 'bold' : 'normal'
            }}
          >
            Ship Class
          </li>
          <li 
            onClick={() => handleTabSwitch('expedition')} 
            style={{ 
              cursor: 'pointer', 
              color: uiState.activeTab === 'expedition' ? '#ecc94b' : 'inherit',
              fontWeight: uiState.activeTab === 'expedition' ? 'bold' : 'normal'
            }}
          >
            Expedition
          </li>
          <li 
            onClick={() => handleTabSwitch('equipment')} 
            style={{ 
              cursor: 'pointer', 
              color: uiState.activeTab === 'equipment' ? '#ecc94b' : 'inherit',
              fontWeight: uiState.activeTab === 'equipment' ? 'bold' : 'normal'
            }}
          >
            Equipment
          </li>
          <li 
            onClick={() => handleTabSwitch('enemies')} 
            style={{ 
              cursor: 'pointer', 
              color: uiState.activeTab === 'enemies' ? '#ecc94b' : 'inherit',
              fontWeight: uiState.activeTab === 'enemies' ? 'bold' : 'normal'
            }}
          >
            Enemies
          </li>
        </ul>
        <div style={{marginLeft:'auto', alignItems:'end'}}>
        <button type="button" onClick={onClose} style={{ background: '#e53e3e', border: 'none', color: '#fff', padding: '6px 16px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>
          Exit Dev
        </button>
        </div>
      </nav>

      {/* Unified Core Workspace Switchboard */}
      {(() => {
        switch (uiState.activeTab) {
          case 'ship-class':
            return <ShipClassCreatorPanel apiUrl={apiUrl}/>;
            
          case 'expedition':
            return (
              <div style={{ padding: '25px', color: '#cbd5e0', fontFamily: 'monospace' }}>
                <h3>🗺️ Expedition Pipeline Workspace</h3>
                {/* <ExpeditionManagementPanel apiUrl={apiUrl} /> */}
                <p>Ready for Expedition mapping modules insertion.</p>
              </div>
            );
            
          case 'equipment':
            return (
              <EquipmentCreatorPanel apiUrl={apiUrl}/>
            );
            
          case 'enemies':
            return (
              <div style={{ padding: '25px', color: '#cbd5e0', fontFamily: 'monospace' }}>
                <h3>👾 Enemy Profile Form</h3>
                {/* <EnemyManagementPanel apiUrl={apiUrl} /> */}
                <p>Ready for Combat target parameter overrides.</p>
              </div>
            );

          case 'idle':
          default:
            return (
              <div style={{ padding: '40px', color: '#a0aec0', fontFamily: 'monospace', textAlign: 'center' }}>
                <h3>💤 IDE STATE</h3>
                <p>Select a registry block tool above to initialize a developer pipeline sub-workspace.</p>
              </div>
            );
        }
      })()}
      
    </div>
  );
}