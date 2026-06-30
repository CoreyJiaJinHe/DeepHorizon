import React from 'react';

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
    <div style={{ background: '#161622', padding: '15px', borderRadius: '6px', border: '1px solid #2d3748' }}>
      {title && title.trim() !== "" && (
        <h4 style={{ margin: '0 0 10px 0', color: '#b7791f', borderBottom: '1px solid #2d3748', paddingBottom: '5px' }}>
            {title}
        </h4>
        )}
      <div>
        {equipmentTypes.map(t => (
          <label key={t} style={{ display: 'flex', gap: '2px', fontSize: '14px', alignItems: 'center', cursor: 'pointer' }}>
            <input 
              type="checkbox" 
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