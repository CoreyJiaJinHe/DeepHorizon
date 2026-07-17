import React, { useState, useEffect, useRef, useMemo } from 'react';
import {STAT_ABBREVIATIONS, type EquipmentTag, type StatKey} from '@deephorizon/shared'

interface EquipmentDisassemblyProps{
    apiUrl: string;
    isLoading: boolean;
    setIsLoading: React.Dispatch<React.SetStateAction<boolean>>;
    error: string | null;
    setError: React.Dispatch<React.SetStateAction<string | null>>;
}
interface EquipmentStats {
    [key: string]: number | undefined; // Flexible for future stats
}

interface RosterEquipment {
    id: number;
    userId: number;
    equipmentTemplateCode: string;
    upgradeLevel: number;
    isLocked: boolean;
    name: string;
    description: string;
    type: EquipmentTag;
    rarity: number;
    speed: number | null;
    range: string | null;
    nationality: string;
    isEquipped: boolean;
    baseStats: EquipmentStats;
    upgradeStatsDelta: EquipmentStats;
}


type FilterTag = EquipmentTag | 'all';

export const EquipmentDisassemblyPanel= ({
    apiUrl,
    isLoading,
    setIsLoading,
    error,
    setError,
}: EquipmentDisassemblyProps) =>{
    const [playerEquipmentRoster,setPlayerEquipmentRoster] = useState<RosterEquipment[]>([]);
    const [selectedEquipmentIds, setSelectedEquipmentIds] = useState<number[]>([]);

    const [activeFilter, setActiveFilter] = useState<FilterTag>('all');
    const [currentPage, setCurrentPage] = useState<number>(0);
    
    const ITEMS_PER_PAGE = 10;

    useEffect(()=>{
        const fetchPlayerEquipmentRoster = async () => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await fetch(`${apiUrl}/api/player/get-equipment-roster`, {
                    method: 'GET',
                    credentials: 'include',
                });
                if (!response.ok) {
                    throw new Error(`Failed to fetch equipment: ${response.statusText}`);
                }

                
                const data = await response.json();
                console.log(data)
                if (data.success && data.data) {
                    setPlayerEquipmentRoster(data.data);
                } else if (data.success && Array.isArray(data.roster)) {
                    setPlayerEquipmentRoster(data.roster);
                } else {
                    throw new Error("Invalid API response format");
                }
            }
            catch (err){
                console.error("Error fetching equipment roster data:", err)
                setError("Failed to load equipment roster data.")
            }
            finally{
                setIsLoading(false);
            }
        };
        fetchPlayerEquipmentRoster();
    }, [apiUrl, setError]);


    // STUB: Backend call to send selected IDs
    const handleDisassembleSelected = async () => {
        if (selectedEquipmentIds.length === 0) {
            alert("No items selected for disassembly.");
            return;
        }

        console.log("Sending IDs to backend for disassembly:", selectedEquipmentIds);
        
        try {
            setIsLoading(true);
            const response = await fetch(`${apiUrl}/api/player/disassemble-equipment`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ equipmentIds: selectedEquipmentIds }),
            });

            if (!response.ok) throw new Error("Failed to process disassembly.");

            // Optimistic UI updates / State refresh can go here...
            alert(`Successfully requested disassembly for ${selectedEquipmentIds.length} items!`);
            setPlayerEquipmentRoster(prev => prev.filter(item => !selectedEquipmentIds.includes(item.id)));
            setSelectedEquipmentIds([]);
        } catch (err) {
            console.error(err);
            setError("Disassembly process encountered an error.");
        } finally {
            setIsLoading(false);
        }
    };



    // 2. Strict Type-Safe Mapping Object to catch schema changes at compile time
    const availableFilters = useMemo<FilterTag[]>(() => {
        const tagValidator: Record<EquipmentTag, string> = {
            airborne: "Airborne",
            anti_sub: "Anti-Sub",
            radar: "Radar",
            recon: "Recon",
            fighter: "Fighter",
            dive_bomber: "Dive Bomber",
            bomber: "Bomber",
            torpedo_bomber: "Torpedo Bomber",
            main_gun_small: "Main Gun (S)",
            main_gun_medium: "Main Gun (M)",
            main_gun_large: "Main Gun (L)",
            torpedo: "Torpedo",
            secondary_gun_small: "Secondary Gun (S)",
            secondary_gun_medium: "Secondary Gun (M)",
            highangle_gun: "High-Angle Gun",
            aa_gun: "AA Gun",
            landing_craft: "Landing Craft",
            auxiliary: "Auxiliary",
            auxiliary_resource: "Auxiliary Resource",
            drum: "Drum",
            special_ammo: "Special Ammo",
            armor: "Armor",
            crew: "Crew",
            shell: "Shell",
            other: "Other",
            special: "Special"
        };
        
        // Extract the strict keys and append 'all' to the dead end of the array
        const allTags = Object.keys(tagValidator) as EquipmentTag[];
        return [...allTags, 'all'];
    }, []);

    // Filter Logic
    const filteredRoster = useMemo(() => {
        return playerEquipmentRoster.filter(item => 
            activeFilter === 'all' ? true : item.type === activeFilter
        );
    }, [playerEquipmentRoster, activeFilter]);

    // Pagination bounds
    const totalPages = Math.ceil(filteredRoster.length / ITEMS_PER_PAGE);
    const displayedRoster = filteredRoster.slice(
        currentPage * ITEMS_PER_PAGE,
        (currentPage + 1) * ITEMS_PER_PAGE
    );

    // Mouse Wheel Scroll Pagination Handler
    const handleWheelPagination = (e: React.WheelEvent) => {
        if (totalPages <= 1) return;

        // Prevent default window scrolling if navigating internal pages
        if ((e.deltaY > 0 && currentPage < totalPages - 1) || (e.deltaY < 0 && currentPage > 0)) {
            e.preventDefault();
        }

        if (e.deltaY > 0 && currentPage < totalPages - 1) {
            setCurrentPage(prev => prev + 1);
        } else if (e.deltaY < 0 && currentPage > 0) {
            setCurrentPage(prev => prev - 1);
        }
    };

    // Reset pagination index if filters change
    useEffect(() => {
        setCurrentPage(0);
    }, [activeFilter]);

    // Handle Selection Toggles
    const handleToggleSelect = (id: number) => {
        setSelectedEquipmentIds(prev =>
            prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
        );
    };

    
    /* 
      GRID LAYOUT SCHEMA BREAKDOWN:
      - 40px:  Fixed width for the Padlock status indicator column.
      - 2fr:   Takes 2 parts of remaining space; gives the item Name healthy breathing room.
      - 100px: Fixed width for the Rarity stars to keep them perfectly aligned without wrapping.
      - 3fr:   Takes 3 parts of remaining space; maximizes area for long Stat chains / Details strings.
      - 60px:  Fixed centered slot for the interactivity Checkbox.
    */
    const gridLayoutSchema = '40px 2fr 100px 3fr 1.5fr 60px';

    // const gridLayoutSchema = '40px 2.5fr 1fr 3fr 60px';
    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', width: '100%', maxWidth: '950px', margin: '0 auto', fontFamily: 'sans-serif' }}>
            {/* Headers */}
            <div style={{
                display: 'grid',
                gridTemplateColumns: gridLayoutSchema,
                gap: '1.5rem',
                padding: '0.5rem 1.25rem',
                color: '#94a3b8',
                fontSize: '0.75rem',
                textTransform: 'uppercase',
                fontWeight: 'bold',
                letterSpacing: '0.05em'
            }}>
                <div></div> {/* Status/Lock space */}
                <div>Name</div>
                <div>Rarity</div>
                <div>Item Details</div>
                {/* 3. Dropdown filter built directly into the Item Details column header */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span>Item Details</span>
                    <select
                        value={activeFilter}
                        onChange={(e) => setActiveFilter(e.target.value as FilterTag)}
                        style={{
                            background: '#1e293b',
                            color: '#f8fafc',
                            border: '1px solid #334155',
                            borderRadius: '4px',
                            padding: '0.15rem 0.4rem',
                            fontSize: '0.70rem',
                            cursor: 'pointer',
                            textTransform: 'uppercase',
                            fontWeight: 'bold'
                        }}
                    >
                        {availableFilters.map(tag => (
                            <option key={tag} value={tag}>
                                {tag === 'all' ? 'FILTER: ALL' : `FILTER: ${tag}`}
                            </option>
                        ))}
                    </select>
                </div>
                <div style={{ textAlign: 'center' }}>Select</div>
            </div>
            {/* List Layout with Scroll Listener */}
            <div 
                onWheel={handleWheelPagination}
                style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', overflowY: 'auto', maxHeight: '60vh', padding: '2px' }}
            >
                {isLoading && <p style={{ color: '#94a3b8' }}>Updating Data Elements...</p>}
                {error && <p style={{ color: '#ef4444' }}>{error}</p>}
                
                {!isLoading && displayedRoster.map((item, idx) => (
                    <EquipmentSlot
                        key={item.id}
                        equipment={item}
                        indexOnPage={idx}
                        isSelected={selectedEquipmentIds.includes(item.id)}
                        onToggleSelect={handleToggleSelect}
                        gridLayoutSchema={gridLayoutSchema}
                    />
                ))}
            </div>

            {/* Footer Pagination Status & Action Button */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '1rem', borderTop: '1px solid #334155' }}>
                <span style={{ color: '#94a3b8', fontSize: '0.875rem' }}>
                    Page {totalPages === 0 ? 0 : currentPage + 1} of {totalPages} (Scroll to page)
                </span>
                <button 
                    onClick={handleDisassembleSelected}
                    disabled={selectedEquipmentIds.length === 0 || isLoading}
                    style={{
                        background: selectedEquipmentIds.length === 0 ? '#475569' : '#ef4444',
                        color: '#fff',
                        padding: '0.6rem 1.2rem',
                        border: 'none',
                        borderRadius: '4px',
                        cursor: selectedEquipmentIds.length === 0 ? 'not-allowed' : 'pointer'
                    }}
                >
                    Disassemble Selected ({selectedEquipmentIds.length})
                </button>
            </div>
        </div>
    );
};

