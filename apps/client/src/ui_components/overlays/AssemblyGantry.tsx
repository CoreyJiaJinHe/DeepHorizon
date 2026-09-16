import React, { useState, useEffect } from 'react';
import styles from './AssemblyGantry.module.css';
import { ShipAssemblyPanel } from "./AssemblyGantry/ShipAssemblyPanel"
import { ShipDisassemblyPanel } from "./AssemblyGantry/ShipDisassemblyPanel"
import { EquipmentDisassemblyPanel } from "./AssemblyGantry/EquipmentDisassemblyPanel"
import { EquipmentAssemblyPanel } from "./AssemblyGantry/EquipmentAssemblyPanel"
import { useGameInventoryData } from '../../context/InventoryDataContext';
// --- Types & Interfaces ---
type ActivePanel = 'NONE' | 'CONSTRUCT_SHIP' | 'DISASSEMBLE_SHIP' | 'CONSTRUCT_EQUIPMENT' | 'DISASSEMBLE_EQUIPMENT';

interface AssemblyGantryProps {
  apiUrl: string;
  onBack: () => void;
}

// export interface ShipyardSlot {
//   shipyardIndex: number;
//   availability: 'available' | 'occupied';
//   shipTemplateCode: string | null;
//   startedAt: string | number | null; // Adjust type (string, number, Date) based on your API
//   endsAt: string | number | null;     // Adjust type based on your API
//   displayDurationSeconds: number;
//   isComplete: boolean;
// }

