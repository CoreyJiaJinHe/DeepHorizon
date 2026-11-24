import { useState } from "react";
import { useEffectiveShipStats } from "../../../hooks/useEffectiveShipStats";
import { AntiAirIcon } from "../../shared_components/stat_icons/AntiAirIcon";
import ArmorIcon from "../../shared_components/stat_icons/ArmorIcon";
import FirepowerIcon from "../../shared_components/stat_icons/FirepowerIcon";
import { HealthBar } from "../../shared_components/HealthBarComponent";
import { StarRating } from "../../shared_components/StarRatingComponent";
import TorpedoIcon from "../../shared_components/stat_icons/TorpedoIcon";
import type { PlayerRosterEntry } from "@deephorizon/shared/";

import styles from './FleetOrganizer.module.css';
import { ShipImageContainer } from "../../shared_components/ShipImageContainer";

/* -------------------------------------------------------------------------- */
/*                      Fleet Organizer Ship Card Component                    */
/* -------------------------------------------------------------------------- */

interface FleetOrganizerShipCardProps {
    shipData: PlayerRosterEntry | null;
    slotIndex: number;
    isFirstEmptySlot?: boolean;
    InfoFunctionCallback: (ship: PlayerRosterEntry) => void;
    // callbackfunction2: () => void;
    onSwapClick: () => void;
}

