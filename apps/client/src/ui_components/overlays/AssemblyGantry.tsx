import React, { useState, useEffect } from 'react';
import styles from './AssemblyGantry.module.css';
import { type CoreResources } from "@deephorizon/shared"

// --- Types & Interfaces ---
type ActivePanel = 'NONE' | 'CONSTRUCT_SHIP' | 'DISASSEMBLE_SHIP' | 'CONSTRUCT_EQUIPMENT' | 'DISASSEMBLE_EQUIPMENT';

interface ShipyardSlotsResponse {
  unlockedSlots: number;
}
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
  const [unlockedSlotsCount, setUnlockedSlotsCount] = useState<number>(0);
  const [shipyardSlots, setShipyardSlots] = useState<ShipyardSlot[]>([]);
  const [isLoadingSlots, setIsLoadingSlots] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const TOTAL_SLOTS = 10;

  useEffect(() => {
    if (activePanel === 'CONSTRUCT_SHIP') {
      const fetchSlots = async () => {
        setIsLoadingSlots(true);
        setError(null);
        try {
          const response = await fetch(`${apiUrl}/api/player/shipyard-slots`,
            {
              method: 'GET',
              credentials: 'include',
            });
          if (!response.ok) {
            throw new Error(`Failed to fetch slots: ${response.statusText}`);
          }

          const data = await response.json();

          if (data.success && Array.isArray(data.slots)) {
            // Store the full array of 10 slots
            setShipyardSlots(data.slots);

            // Count how many slots do NOT have a 'locked' status
            const unlockedCount = data.slots.filter(
              (slot: any) => slot.availability !== 'locked'
            ).length;
            console.log(shipyardSlots)
            setUnlockedSlotsCount(unlockedCount);
          } else {
            throw new Error("Invalid API response format");
          }
        } catch (err) {
          console.error("Error fetching shipyard slots:", err);
          setError("Failed to load shipyard data.");
          setUnlockedSlotsCount(2); // Balanced visual fallback
        } finally {
          setIsLoadingSlots(false);
        }
      };

      fetchSlots();
    }
  }, [activePanel]);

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
              <ShipAssembly
                apiUrl={apiUrl}
                isLoadingSlots={isLoadingSlots}
                error={error}
                shipyardSlots={shipyardSlots}
                setShipyardSlots={setShipyardSlots}
                unlockedSlotsCount={unlockedSlotsCount}
                TOTAL_SLOTS={TOTAL_SLOTS}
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

const RESOURCE_LABELS: Record<CoreResources, string> = {
  fuel: 'Fuel',
  ammo: 'Ammo',
  steel: 'Steel',
  bauxite: 'Bauxite',
  rare_earths: 'Rare Earths'
};

// --- Sub-components (Sub-modules/Panels) ---
export interface ResourceInputState {
  fuel: number;
  ammo: number;
  steel: number;
  bauxite: number;
  rare_earths: number;
}

interface ResourceInputPanelProps {
  isOpen: boolean;
  onClose: () => void;
  showRareEarths: boolean;
  allowFastBuild?: boolean; // New prop to control toggle visibility contextually
  onSubmit: (resources: ResourceInputState, fastBuild: boolean) => Promise<void>;
}

