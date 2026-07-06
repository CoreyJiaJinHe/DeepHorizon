import React, { useState, useEffect } from 'react';
import styles from './AssemblyGantry.module.css';

// --- Types & Interfaces ---
type ActivePanel = 'NONE' | 'CONSTRUCT_SHIP' | 'DISASSEMBLE_SHIP' | 'CONSTRUCT_EQUIPMENT' | 'DISASSEMBLE_EQUIPMENT';

interface ShipyardSlotsResponse {
  unlockedSlots: number;
}
interface AssemblyGantryProps {
  apiUrl: string;
  onBack: () => void;
}

export const AssemblyGantry: React.FC<AssemblyGantryProps> = ({ apiUrl }) => {
  const [activePanel, setActivePanel] = useState<ActivePanel>('NONE');
  const [unlockedSlotsCount, setUnlockedSlotsCount] = useState<number>(0);
  const [shipyardSlots, setShipyardSlots] = useState<any[]>([]);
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
    <div
      style={{
        display: 'flex',
        minHeight: '100vh',
        background: 'var(--bg-ambient, var(--bg-main, #0f141d))',
        color: 'var(--color-text, #ffffff)',
        fontFamily: 'sans-serif',
        boxSizing: 'border-box',
        overflow: 'hidden',
      }}
    >
      {/* Left Sidebar Layout Grid */}
      <aside
        style={{
          width: '20rem',
          background: 'var(--bg-sidebar, #161d2a)',
          borderRight: '1px solid var(--border-color, #243146)',
          padding: '1.5rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '1.5rem',
          zIndex: 10,
          boxSizing: 'border-box',
          flexShrink: 0,
        }}
      >
        <header style={{ borderBottom: '1px solid var(--border-color, #243146)', paddingBottom: '1rem' }}>
          <h1
            style={{
              fontSize: '1.5rem',
              fontWeight: 700,
              letterSpacing: '0.02em',
              color: 'var(--color-username, var(--accent-color, #00d2ff))',
              margin: 0,
            }}
          >
            The Assembly Gantry
          </h1>
          <p
            style={{
              color: 'var(--color-text-muted, #8a9fc2)',
              fontSize: '0.8rem',
              marginTop: '0.5rem',
              lineHeight: 1.3,
            }}
          >
            Hull Construction & Systems Hardware Management
          </p>
        </header>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {/* Construct Ship Button */}
          <button
            onClick={() => togglePanel('CONSTRUCT_SHIP')}
            style={{
              padding: '1.25rem 1rem',
              borderRadius: '0.375rem',
              border: '1px solid var(--border-color, #243146)',
              background: activePanel === 'CONSTRUCT_SHIP' ? 'var(--bg-home-hub, var(--accent-color, #00d2ff))' : 'var(--bg-sidebar-btn, var(--bg-nav-btn, #1b2435))',
              textAlign: 'left',
              cursor: 'pointer',
              color: activePanel === 'CONSTRUCT_SHIP' ? '#ffffff' : 'var(--color-text, #ffffff)',
              boxShadow: activePanel === 'CONSTRUCT_SHIP' ? '0 4px 12px var(--shadow-home-hub, rgba(0,0,0,0.15))' : 'none',
              transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
            }}
          >
            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 600 }}>Construct Ship</h3>
            <p
              style={{
                margin: '0.35rem 0 0 0',
                fontSize: '0.75rem',
                color: activePanel === 'CONSTRUCT_SHIP' ? 'rgba(255, 255, 255, 0.8)' : 'var(--color-text-muted, #8a9fc2)',
                lineHeight: 1.3,
              }}
            >
              Deploy localized drydock berths to assemble vessel hulls.
            </p>
          </button>

          {/* Disassemble Ship Button */}
          <button
            onClick={() => togglePanel('DISASSEMBLE_SHIP')}
            style={{
              padding: '1.25rem 1rem',
              borderRadius: '0.375rem',
              border: '1px solid var(--border-color, #243146)',
              background: activePanel === 'DISASSEMBLE_SHIP' ? 'var(--bg-home-hub, var(--accent-color, #00d2ff))' : 'var(--bg-sidebar-btn, var(--bg-nav-btn, #1b2435))',
              textAlign: 'left',
              cursor: 'pointer',
              color: activePanel === 'DISASSEMBLE_SHIP' ? '#ffffff' : 'var(--color-text, #ffffff)',
              boxShadow: activePanel === 'DISASSEMBLE_SHIP' ? '0 4px 12px var(--shadow-home-hub, rgba(0,0,0,0.15))' : 'none',
              transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
            }}
          >
            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 600 }}>Disassemble Ship</h3>
            <p
              style={{
                margin: '0.35rem 0 0 0',
                fontSize: '0.75rem',
                color: activePanel === 'DISASSEMBLE_SHIP' ? 'rgba(255, 255, 255, 0.8)' : 'var(--color-text-muted, #8a9fc2)',
                lineHeight: 1.3,
              }}
            >
              Scrap hulls to reclaim basic resources.
            </p>
          </button>

          {/* Construct Equipment Button */}
          <button
            onClick={() => togglePanel('CONSTRUCT_EQUIPMENT')}
            style={{
              padding: '1.25rem 1rem',
              borderRadius: '0.375rem',
              border: '1px solid var(--border-color, #243146)',
              background: activePanel === 'CONSTRUCT_EQUIPMENT' ? 'var(--bg-home-hub, var(--accent-color, #00d2ff))' : 'var(--bg-sidebar-btn, var(--bg-nav-btn, #1b2435))',
              textAlign: 'left',
              cursor: 'pointer',
              color: activePanel === 'CONSTRUCT_EQUIPMENT' ? '#ffffff' : 'var(--color-text, #ffffff)',
              boxShadow: activePanel === 'CONSTRUCT_EQUIPMENT' ? '0 4px 12px var(--shadow-home-hub, rgba(0,0,0,0.15))' : 'none',
              transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
            }}
          >
            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 600 }}>Construct Equipment</h3>
            <p
              style={{
                margin: '0.35rem 0 0 0',
                fontSize: '0.75rem',
                color: activePanel === 'CONSTRUCT_EQUIPMENT' ? 'rgba(255, 255, 255, 0.8)' : 'var(--color-text-muted, #8a9fc2)',
                lineHeight: 1.3,
              }}
            >
              Construct new equipment to give your ships an edge in battle!
            </p>
          </button>

          {/* Disassemble Equipment Button */}
          <button
            onClick={() => togglePanel('DISASSEMBLE_EQUIPMENT')}
            style={{
              padding: '1.25rem 1rem',
              borderRadius: '0.375rem',
              border: '1px solid var(--border-color, #243146)',
              background: activePanel === 'DISASSEMBLE_EQUIPMENT' ? 'var(--bg-home-hub, var(--accent-color, #00d2ff))' : 'var(--bg-sidebar-btn, var(--bg-nav-btn, #1b2435))',
              textAlign: 'left',
              cursor: 'pointer',
              color: activePanel === 'DISASSEMBLE_EQUIPMENT' ? '#ffffff' : 'var(--color-text, #ffffff)',
              boxShadow: activePanel === 'DISASSEMBLE_EQUIPMENT' ? '0 4px 12px var(--shadow-home-hub, rgba(0,0,0,0.15))' : 'none',
              transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
            }}
          >
            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 600 }}>Disassemble Equipment</h3>
            <p
              style={{
                margin: '0.35rem 0 0 0',
                fontSize: '0.75rem',
                color: activePanel === 'DISASSEMBLE_EQUIPMENT' ? 'rgba(255, 255, 255, 0.8)' : 'var(--color-text-muted, #8a9fc2)',
                lineHeight: 1.3,
              }}
            >
              Disassemble equipment to regain some basic resources.
            </p>
          </button>
        </div>
      </aside>

      {/* Main Workspace Frame */}
      <main style={{ flexGrow: 1, position: 'relative', background: 'transparent', overflow: 'hidden' }}>
        {activePanel === 'NONE' && (
          <div
            style={{
              display: 'flex',
              width: '100%',
              height: '100%',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--color-text-muted, #8a9fc2)',
              fontSize: '0.9rem',
              fontStyle: 'italic',
            }}
          >
            <p>Initialize an engineering operation from the control gantry sidebar.</p>
          </div>
        )}

        {/* --- Contextual Slider Panel Outlays --- */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            height: '100%',
            width: '60rem',
            maxWidth: '100%',
            background: 'var(--bg-overlay, var(--bg-surface, #121824))',
            borderLeft: '1px solid var(--border-color, #243146)',
            transform: activePanel !== 'NONE' ? 'translateX(0)' : 'translateX(100%)',
            transition: 'transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
            boxShadow: '-8px 0 24px rgba(0, 0, 0, 0.2)',
            padding: '2rem',
            display: 'flex',
            flexDirection: 'column',
            boxSizing: 'border-box',
            zIndex: 20,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderBottom: '1px solid var(--border-color, #243146)',
              paddingBottom: '1rem',
              marginBottom: '1.5rem',
            }}
          >
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--color-text, #ffffff)', margin: 0 }}>
              {activePanel === 'CONSTRUCT_SHIP' && 'Shipyard Bay'}
              {activePanel === 'DISASSEMBLE_SHIP' && 'Deconstruction Matrix'}
              {activePanel === 'CONSTRUCT_EQUIPMENT' && 'Hardware Foundry'}
              {activePanel === 'DISASSEMBLE_EQUIPMENT' && 'Salvage Converter'}
            </h2>
            <button
              onClick={() => setActivePanel('NONE')}
              style={{
                background: 'var(--bg-sub-bar, #1c2638)',
                color: 'var(--color-text, #ffffff)',
                border: '1px solid var(--border-color, #243146)',
                padding: '0.35rem 0.85rem',
                borderRadius: '0.25rem',
                cursor: 'pointer',
                fontSize: '0.8rem',
                fontWeight: 500,
              }}
            >
              Dismiss
            </button>
          </div>

          <div style={{ flex: 1, overflowY: 'auto' }}>
            {/* 1. CONSTRUCT SHIP PANEL */}
            {activePanel === 'CONSTRUCT_SHIP' && (
              <div style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
  <div style={{ fontSize: '0.85rem', color: 'var(--color-text-muted, #8a9fc2)', margin: '0 0 1.5rem 0', flexShrink: 0 }}>
    <p style={{ margin: 0 }}>Select an available drydock slot to initiate active hull laying sequence.</p>
    <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--accent-color, #00d2ff)', marginTop: '0.5rem' }}>
      Status Matrix: {unlockedSlotsCount} / {TOTAL_SLOTS} Active Bays
    </div>
  </div>

  {isLoadingSlots ? (
    <div style={{ textAlign: 'center', padding: '3rem 0', color: 'var(--color-text-muted, #8a9fc2)', fontSize: '0.85rem' }}>
      Querying structural manifest registers...
    </div>
  ) : error && shipyardSlots.length === 0 ? (
    <div style={{ background: 'var(--bg-resource, #2c1a1a)', border: '1px solid var(--border-color, #243146)', color: 'var(--text-color, #ffffff)', fontSize: '0.8rem', padding: '0.75rem', borderRadius: '0.25rem' }}>
      {error}
    </div>
  ) : (
    /* 
      2. Scroll Frame
      Captures horizontal overflow if window is narrow, safely scrolls vertically if the user has a tiny laptop screen.
    */
    <div style={{ width: '100%', flex: 1, overflowX: 'auto', overflowY: 'auto', paddingBottom: '1rem' }}>
      <div 
        style={{
          display: 'grid',
          // Explicitly 5 columns. They expand evenly (1fr) but floor at 12rem to trigger horizontal scroll.
          gridTemplateColumns: 'repeat(5, minmax(16rem, 2fr))', 
          gap: '1.25rem',
          width: '100%',
        }}
      >
        {shipyardSlots.map((slot, index) => {
          const isLocked = slot?.availability === 'locked';
          return (
            <div
              key={index}
              style={{
                width: '16rem',
                height: '12rem',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: '0.375rem',
                border: '1px solid var(--border-color, #243146)',
                userSelect: 'none',
                background: isLocked ? 'var(--bg-sub-bar, #1c2638)' : 'var(--bg-main, #0f141d)',
                opacity: isLocked ? 0.6 : 1,
                cursor: isLocked ? 'default' : 'pointer',
                boxSizing: 'border-box',
              }}
            >
              <span style={{ fontSize: '0.7rem', color: 'var(--color-text-muted, #8a9fc2)', opacity: 0.7, marginBottom: '0.25rem' }}>
                Bay {String(index + 1).padStart(2, '0')}
              </span>
              {isLocked ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.35rem', fontSize: '0.65rem', fontWeight: 600, textTransform: 'uppercase', color: 'var(--color-text-muted, #8a9fc2)' }}>
                  <svg xmlns="http://www.w3.org/2000/svg" style={{ width: '1.1rem', height: '1.1rem', stroke: 'currentColor' }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                  <span>Locked</span>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.35rem', fontSize: '0.65rem', fontWeight: 600, textTransform: 'uppercase', color: 'var(--color-text-muted, #8a9fc2)' }}>
                  <svg xmlns="http://www.w3.org/2000/svg" style={{ width: '1.1rem', height: '1.1rem', stroke: 'currentColor' }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  <span style={{ color: 'var(--accent-color, #00d2ff)' }}>Ready</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  )}
</div>
            )}
            {/* 2. DISASSEMBLE SHIP PANEL (Stub) */}
            {activePanel === 'DISASSEMBLE_SHIP' && (
              <div style={{ textAlign: 'center', padding: '4rem 1rem', border: '1px dashed var(--border-color, #243146)', background: 'var(--bg-sub-bar, #1c2638)', borderRadius: '0.375rem' }}>
                <p style={{ fontWeight: 600, color: 'var(--color-text, #ffffff)', margin: 0 }}>Hull Scrap Interface</p>
                <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted, #8a9fc2)', margin: '0.5rem 0 0 0' }}>Stub: Select anchored vessels to safely strip for components.</p>
              </div>
            )}

            {/* 3. CONSTRUCT EQUIPMENT PANEL (Stub) */}
            {activePanel === 'CONSTRUCT_EQUIPMENT' && (
              <div style={{ textAlign: 'center', padding: '4rem 1rem', border: '1px dashed var(--border-color, #243146)', background: 'var(--bg-sub-bar, #1c2638)', borderRadius: '0.375rem' }}>
                <p style={{ fontWeight: 600, color: 'var(--color-text, #ffffff)', margin: 0 }}>Module Assembler</p>
                <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted, #8a9fc2)', margin: '0.5rem 0 0 0' }}>Stub: Select blueprints for weapons, shields, and warp drives.</p>
              </div>
            )}

            {/* 4. DISASSEMBLE EQUIPMENT PANEL (Stub) */}
            {activePanel === 'DISASSEMBLE_EQUIPMENT' && (
              <div style={{ textAlign: 'center', padding: '4rem 1rem', border: '1px dashed var(--border-color, #243146)', background: 'var(--bg-sub-bar, #1c2638)', borderRadius: '0.375rem' }}>
                <p style={{ fontWeight: 600, color: 'var(--color-text, #ffffff)', margin: 0 }}>Hardware Salvager</p>
                <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted, #8a9fc2)', margin: '0.5rem 0 0 0' }}>Stub: Select excess modules to extract internal circuitry components.</p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};