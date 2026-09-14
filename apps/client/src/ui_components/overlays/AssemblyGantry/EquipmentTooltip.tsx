import React from 'react';
import { type TooltipState } from '../../../hooks/useEquipmentTooltip';
import { type RosterEquipment, STAT_ABBREVIATIONS, type DisplayStatKey } from '@deephorizon/shared';

interface EquipmentTooltipProps {
    tooltip: TooltipState;
}

export const renderStats = (equipment: RosterEquipment) => {
    const detailsParts: string[] = [];

    if (equipment.baseStats && Object.keys(equipment.baseStats).length > 0) {
        const statsString = Object.entries(equipment.baseStats)
            .map(([key, val]) => {
                const mappedLabel = STAT_ABBREVIATIONS[key as DisplayStatKey] || key.toUpperCase();
                return `${mappedLabel}: ${val}`;
            })
            .join(' | ');
        detailsParts.push(statsString);
    }

    if (equipment.speed !== null && equipment.speed !== undefined) {
        detailsParts.push(`SPD: ${equipment.speed}`);
    }

    if (equipment.range !== null && equipment.range !== undefined) {
        detailsParts.push(`RNG: ${equipment.range}`);
    }

    return detailsParts.join(' | ');
};


export const EquipmentTooltip: React.FC<EquipmentTooltipProps> = ({ tooltip }) => {
    const { equipment, top, left, openDownwards } = tooltip;

    return (
        <div
            style={{
                position: 'absolute',
                top: `${top}px`,
                left: `${left}px`,
                transform: openDownwards ? 'none' : 'translateY(-100%)',
                width: '320px',
                background: '#0f172a',
                border: '1px solid #475569',
                padding: '1rem',
                borderRadius: '6px',
                zIndex: 9999,
                boxShadow: '0 10px 20px rgba(0, 0, 0, 0.8)',
                color: '#f8fafc',
                pointerEvents: 'none',
                textAlign: 'left',
                fontSize: '0.9rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.75rem',
            }}
        >
            <div>
                <h4 style={{ margin: 0, color: '#3b82f6', fontSize: '1.05rem' }}>
                    {equipment.name}
                </h4>
                <p style={{ color: '#cbd5e1', fontStyle: 'italic', wordBreak: 'keep-all', overflowWrap: 'break-word' }}>
                    {equipment.description}
                </p>
            </div>
            <hr style={{ border: 'none', borderTop: '1px solid #334155', margin: '0.1rem' }} />
            <span><strong>Type:</strong> {equipment.type}</span>
            <span><strong>Nation:</strong> {equipment.nationality}</span>
            <span><strong>Range:</strong> {equipment.range || 'N/A'}</span>
            <span><strong>Base Stats:</strong> {renderStats(equipment) || 'None'}</span>
        </div>
    );
};