const ResourceInputPanel: React.FC<ResourceInputPanelProps> = ({
  isOpen,
  onClose,
  showRareEarths,
  allowFastBuild = false,
  onSubmit,
}) => {
  const [resources, setResources] = useState<ResourceInputState>({
    fuel: 10,
    ammo: 10,
    steel: 10,
    bauxite: 10,
    rare_earths: 0,
  });
  const [fastBuild, setFastBuild] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);

  const getMinLimit = (key: CoreResources) => (key === 'rare_earths' ? 0 : 10);
  
  const handleAdjust = (key: CoreResources, amount: number) => {
    const minLimit = getMinLimit(key);
    setResources((prev) => ({
      ...prev,
      [key]: Math.min(1000, Math.max(minLimit, prev[key] + amount)),
    }));
  };

  const handleDirectChange = (key: CoreResources, val: string) => {
    const minLimit = getMinLimit(key);
    const parsed = parseInt(val, 10);
    setResources((prev) => ({
      ...prev,
      [key]: isNaN(parsed) ? minLimit : Math.min(1000, Math.max(minLimit, parsed)),
    }));
  };

  const handleSetMax = (key: CoreResources) => {
    setResources((prev) => ({ ...prev, [key]: 1000 }));
  };

  const handleReset = (key: CoreResources) => {
    setResources((prev) => ({ ...prev, [key]: getMinLimit(key) }));
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      await onSubmit(resources, fastBuild);
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };
  // Helper macro to maintain fully uniform control layouts across items
  const renderInputBox = (key: CoreResources, isFullWidth = false) => (
    <div key={key} className={isFullWidth ? styles.resourceInputPanelBoxFullWidth : styles.resourceInputPanelBox}>
      <label className={styles.resourceInputPanelLabel}>{RESOURCE_LABELS[key]}</label>
      
      <div className={styles.resourceInputPanelControls}>
        <div className={styles.resourceInputPanelControlGroupLeft}>
          <button type="button" onClick={() => handleReset(key)}>Reset</button>
          <button type="button" onClick={() => handleAdjust(key, -10)}>-10</button>
          <button type="button" onClick={() => handleAdjust(key, -1)}>-1</button>
        </div>

        <input
          type="number"
          value={resources[key]}
          onChange={(e) => handleDirectChange(key, e.target.value)}
          className={styles.resourceInputPanelDirectInput}
          min={getMinLimit(key)}
          max="1000"
        />

        <div className={styles.resourceInputPanelControlGroupRight}>
          <button type="button" onClick={() => handleAdjust(key, 1)}>+1</button>
          <button type="button" onClick={() => handleAdjust(key, 10)}>+10</button>
          <button type="button" onClick={() => handleSetMax(key)}>Max</button>
        </div>
      </div>
    </div>
  );

  return (
    <div className={`${styles.resourceInputPanelOverlay} ${isOpen ? styles.active : ''}`}>
      <div className={styles.panelHeader}>
        <h3>Initiate Construction Matrix</h3>
        <button className={styles.closeBtn} onClick={onClose}>&times;</button>
      </div>

      {/* Symmetrical 2x2 Core Sub-grid block */}
      <div className={styles.panelBodyScrollFrame}>
        {/* 1. Symmetrical 2x2 Core Sub-grid */}
        <div className={styles.resourceInputPanelGrid}>
          {renderInputBox('fuel')}
          {renderInputBox('ammo')}
          {renderInputBox('steel')}
          {renderInputBox('bauxite')}
          <div style={{ gridColumn: 'span 2', display: 'flex', justifyContent: 'center' }}>
          {showRareEarths && renderInputBox('rare_earths')}
          </div>
        </div>

        {/* 2. Rare Earths positioned explicitly between the grid and the button */}
      </div>

      <div className={styles.resourceInputPanelFooterActions}>
          {allowFastBuild && (
            <label className={styles.fastBuildToggleWrapper}>
              <input 
                type="checkbox" 
                checked={fastBuild} 
                onChange={(e) => setFastBuild(e.target.checked)} 
              />
              <span className={styles.fastBuildToggleLabel}>Fast Build</span>
            </label>
          )}
          {/* 3. Action Trigger button remains locked right at the bottom edge */}
          <button
            type="button"
            className={styles.constructSubmitBtn}
            onClick={handleSubmit}
            disabled={isSubmitting}
          >
            {isSubmitting ? "Laying Down Hull..." : "Begin Construction"}
          </button>
        </div>
      
    </div>
  );
};