export function PadlockIcon({ style }: { style?: React.CSSProperties }) {
    return (
        <svg 
            xmlns="http://www.w3.org/2000/svg" 
            style={style}
            fill="none" 
            viewBox="0 0 24 24" 
            stroke="currentColor"
        >
            <path 
                strokeLinecap="round" 
                strokeLinejoin="round" 
                strokeWidth={2} 
                d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" 
            />
        </svg>
    );
}



interface EquipmentSlotProps {
    equipment: RosterEquipment;
    indexOnPage: number;
    isSelected: boolean;
    onToggleSelect: (id: number) => void;
    gridLayoutSchema: string;
}
export const EquipmentSlot = ({ equipment, indexOnPage, isSelected, onToggleSelect, gridLayoutSchema }: EquipmentSlotProps) => {
    const [isHovered, setIsHovered] = useState(false);
    // Parse stats dictionary out into a clear string array
    const renderStats = (stats: EquipmentStats) => {
        return Object.entries(stats)
            .map(([key, val]) => {
                const mappedLabel = STAT_ABBREVIATIONS[key as StatKey] || key.toUpperCase();
                return `${mappedLabel}: ${val}`;
            })
            .join(' | ');
    };
    const handleRowSelectionToggle = () => {
        if (!equipment.isLocked) {
            onToggleSelect(equipment.id);
        }
    };
    
    // Reusable styles for section column items
    const sectionStyle: React.CSSProperties = {
        display: 'flex',
        flexDirection: 'column',
        minWidth: 0
    };

    const labelStyle: React.CSSProperties = {
        fontSize: '0.75rem',
        color: '#94a3b8',
        textTransform: 'uppercase',
        marginBottom: '0.25rem'
    };

    const truncateStyle: React.CSSProperties = {
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        color: '#f8fafc'
    };
    const openDownwards = indexOnPage < 2;
    
return (
        <div 
            onClick={handleRowSelectionToggle}
            style={{
                display: 'grid',
                gridTemplateColumns: gridLayoutSchema,
                alignItems: 'center',
                gap: '1.5rem',
                background: isSelected ? '#1e3a8a' : '#1e293b',
                border: `1px solid ${isSelected ? '#3b82f6' : '#334155'}`,
                padding: '0.75rem 1.25rem',
                borderRadius: '6px',
                position: 'relative',
                cursor: equipment.isLocked ? 'not-allowed' : 'pointer',
                transition: 'background 0.15s ease'
            }}
        >
            {/* Padlock Icon Indicator column */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {equipment.isLocked ? (
                    <PadlockIcon style={{ width: '1.25rem', height: '1.25rem', color: '#ef4444' }} />
                ) : (
                    <div style={{ width: '1.25rem', height: '1.25rem' }} />
                )}
            </div>
            
            {/* Name Column using styles */}
            <div style={sectionStyle}>
                <span style={truncateStyle}>{equipment.name}</span>
            </div>

            {/* Rarity Star Column */}
            <div style={sectionStyle}>
                <span style={{ color: '#f8fafc', whiteSpace: 'nowrap' }}>{"⭐".repeat(equipment.rarity)}</span>
            </div>

            {/* Item Details with Hover-Overlay Popup Trigger */}
            <div 
                style={{ ...sectionStyle, position: 'relative' }}
                onMouseEnter={() => setIsHovered(true)}
                onMouseLeave={() => setIsHovered(false)}
            >
                <div style={{ ...truncateStyle, cursor: 'help' }}>
                    {renderStats(equipment.baseStats) || "---"}
                </div>
                
                {isHovered && (
                    <div style={{
                        position: 'absolute',
                        top: openDownwards ? '125%' : 'auto',
                        bottom: openDownwards ? 'auto' : '125%',
                        left: 0,
                        width: '300px',
                        background: '#0f172a',
                        border: '1px solid #475569',
                        padding: '1rem',
                        borderRadius: '6px',
                        zIndex: 999,
                        boxShadow: '0 10px 20px rgba(0, 0, 0, 0.8)',
                        color: '#f8fafc',
                        pointerEvents: 'none'
                    }}>
                        <h4 style={{ margin: '0 0 0.25rem 0', color: '#3b82f6' }}>{equipment.name}</h4>
                        <p style={{ margin: '0 0 0.5rem 0', fontSize: '0.85rem', color: '#cbd5e1', fontStyle: 'italic', lineBreak: 'anywhere' }}>
                            {equipment.description}
                        </p>
                        <hr style={{ border: 'none', borderTop: '1px solid #334155', margin: '0.5rem 0' }} />
                        <div style={{ fontSize: '0.85rem', marginBottom: '0.25rem' }}><strong>Type:</strong> {equipment.type}</div>
                        <div style={{ fontSize: '0.85rem', marginBottom: '0.25rem' }}><strong>Nation:</strong> {equipment.nationality}</div>
                        <div style={{ fontSize: '0.85rem', marginBottom: '0.25rem' }}><strong>Range:</strong> {equipment.range || 'N/A'}</div>
                        <div style={{ fontSize: '0.85rem' }}>
                            <strong>Base Stats:</strong> {renderStats(equipment.baseStats) || 'None'}
                        </div>
                    </div>
                )}
            </div>

            {/* End Interactivity Input Selector Column */}
            <div style={{ display: 'flex', justifyContent: 'center' }} onClick={(e) => e.stopPropagation()}>
                <input
                    type="checkbox"
                    checked={isSelected}
                    disabled={equipment.isLocked}
                    onChange={handleRowSelectionToggle}
                    style={{ width: '1.25rem', height: '1.25rem', cursor: equipment.isLocked ? 'not-allowed' : 'pointer' }}
                />
            </div>

        </div>
    );
};