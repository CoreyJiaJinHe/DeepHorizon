import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

type ActiveSubOverlay = 'stage-preview' | 'fleet-selector' | null;

interface SubOverlayContextValue {
    activeSubOverlay: ActiveSubOverlay;
    isSubOverlayOpen: boolean;
    setActiveSubOverlay: (overlay: ActiveSubOverlay) => void;
}

const SubOverlayContext = createContext<SubOverlayContextValue | null>(null);

export const SubOverlayProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [activeSubOverlay, setActiveSubOverlay] = useState<ActiveSubOverlay>(null);

    return (
        <SubOverlayContext.Provider
            value={{
                activeSubOverlay,
                isSubOverlayOpen: activeSubOverlay !== null,
                setActiveSubOverlay,
            }}
        >
            {children}
        </SubOverlayContext.Provider>
    );
};

export const useSubOverlay = (): SubOverlayContextValue => {
    const ctx = useContext(SubOverlayContext);
    if (!ctx) {
        throw new Error('useSubOverlay must be used within a SubOverlayProvider');
    }
    return ctx;
};