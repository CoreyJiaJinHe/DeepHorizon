
import styles from './AllowedEquipmentManager.module.css';

interface AllowedEquipmentManagerProps {
  equipmentTypes: string[];
  selectedTypes: string[];
  onChange: (updatedTypes: string[]) => void;
  title?: string;
}

export function AllowedEquipmentManager({
  equipmentTypes,
  selectedTypes,
  onChange,
  title = "Class-Wide Allowed Equipment Slots"
}: AllowedEquipmentManagerProps) {
  
  const handleToggle = (type: string) => {
    if (selectedTypes.includes(type)) {
      onChange(selectedTypes.filter(x => x !== type));
    } else {
      onChange([...selectedTypes, type]);
    }
  };

  return (
    <div className={styles.allowedEquipmentManagerRoot}>
      {title && title.trim() !== "" && (
        <h4 className={styles.allowedEquipmentManagerTitle}>
          {title}
        </h4>
      )}
      <div className={styles.allowedEquipmentManagerGridList}>
        {equipmentTypes.map(t => (
          <label key={t} className={styles.allowedEquipmentManagerLabelRow}>
            <input 
              type="checkbox" 
              className={styles.allowedEquipmentManagerCheckbox}
              checked={selectedTypes.includes(t)} 
              onChange={() => handleToggle(t)} 
            /> 
            {t}
          </label>
        ))}
      </div>
    </div>
  );
}