export const AssemblyGantry: React.FC<AssemblyGantryProps> = ({ apiUrl }) => {
  const [activePanel, setActivePanel] = useState<ActivePanel>('NONE');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const {fetchInventory, fetchResources , isRareEarthsUnlocked, checkRareEarthsProgression } = useGameInventoryData();
  const togglePanel = (panel: ActivePanel) => {
    setActivePanel((prev) => (prev === panel ? 'NONE' : panel));
  };

  useEffect(() => {
    checkRareEarthsProgression();
  }, [apiUrl, checkRareEarthsProgression]);

  // Load fresh inventory and resource data once when entering Assembly Gantry
  useEffect(() => {
    fetchInventory();
    fetchResources();
  }, [apiUrl, fetchInventory, fetchResources]);


  // useEffect(() => {
  //   const checkIfRareEarthsUnlocked = async () => {
  //     setIsLoading(true)
  //     setError(null);
  //     try {
  //       const response = await fetch(`${apiUrl}/api/player/check-rare-earth-progression`, {
  //         method: 'POST',
  //         credentials: 'include',
  //       });
  //       if (!response.ok) {
  //         throw new Error(`Failed to fetch flag: ${response.statusText}`);
  //       }
  //       const data = await response.json();
  //       if (data.success) {
  //         setRareEarthsFlag(rareEarthsFlag)
  //       } else {
  //         throw new Error("Invalid API response format");
  //       }
  //     }
  //     catch (err) {
  //       console.error('Error checking rare earths flag:', err);
  //       setError('Failed to check rare earths flag.');
  //     }
  //     finally {
  //       setIsLoading(false)
  //     }
  //   }
  //   checkIfRareEarthsUnlocked()
  // }, [apiUrl, setError, setIsLoading])

  return (
    <div className={styles.gantryContainer}>
      {/* Left Sidebar Layout Grid */}
      <aside className={styles.gantrySidebar}>
        <header className={styles.gantrySidebarHeader}>
          <h1 className={styles.gantrySidebarTitle}>The Assembly Gantry</h1>
          <p className={styles.gantrySidebarSubtitle}>
            Hull Construction & Systems Hardware Management
          </p>
        </header>

        <div className={styles.gantryNavigationButtonGroup}>
          {/* Construct Ship Button */}
          <button
            onClick={() => togglePanel('CONSTRUCT_SHIP')}
            className={`${styles.gantryNavButton} ${activePanel === 'CONSTRUCT_SHIP' ? styles.gantryNavButtonActive : ''}`}
          >
            <h3 className={styles.gantryNavButtonTitle}>Construct Ship</h3>
            <p className={styles.gantryNavButtonDescription}>
              Deploy localized drydock berths to assemble vessel hulls.
            </p>
          </button>

          {/* Disassemble Ship Button */}
          <button
            onClick={() => togglePanel('DISASSEMBLE_SHIP')}
            className={`${styles.gantryNavButton} ${activePanel === 'DISASSEMBLE_SHIP' ? styles.gantryNavButtonActive : ''}`}
          >
            <h3 className={styles.gantryNavButtonTitle}>Disassemble Ship</h3>
            <p className={styles.gantryNavButtonDescription}>
              Scrap hulls to reclaim basic resources.
            </p>
          </button>

          {/* Construct Equipment Button */}
          <button
            onClick={() => togglePanel('CONSTRUCT_EQUIPMENT')}
            className={`${styles.gantryNavButton} ${activePanel === 'CONSTRUCT_EQUIPMENT' ? styles.gantryNavButtonActive : ''}`}
          >
            <h3 className={styles.gantryNavButtonTitle}>Construct Equipment</h3>
            <p className={styles.gantryNavButtonDescription}>
              Construct new equipment to give your ships an edge in battle!
            </p>
          </button>

          {/* Disassemble Equipment Button */}
          <button
            onClick={() => togglePanel('DISASSEMBLE_EQUIPMENT')}
            className={`${styles.gantryNavButton} ${activePanel === 'DISASSEMBLE_EQUIPMENT' ? styles.gantryNavButtonActive : ''}`}
          >
            <h3 className={styles.gantryNavButtonTitle}>Disassemble Equipment</h3>
            <p className={styles.gantryNavButtonDescription}>
              Disassemble equipment to regain some basic resources.
            </p>
          </button>
        </div>
      </aside>

      {/* Main Workspace Frame */}
      <main className={styles.gantryMainWorkspace}>
        {activePanel === 'NONE' && (
          <div className={styles.gantryWorkspacePlaceholder}>
            <p>Initialize an engineering operation from the control gantry sidebar.</p>
          </div>
        )}

        {/* --- Contextual Slider Panel Outlays --- */}
        <div className={styles.gantryContextualSliderPanel}
          style={{
            transform: activePanel !== 'NONE' ? 'translateX(0)' : 'translateX(100%)',
          }}
        >
          <div className={styles.gantryPanelScrollBody}>
            {error && (
              <div className={styles.AssemblyGantryErrorBanner}>
                <span>{error}</span>
                <button
                  onClick={() => setError(null)}
                  className={styles.AssemblyGantryErrorCloseBtn}
                >
                  ✕
                </button>
              </div>
            )}
            {activePanel === 'CONSTRUCT_SHIP' && (
              <ShipAssemblyPanel
                apiUrl={apiUrl}
                isLoading={isLoading}
                setIsLoading={setIsLoading}
                error={error}
                setError={setError}
                showRareEarths={isRareEarthsUnlocked}
              />
            )}
            {activePanel === 'DISASSEMBLE_SHIP' && <ShipDisassemblyPanel
              apiUrl={apiUrl}
              error={error}
              setError={setError}
              isLoading={isLoading}
              setIsLoading={setIsLoading}
            />}
            {activePanel === 'CONSTRUCT_EQUIPMENT' && <EquipmentAssemblyPanel
              apiUrl={apiUrl}
              isLoading={isLoading}
              setIsLoading={setIsLoading}
              error={error}
              setError={setError}
              showRareEarths={isRareEarthsUnlocked}
            />}
            {activePanel === 'DISASSEMBLE_EQUIPMENT' && <EquipmentDisassemblyPanel
              apiUrl={apiUrl}
              isLoading={isLoading}
              setIsLoading={setIsLoading}
              error={error}
              setError={setError}
            />}
          </div>
        </div>
      </main>
    </div>
  );
};