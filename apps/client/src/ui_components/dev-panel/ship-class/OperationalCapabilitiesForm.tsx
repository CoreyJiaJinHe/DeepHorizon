import styles from './OperationalCapabilitiesForm.module.css';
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
    <div className={styles.operationalCapabilitiesFormRoot}>
      <label className={styles.operationalCapabilitiesFormLabel}>
        <span>Launch Yr:</span>
        <input 
          type="number" 
          value={values.launchYear} 
          onChange={(e) => onChange('launchYear', Number(e.target.value))} 
          className={styles.operationalCapabilitiesFormInput} 
        />
      </label>
      <label className={styles.operationalCapabilitiesFormLabel}>
        <span>Weight / Displacement:</span>
        <input 
          type="number" 
          value={values.weight} 
          onChange={(e) => onChange('weight', Number(e.target.value))} 
          className={styles.operationalCapabilitiesFormInput} 
        />
      </label>

      <label className={styles.operationalCapabilitiesFormLabel}>
        <span>Rarity Tier:</span>
        <select 
          value={values.rarity} 
          onChange={(e) => onChange('rarity', Number(e.target.value))} 
          className={styles.operationalCapabilitiesFormSelect}
        >
          {[1, 2, 3, 4, 5, 6].map(v => <option key={v} value={v}>★ {v}</option>)}
        </select>
      </label>

      <label className={styles.operationalCapabilitiesFormLabel}>
        <span>Total Fuel Capacity:</span>
        <input type="number" value={values.totalFuel} onChange={(e) => onChange('totalFuel', Number(e.target.value))} className={styles.operationalCapabilitiesFormInput} />
      </label>

      <label className={styles.operationalCapabilitiesFormLabel}>
        <span>Total Ammo Capacity:</span>
        <input type="number" value={values.totalAmmo} onChange={(e) => onChange('totalAmmo', Number(e.target.value))} className={styles.operationalCapabilitiesFormInput} />
      </label>

      <label className={styles.operationalCapabilitiesFormLabel}>
        <span>Hardpoint Count:</span>
        <select value={values.slotCount} onChange={(e) => onChange('slotCount', Number(e.target.value))} className={styles.operationalCapabilitiesFormSelect}>
          {[1, 2, 3, 4, 5, 6].map(v => <option key={v} value={v}>{v} Fitting Slots</option>)}
        </select>
      </label>

      <label className={styles.operationalCapabilitiesFormLabel}>
        <span>Aircraft Count:</span>
        <input type="number" value={values.airplaneCount} onChange={(e) => onChange('airplaneCount', Number(e.target.value))} className={styles.operationalCapabilitiesFormInput} />
      </label>

      <label className={styles.operationalCapabilitiesFormLabel}>
        <span>Speed Profile:</span>
        <select value={values.speed} onChange={(e) => onChange('speed', e.target.value)} className={styles.operationalCapabilitiesFormSelect}>
          {schema.speeds.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </label>

      <label className={styles.operationalCapabilitiesFormLabel}>
        <span>Fire Range Profile:</span>
        <select value={values.range} onChange={(e) => onChange('range', e.target.value)} className={styles.operationalCapabilitiesFormSelect}>
          {schema.ranges.map(r => <option key={r} value={r}>{r}</option>)}
        </select>
      </label>
    </div>
  );
}