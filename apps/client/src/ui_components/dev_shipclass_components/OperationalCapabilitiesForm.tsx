import React from 'react';

interface OperationalCapabilitiesFormProps {
  values: {
    launchYear: number;
    weight: number;
    rarity: number;
    totalFuel: number;
    totalAmmo: number;
    airplaneCount: number;
    slotCount: number;
    speed: string;
    range: string;
  };
  schema: {
    speeds: string[];
    ranges: string[];
  };
  onChange: (name: string, value: any) => void;
}

export function OperationalCapabilitiesForm({ values, schema, onChange }: OperationalCapabilitiesFormProps) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, max-content)', gap: '20px 24px', marginTop: '15px' }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <span>Launch Fallback Yr:</span>
        <input 
          type="number" 
          value={values.launchYear} 
          onChange={(e) => onChange('launchYear', Number(e.target.value))} 
          style={inputStyle} 
        />
      </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <span>Weight / Displacement:</span>
        <input 
          type="number" 
          value={values.weight} 
          onChange={(e) => onChange('weight', Number(e.target.value))} 
          style={inputStyle} 
        />
      </label>

      <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <span>Rarity Tier:</span>
        <select 
          value={values.rarity} 
          onChange={(e) => onChange('rarity', Number(e.target.value))} 
          style={selectStyle}
        >
          {[1, 2, 3, 4, 5, 6].map(v => <option key={v} value={v}>★ {v}</option>)}
        </select>
      </label>

      <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <span>Total Fuel Capacity:</span>
        <input type="number" value={values.totalFuel} onChange={(e) => onChange('totalFuel', Number(e.target.value))} style={inputStyle} />
      </label>

      <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <span>Total Ammo Capacity:</span>
        <input type="number" value={values.totalAmmo} onChange={(e) => onChange('totalAmmo', Number(e.target.value))} style={inputStyle} />
      </label>

      <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <span>Hardpoint Count:</span>
        <select value={values.slotCount} onChange={(e) => onChange('slotCount', Number(e.target.value))} style={selectStyle}>
          {[1, 2, 3, 4, 5, 6].map(v => <option key={v} value={v}>{v} Fitting Slots</option>)}
        </select>
      </label>

      <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <span>Aircraft Count:</span>
        <input type="number" value={values.airplaneCount} onChange={(e) => onChange('airplaneCount', Number(e.target.value))} style={inputStyle} />
      </label>

      <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <span>Speed Profile:</span>
        <select value={values.speed} onChange={(e) => onChange('speed', e.target.value)} style={selectStyle}>
          {schema.speeds.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </label>

      <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <span>Fire Range Profile:</span>
        <select value={values.range} onChange={(e) => onChange('range', e.target.value)} style={selectStyle}>
          {schema.ranges.map(r => <option key={r} value={r}>{r}</option>)}
        </select>
      </label>
    </div>
  );
}

const inputStyle = { width: '180px', padding: '6px', background: '#2d3748', color: '#fff', border: '1px solid #4a5568', boxSizing: 'border-box' } as const;
const selectStyle = { ...inputStyle, height: '31px' } as const;