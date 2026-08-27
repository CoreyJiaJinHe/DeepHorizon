import type { RosterEquipment } from "@deephorizon/shared";



export const fetchPlayerEquipmentRoster = async (apiUrl: string): Promise<RosterEquipment[]> => {
    const response = await fetch(`${apiUrl}/api/player/get-equipment-roster`, {
        method: 'GET',
        credentials: 'include',
    });

    if (!response.ok) {
        throw new Error(`Failed to fetch equipment: ${response.statusText}`);
    }

    const data = await response.json();

    if (data.success && data.data) {
        return data.data;
    } else if (data.success && Array.isArray(data.roster)) {
        return data.roster;
    } else {
        throw new Error('Invalid API response format');
    }
};


import { EQUIPMENT_TAG_LABELS, type EquipmentTag, type RosterEquipment } from "@deephorizon/shared";

type FilterTag = EquipmentTag | 'all';

const TAG_ORDER_MAP: Record<string, number> = Object.fromEntries(
    Object.keys(EQUIPMENT_TAG_LABELS).map((tag, index) => [tag, index])
);

export interface FilterAndSortRosterOptions {
    roster: RosterEquipment[];
    activeFilter: FilterTag | string;
    tagOrderMap?: Record<string, number>;
}

export const filterAndSortEquipmentRoster = ({
    roster,
    activeFilter,
    tagOrderMap = TAG_ORDER_MAP,
}: FilterAndSortRosterOptions): RosterEquipment[] => {
    const sorted = [...roster].sort((a, b) => {
        // 1. Order by EQUIPMENT_TAG_LABELS definition sequence
        const rankA = tagOrderMap[a.type] ?? 999;
        const rankB = tagOrderMap[b.type] ?? 999;

        if (rankA !== rankB) {
            return rankA - rankB;
        }

        // 2. Order by Name (alphabetical)
        const nameCompare = (a.name || '').localeCompare(b.name || '');
        if (nameCompare !== 0) {
            return nameCompare;
        }

        // 3. Order by ID (numeric ascending for duplicates)
        return a.id - b.id;
    });

    return sorted.filter((item) =>
        activeFilter === 'all' ? true : item.type === activeFilter
    );
};