import { type RosterEquipment, NATIONALITY_MAP, type Nationality, getRarityGrade } from "@deephorizon/shared";
import { useState, useMemo, useEffect, useRef } from "react";
import { renderStats } from "../AssemblyGantry/EquipmentTooltip";
import { filterAndSortEquipmentRoster } from "../../../hooks/useEquipmentRoster";
import { usePagination } from "../../../hooks/useTablePagination";
import { PadlockIcon, PadlockUnlockedIcon } from "../../shared_components/stat_icons/PadlockIcon";
import { type FilterTag, EquipmentFilterSelect } from "../../shared_components/EquipmentFilterSelect";
import { ModalBackdrop } from "../../shared_components/ModalBackdrop";

interface EquipmentRosterProps {
    playerEquipmentRoster: RosterEquipment[];
    allowedEquipmentTypes?: string[];
    isSubmitting?: boolean,
    closeModal: any,
    SwapFunctionCallback: (equipment: RosterEquipment) => void;
    handleEquipmentLockCallback: (equipmentId: number)=> void;
}

export const EquipmentRosterPanel: React.FC<EquipmentRosterProps> = ({ playerEquipmentRoster, allowedEquipmentTypes, isSubmitting, closeModal, SwapFunctionCallback, handleEquipmentLockCallback }) => {

    const [activeFilter, setActiveFilter] = useState<FilterTag>('compatible');
    const [seeEquippedItems, setSeeEquippedItems] = useState<boolean>(false)
    const filteredRoster = useMemo(() => {
        return filterAndSortEquipmentRoster({
            roster: playerEquipmentRoster,
            activeFilter,
            seeEquippedItems,
            allowedEquipmentTypes
        });
    }, [playerEquipmentRoster, activeFilter, seeEquippedItems, allowedEquipmentTypes]);

    // Reset pagination when filter changes
    useEffect(() => {
        setCurrentPage(0);
    }, [activeFilter, seeEquippedItems, allowedEquipmentTypes]);

    const {
        currentPage,
        setCurrentPage,
        totalPages,
        paddedItems: paddedRoster,
        handleWheelPagination,
    } = usePagination({
        items: filteredRoster,
    });
    console.log(filteredRoster)

    const containerRef = useRef<HTMLDivElement>(null);


    const COLUMN_WIDTHS = ['250px', '70px', '90px', '200px', '200px', '36px'];
    return (
        <ModalBackdrop
                    onClose={closeModal}
                    // Central source of truth: dismissal is blocked while submitting form.
                    dismissible={!isSubmitting}
                    // Standardizing backdrop appearance via base refit context style tokens.
                    style={{ zIndex: 1000 }} // Refit context z-index token override.
                >

            <div className={'EquipmentRosterPanelContainer'}
                ref={containerRef}
                onWheel={handleWheelPagination}
                style={{
                    position: 'fixed',
                    top: '0',
                    right: '0',
                    display: 'flex',
                    flexDirection: 'column',
                    width: '100%',
                    maxWidth: '900px',
                    fontFamily: 'sans-serif',
                    height: '100%',
                    boxSizing: 'border-box',
                    padding: '16px',
                    zIndex: '1002',
                    border: '1px solid black',
                    borderRadius: '6px',
                    backgroundColor: 'var(--bg-overlay)',
                }}
            >
                <div style={{ width: '100%', flex: 1, minHeight: 0, overflow: 'hidden' }}>
                    <table
                        style={{
                            width: '100%',
                            height: '100%',
                            borderCollapse: 'collapse',
                            borderSpacing: '0 0.2rem',
                            tableLayout: 'fixed',
                        }}
                    >
                        <colgroup>
                            {COLUMN_WIDTHS.map((width, idx) => (
                                <col key={idx} style={{ width }} />
                            ))}
                        </colgroup>

                        <thead>
                            <tr
                                style={{
                                    fontSize: '0.9rem',
                                    textTransform: 'uppercase',
                                    fontWeight: 'bold',
                                    letterSpacing: '0.05em',
                                    height: '2.2rem',
                                }}
                            >
                                <th style={{ textAlign: 'left' }}>Name</th>
                                <th style={{ textAlign: 'center' }}>Nation</th>
                                <th style={{ textAlign: 'center' }}>Rarity</th>
                                <th style={{ textAlign: 'left', }}>Item Details
                                    <EquipmentFilterSelect
                                        value={activeFilter}
                                        onChange={setActiveFilter}
                                    />
                                </th>
                                <th style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                                    <button onClick={() => setSeeEquippedItems(prev => !prev)}>
                                        {seeEquippedItems ? "Showing Equipped Items" : "Showing Unequipped Items"}
                                    </button>
                                </th>
                            </tr>
                        </thead>

                        <tbody style={{ height: 'calc(100% - 2.2rem)' }}>
                            {paddedRoster.map((item, idx) => {
                                const isCompatible = item
                                    ? !allowedEquipmentTypes || allowedEquipmentTypes.includes(item.type)
                                    : true;

                                return (
                                    <EquipmentCard
                                        key={item ? item.id : `spacer-${idx}`}
                                        equipment={item}
                                        isCompatible={isCompatible}
                                        handleSelect={SwapFunctionCallback}
                                        handleLock={handleEquipmentLockCallback}
                                    />
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        </ModalBackdrop>
    )
}



// --- Subcomponent: Individual Equipment Row ---
interface EquipmentCardProps {
    equipment: RosterEquipment | null;
    isCompatible?: boolean; // <-- Added compatibility prop
    handleSelect: any;
    handleLock: (equipmentId: number) => void;
}


export const EquipmentCard = ({
    equipment,
    isCompatible = true,
    handleSelect,
    handleLock,
}: EquipmentCardProps) => {
    const [isLockHovered, setIsLockHovered] = useState(false);
    const isInteractive = equipment && isCompatible;

    const handleRowClick = () => {
        if (equipment) {
            handleSelect(equipment);
        }
    };

    const handleLockClick = async (e: React.MouseEvent) => {
        e.stopPropagation(); // Prevents row selection from firing when clicking the lock
        if (!equipment) return;

        try {
            await handleLock(equipment.id);
        } catch (err) {
            console.error('Failed to toggle lock:', err);
        }
    };

    const cellStyle: React.CSSProperties = {
        verticalAlign: 'middle',
        fontSize: '1rem',
        fontWeight: 500,
        lineHeight: 1.5,
        opacity: isCompatible ? 1 : 0.45, // Dim content if incompatible
    };

    const sectionStyle: React.CSSProperties = {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        textAlign: 'left',
        justifyContent: 'center',
        minWidth: 0,
        width: '100%',
    };

    const truncateStyle: React.CSSProperties = {
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        color: isCompatible ? 'var(--color-text)' : 'var(--color-text)',
        width: '100%',
        textAlign: 'left',
    };

    return (
        <tr
            onClick={handleRowClick}
            style={{
                height: '10%',
                cursor: isInteractive ? 'pointer' : isCompatible ? 'default' : 'not-allowed',
                transition: 'background 0.15s ease, opacity 0.15s ease',
                filter: isCompatible ? 'none' : 'grayscale(0.6)', // Visual dimming effect
                borderTop: equipment ? '1px solid black' : '1px solid transparent',
                borderBottom: '1px solid black'
            }}
        >
            {/* 2. Name & Upgrade Level */}
            <td style={{ ...cellStyle, paddingLeft: '10px' }}>
                <div style={sectionStyle}>
                    <span style={truncateStyle}>
                        {equipment ? (
                            <>
                                {equipment.name}
                                {equipment.upgradeLevel > 1 && (
                                    <span style={{ marginLeft: '0.4rem', color: isCompatible ? '#f59e0b' : '#78350f', fontWeight: 'bold' }}>
                                        ★{equipment.upgradeLevel}
                                    </span>
                                )}
                            </>
                        ) : (
                            '\u00A0'
                        )}
                    </span>
                </div>
            </td>

            {/* 3. Nationality */}
            <td style={cellStyle}>
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', width: '100%' }}>
                    {equipment && (
                        <span style={{ color: isCompatible ? 'var(--color-text)' : 'var(--color-text-muted)', fontSize: '0.9rem', textAlign: 'center', fontWeight: 'bold' }}>
                            {NATIONALITY_MAP[equipment.nationality as Nationality] || equipment.nationality}
                        </span>
                    )}
                </div>
            </td>

            {/* 4. Rarity Grade */}
            <td style={cellStyle}>
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', width: '100%' }}>
                    {equipment && (
                        <span
                            style={{
                                color: isCompatible ? 'var(--color-text)' : 'var(--color-text)',
                                fontWeight: 'bold',
                                fontSize: '0.9rem',
                                borderRadius: '4px',
                                textAlign: 'center',
                            }}
                        >
                            {getRarityGrade(equipment.rarity)}
                        </span>
                    )}
                </div>
            </td>

            {/* 5. Details Popover */}
            <td style={cellStyle}>
                <div style={{ ...truncateStyle, cursor: equipment ? 'help' : 'default' }}>
                    {equipment ? renderStats(equipment) || '---' : ''}
                </div>
            </td>

            <td style={cellStyle}>
                {equipment != null && equipment.equippedBy != null && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ color: 'cyan', width: '45px', display: 'inline-block' }}>
                            {equipment.equippedBy.fleetNumber ? `F${equipment.equippedBy.fleetNumber}` : ''}
                        </span>
                        <span style={{ color: 'var(--color-text-muted)' }}>
                            {equipment.equippedBy.name} Lvl {equipment.equippedBy.level}
                        </span>
                    </div>
                )}
            </td>
            {/* Lock Icon */}
            {/* 7. Lock Cell */}
            <td style={{ ...cellStyle, padding: 0 }}>
                <div
                    onClick={handleLockClick}
                    onMouseEnter={() => setIsLockHovered(true)}
                    onMouseLeave={() => setIsLockHovered(false)}
                    style={{
                        display: 'flex',
                        justifyContent: 'center',
                        alignItems: 'center',
                        cursor: equipment ? 'pointer' : 'default',
                        padding: '0.5rem',
                    }}
                    title={equipment?.isLocked ? 'Click to unlock' : 'Click to lock'}
                >
                    {equipment && (
                        equipment.isLocked ? (
                            <PadlockIcon
                                style={{
                                    width: '1.25rem',
                                    height: '1.25rem',
                                    color: '#d244ef',
                                }}
                            />
                        ) : isLockHovered ? (
                            /* Unlocked padlock icon on hover when item is NOT locked */
                            <PadlockUnlockedIcon
                                style={{
                                    width: '1.25rem',
                                    height: '1.25rem',
                                    color: '#9ca3af',
                                    opacity: 0.8,
                                }}
                            />
                        ) : null
                    )}
                </div>
            </td>
        </tr>
    );
};