interface ShipAssemblyProps {
  apiUrl: string;
  isLoadingSlots: boolean;
  error: string | null;
  shipyardSlots: any[];
  setShipyardSlots: React.Dispatch<React.SetStateAction<any[]>>; // Needs control to update real-time states
  unlockedSlotsCount: number;
  TOTAL_SLOTS: number;
  showRareEarths: boolean; // Control flag for rare earths visibility
}
const SlotTimer: React.FC<{ endsAt: string }> = ({ endsAt }) => {
  const [timeLeft, setTimeLeft] = useState('');
  const localEndTimeString = new Date(endsAt).toLocaleString();

  useEffect(() => {
    const updateTimer = () => {
      const difference = +new Date(endsAt) - +new Date();
      if (difference <= 0) {
        setTimeLeft('Complete');
        return;
      }
      const hrs = Math.floor(difference / (1000 * 60 * 60));
      const mins = Math.floor((difference / 1000 / 60) % 60);
      const secs = Math.floor((difference / 1000) % 60);

      setTimeLeft(`${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [endsAt]);

  return (
    <div className={styles.slotTimerDisplay} title={`Est. Completion Time: ${localEndTimeString}`}>
      <span className={styles.slotTimerCountdown}>{timeLeft}</span>
    </div>
  );
};
const ShipAssembly: React.FC<ShipAssemblyProps> = ({
  apiUrl,
  isLoadingSlots,
  error,
  shipyardSlots,
  setShipyardSlots,
  unlockedSlotsCount,
  TOTAL_SLOTS,
  showRareEarths,
}) => {
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [selectedSlotIndex, setSelectedSlotIndex] = useState<number | null>(null);
  const handleSlotClick = (index: number, slot: any) => {
    if (slot?.availability === 'locked') return;

    // Handle Occupied slot interactions
    if (slot?.availability === 'occupied' || slot?.endsAt) {
      handleOccupiedSlotClick(index, slot);
      return
    }

    // Ready Slot: Launch overlay setup
    setSelectedSlotIndex(index);
    setIsPanelOpen(true);
  };
  const handleOccupiedSlotClick = (index: number, slot: any) => {
    console.log(`Occupied Bay Clicked (Index: ${index}). Hook endpoint for cancellation/acceleration next here.`, slot);
    // This is prepared for your next route requirement.
      claimConstruct(index)
      console.log("A ship has been constructed.")
  };


  const beginConstruct = async (resources: ResourceInputState, fastBuild: boolean) => {
    if (selectedSlotIndex === null) return;

    try {
      const response = await fetch(`${apiUrl}/api/player/craft-ship`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          shipyardIndex: selectedSlotIndex,
          fastBuild,
          ...resources
        }),
      });

      if (!response.ok) {
        throw new Error(`Failed to initialize construction: ${response.statusText}`);
      }

      const data = await response.json();

      // Expected Data return format structure:
      // { shipyardIndex: X, startedAt: ISO, endsAt: ISO, displayDurationSeconds: Y }
      setShipyardSlots((prevSlots) => {
        const copy = [...prevSlots];
        copy[data.shipyardIndex] = {
          ...copy[data.shipyardIndex],
          availability: 'occupied',
          startedAt: data.startedAt,
          endsAt: data.endsAt,
          displayDurationSeconds: data.displayDurationSeconds
        };
        return copy;
      });

    } catch (err) {
      console.error("Error creating hull sequence:", err);
      throw err;
    }
  };

  const instantConstruct = async ()=>{

  }

  const claimConstruct = async (index: number)=>{
    console.log(index)
  if (index === null) return;

    try {
      const response = await fetch(`${apiUrl}/api/player/claim-ship`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          shipyardIndex: index
        }),
      });

      if (!response.ok) {
        throw new Error(`Failed to claim construction: ${response.statusText}`);
      }

      const data = await response.json();
      console.log(data)
      setShipyardSlots((prevSlots) => {
        const copy = [...prevSlots];
  
        // Reset the target slot to its default empty state
        copy[data.shipyardIndex] = {
          shipyardIndex: data.shipyardIndex,
          availability: 'available',
          shipTemplateCode: null,
          startedAt: null,
          endsAt: null,
          displayDurationSeconds: 0,
          isComplete: false,
        };
        return copy;
      });

    } catch (err) {
      console.error("Error creating hull sequence:", err);
      throw err;
    }
  };

  return (
    <div className={styles.shipAssemblyWrapper}>
      {/* Slide-out input panel element container overlay */}
      {isPanelOpen && (
        <ResourceInputPanel
          isOpen={isPanelOpen}
          onClose={() => setIsPanelOpen(false)}
          showRareEarths={showRareEarths}
          allowFastBuild={true}
          onSubmit={beginConstruct}
        />
      )}
      <div className={styles.assemblyMetaHeader}>
        <p style={{ margin: 0 }}>Select an available drydock slot to initiate active hull laying sequence.</p>
        <div className={styles.assemblyMetaStatus}>
          Status Matrix: {unlockedSlotsCount} / {TOTAL_SLOTS} Active Bays
        </div>
      </div>

      {isLoadingSlots ? (
        <div className={styles.assemblyQueryLoading}>
          Querying structural manifest registers...
        </div>
      ) : error && shipyardSlots.length === 0 ? (
        <div className={styles.assemblyErrorBanner}>{error}</div>
      ) : (
        <div className={styles.assemblyScrollFrame}>
          <div className={styles.assemblyGrid}>
            {shipyardSlots.map((slot, index) => {
              const isLocked = slot?.availability === 'locked';
              const isOccupied = slot?.availability === 'occupied' || !!slot?.endsAt;
              return (
                <div
                  key={index}
                  onClick={() => handleSlotClick(index, slot)}
                  className={`${styles.drydockSlotBay} ${isLocked ? styles.drydockSlotLocked : ''} ${isOccupied ? styles.drydockSlotOccupied : styles.drydockSlotReady}`}
                >
                  <span className={styles.bayLabel}>
                    Bay {String(index + 1).padStart(2, '0')}
                  </span>

                  {isLocked ? (
                    <div className={styles.bayStatusIndicator}>
                      <svg xmlns="http://www.w3.org/2000/svg" className={styles.bayIcon} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                      </svg>
                      <span>Locked</span>
                    </div>
                  ) : isOccupied ? (
                    <div className={styles.bayStatusIndicator}>
                      <SlotTimer endsAt={slot.endsAt} />
                      <span className={styles.statusTextOccupied}>Constructing...</span>
                    </div>
                  ) : (
                    <div className={styles.bayStatusIndicator}>
                      <svg xmlns="http://www.w3.org/2000/svg" className={styles.bayIcon} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                      </svg>
                      <span className={styles.statusTextReady}>Ready</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
      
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