export const FleetOrganizerShipCard: React.FC<FleetOrganizerShipCardProps> = ({
    shipData,
    isFirstEmptySlot = false,
    InfoFunctionCallback,
    // callbackfunction2,
    onSwapClick
}) => {

    const [imageError, setImageError] = useState(false);
    // Empty Slot Fallback State
    if (!shipData) {
        return (
            <div className={styles.FleetOrganizerShipCardContainer} style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                minHeight: '140px',
                height: '100%',
                border: '2px dashed #cbd5e1',
                borderRadius: '8px',
                backgroundColor: 'rgba(241, 245, 249, 0.5)'
            }}>
                {isFirstEmptySlot && (
                    <button
                        onClick={onSwapClick}
                        style={{
                            padding: '12px 28px',
                            fontSize: '1rem',
                            fontWeight: '600',
                            color: '#ffffff',
                            backgroundColor: '#3b82f6',
                            border: 'none',
                            borderRadius: '6px',
                            cursor: 'pointer',
                            boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
                            transition: 'background-color 0.2s ease'
                        }}
                    >
                        Swap
                    </button>
                )}
            </div>
        );
    }
    // console.log(shipData)


    const { effectiveStats } =
        useEffectiveShipStats(shipData);
    return (
        <div style={{ width: '100%', height: '100%' }}>
            <div
                className={styles.FleetOrganizerShipCardContainer}
                style={{
                    display: 'flex',
                    alignItems: 'stretch',
                    justifyContent: 'space-between',
                    boxSizing: 'border-box',
                    width: '100%',
                    height: '100%',
                    minHeight: '140px',
                    padding: '12px',
                    gap: '12px',
                    border: '2px solid #cbd5e1',
                    borderRadius: '8px',
                    backgroundColor: 'rgba(241, 245, 249, 0.5)'
                }}
            >
                {/* Left Stack: Capped at 50% max-width */}
                <div className={styles.FleetOrganizerShipCardLeft}
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        width: '50%',
                        maxWidth: '50%',
                        height: '100%',
                        flexShrink: 0
                    }}>
                    {/* Header Row */}
                    <div
                        className={styles.FleetOrganizerShipCardHeaderRow}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            width: '100%',
                            overflow: 'hidden',
                            padding: '5px'
                        }}
                    >
                        {/* Left Block: Flex container enforcing baseline text alignment */}
                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'baseline',
                                gap: '6px',
                                flex: 1,
                                minWidth: 0
                            }}
                        //title={`${shipData.name} Lvl ${shipData.level}`}
                        >
                            {/* Name truncates with ... when space runs out */}
                            <span
                                style={{
                                    overflow: 'hidden',
                                    textOverflow: 'clip',
                                    whiteSpace: 'nowrap',
                                    fontWeight: '600',
                                    minWidth: 0,
                                    fontSize: '1.25rem',
                                }}
                            >
                                {shipData.name}
                            </span>

                            {/* Level text stays attached on the baseline and never shrinks */}
                            <span
                                style={{
                                    fontSize: '1rem',
                                    fontWeight: '600',
                                    flexShrink: 0,
                                    whiteSpace: 'nowrap'
                                }}
                            >
                                Lvl {shipData.level}
                            </span>
                        </div>

                        {/* Right Container: Star Rating & Health Bar (Fixed size, won't shrink) */}
                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '12px',
                                flexShrink: 0,
                                marginLeft: 'auto'
                            }}
                        >
                            {/* Star Rating takes full width up to 5 stars */}
                            <div style={{ flexShrink: 0 }}>
                                <StarRating rating={5} />
                            </div>

                            {/* Health Bar Container */}
                            <div style={{ width: '80px', flexShrink: 0 }}>
                                <HealthBar
                                    currentHp={effectiveStats.effectiveCurrentHp}
                                    maxHp={effectiveStats.effectiveMaxHp}
                                    height={15}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Image Container (~80% remaining height) */}
                    <ShipImageContainer
                        imageUrl={shipData?.imageUrl}
                        alt={shipData?.name ?? 'Ship'}
                        style={{
                            width: '100%',
                            flex: 1,
                        }}
                    />

                </div>

                {/* Right Stack: Action Buttons */}
                <div className={styles.FleetOrganizerShipCardRight}
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'flex-end',
                        flex: 1,
                        minWidth: '0'
                    }}>
                    <div className={styles.FleetOrganizerShipCardSimpleStats} style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(2, 1fr)',
                        gap: '8px'
                    }}>

                        <label className={styles.FleetOrganizerShipCardLabel} style={{ display: 'flex', flexDirection: 'row', alignItems: 'center' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginRight: 'auto' }}>
                                <FirepowerIcon size={20} /> FP:
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
                                {effectiveStats.currentFirepower || shipData.currentFirepower}
                            </div>
                        </label>
                        <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginRight: 'auto' }}>
                                <TorpedoIcon size={20} /> TRP:
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
                                {effectiveStats.currentTorpedo || shipData.currentTorpedo}
                            </div>
                        </label>
                        <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginRight: 'auto' }}>
                                <AntiAirIcon size={20} />AA:
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
                                {effectiveStats.currentAa || shipData.currentAa}</div>
                        </label>
                        <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginRight: 'auto' }}>
                                <ArmorIcon size={20} /> AR:
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
                                {effectiveStats.currentArmor || shipData.currentArmor}</div>
                        </label>
                    </div>
                    <div
                        className={styles.FleetOrganizerShipCardButtonContainerRow}
                        style={{
                            display: 'flex',
                            gap: '6px',
                            width: '100%'
                        }}
                    >
                        <button className={styles.FleetOrganizerShipCardButton}
                            onClick={() => InfoFunctionCallback(shipData)}
                            style={{
                                flex: 1,
                                padding: '8px 4px',
                                fontSize: '0.8rem',
                                fontWeight: '600',
                                color: '#ffffff',
                                backgroundColor: '#3b82f6',
                                border: 'none',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
                                transition: 'background-color 0.2s ease',
                                whiteSpace: 'nowrap'
                            }}
                        >
                            Info
                        </button>
                        <button className={styles.FleetOrganizerShipCardButton}
                            onClick={() => onSwapClick()}
                            style={{
                                flex: 1,
                                padding: '8px 4px',
                                fontSize: '0.8rem',
                                fontWeight: '600',
                                color: '#ffffff',
                                backgroundColor: '#3b82f6',
                                border: 'none',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
                                transition: 'background-color 0.2s ease',
                                whiteSpace: 'nowrap'
                            }}
                        >
                            Swap
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
