import React from 'react';
import { type EquipmentTag, EQUIPMENT_TAG_LABELS } from '@deephorizon/shared'; // Adjust import path as needed

export type FilterTag = 'compatible' | 'all' | EquipmentTag;

export const FILTER_OPTIONS: { value: FilterTag; label: string }[] = [
    { value: 'compatible', label: 'All Compatible' },
    { value: 'all', label: 'All Types (Include Incompatible)' },
    ...(Object.entries(EQUIPMENT_TAG_LABELS) as [EquipmentTag, string][]).map(([value, label]) => ({
        value,
        label,
    })),
];

interface EquipmentFilterSelectProps {
    value: FilterTag;
    onChange: (value: FilterTag) => void;
    style?: React.CSSProperties;
    className?: string;
}

export const EquipmentFilterSelect: React.FC<EquipmentFilterSelectProps> = ({
    value,
    onChange,
    style,
    className,
}) => {
    return (
        <select
            value={value}
            onChange={(e) => onChange(e.target.value as FilterTag)}
            className={className}
            style={{
                background: '#1e293b',
                color: '#f8fafc',
                border: '1px solid #334155',
                borderRadius: '4px',
                fontSize: '0.85rem',
                cursor: 'pointer',
                textTransform: 'uppercase',
                fontWeight: 'bold',
                padding: '0.3rem 0.5rem',
                width: 'auto',
                maxWidth: '100%',
                boxSizing: 'border-box',
                ...style,
            }}
        >
            {FILTER_OPTIONS.map(({ value: optValue, label }) => (
                <option key={optValue} value={optValue}>
                    {label}
                </option>
            ))}
        </select>
    );
};