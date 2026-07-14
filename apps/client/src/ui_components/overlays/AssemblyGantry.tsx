import React, { useState, useEffect } from 'react';
import styles from './AssemblyGantry.module.css';
import {ShipAssemblyPanel} from "./AssemblyGantry/ShipAssemblyPanel"
//import {ShipDisassemblyPanel} from "./AssemblyGantry/ShipDisassemblyPanel"

// --- Types & Interfaces ---
type ActivePanel = 'NONE' | 'CONSTRUCT_SHIP' | 'DISASSEMBLE_SHIP' | 'CONSTRUCT_EQUIPMENT' | 'DISASSEMBLE_EQUIPMENT';

interface AssemblyGantryProps {
  apiUrl: string;
  onBack: () => void;
}

export interface ShipyardSlot {
  shipyardIndex: number;
  availability: 'available' | 'occupied';
  shipTemplateCode: string | null;
  startedAt: string | number | null; // Adjust type (string, number, Date) based on your API
  endsAt: string | number | null;     // Adjust type based on your API
  displayDurationSeconds: number;
  isComplete: boolean;
}

export const AssemblyGantry: React.FC<AssemblyGantryProps> = ({ apiUrl }) => {
  const [activePanel, setActivePanel] = useState<ActivePanel>('NONE');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const togglePanel = (panel: ActivePanel) => {
    setActivePanel((prev) => (prev === panel ? 'NONE' : panel));
  };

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
        <div
          className={styles.gantryContextualSliderPanel}
          style={{
            transform: activePanel !== 'NONE' ? 'translateX(0)' : 'translateX(100%)',
          }}
        >
          <div className={styles.gantryPanelHeader}>
            <h2 className={styles.gantryPanelTitle}>
              {activePanel === 'CONSTRUCT_SHIP' && 'Shipyard Bay'}
              {activePanel === 'DISASSEMBLE_SHIP' && 'Deconstruction Matrix'}
              {activePanel === 'CONSTRUCT_EQUIPMENT' && 'Hardware Foundry'}
              {activePanel === 'DISASSEMBLE_EQUIPMENT' && 'Salvage Converter'}
              <button onClick={() => setActivePanel('NONE')} className={styles.gantryDismissButton}>
              Dismiss
            </button>
            </h2>
          </div>

          <div className={styles.gantryPanelScrollBody}>
            {activePanel === 'CONSTRUCT_SHIP' && (
              <ShipAssemblyPanel
                apiUrl={apiUrl}
                isLoading={isLoading}
                setIsLoading={setIsLoading}
                error={error}
                setError={setError}
                showRareEarths={true}
              />
            )}
            {activePanel === 'DISASSEMBLE_SHIP' && <ShipDisassembly />}
            {activePanel === 'CONSTRUCT_EQUIPMENT' && <EquipmentAssembly />}
            {activePanel === 'DISASSEMBLE_EQUIPMENT' && <EquipmentDisassembly />}
          </div>
        </div>
      </main>
    </div>
  );
};


const ShipDisassembly: React.FC = () => (
  <div className={styles.interfaceStubBox}>
    <p className={styles.interfaceStubTitle}>Hull Scrap Interface</p>
    <p className={styles.interfaceStubDetails}>Stub: Select anchored vessels to safely strip for components.</p>
  </div>
);

const EquipmentAssembly: React.FC = () => (
  <div className={styles.interfaceStubBox}>
    <p className={styles.interfaceStubTitle}>Module Assembler</p>
    <p className={styles.interfaceStubDetails}>Stub: Select blueprints for weapons, shields, and warp drives.</p>
  </div>
);

const EquipmentDisassembly: React.FC = () => (
  <div className={styles.interfaceStubBox}>
    <p className={styles.interfaceStubTitle}>Hardware Salvager</p>
    <p className={styles.interfaceStubDetails}>Stub: Select excess modules to extract internal circuitry components.</p>
  </div>
);