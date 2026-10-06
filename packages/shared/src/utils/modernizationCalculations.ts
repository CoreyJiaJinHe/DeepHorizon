import { BaseStatKey } from "../types/shared";
import { SHIP_TYPE, ShipType } from "../types/ships";


export interface ModernizationStats {
    stats: BaseStatKey;
    amount: number;
}

export interface ModernizationInput {
    shipType: ShipType | string;
    level: number;
    originalShipCode?: string;
    isDuplicate?: boolean;
}

// BaseStatKey: "hp", "firepower", "torpedo", "aa", "armor", "evasion", "asw", "los", "luck",

// ---------------------------------------------------------------------------
// 1. CONFIGURATION & GROUP GENERATOR HELPER
// ---------------------------------------------------------------------------
export interface StatRewardDetail {
    stat: BaseStatKey;
    baseAmount?: number; // Overrides group baseAmount if provided
    levelMult?: number;  // Overrides group levelMult if provided
}
// Can be a single stat string, a stat detail object, or an array of either
export type StatDefinition = BaseStatKey | StatRewardDetail;

export interface ModernizationGroupConfig {
    id: string;
    label: string;
    shipTypes: ShipType[];
    stats: StatDefinition | StatDefinition[];
    baseAmount?: number; // Default base amount for stats in this group (default: 1)
    levelMult?: number;  // Default level multiplier for stats in this group (default: 0.01)
}

type OptionalMeta<T> = Omit<T, 'id' | 'label'> & { id?: string; label?: string };

function createGroups<T extends { id: string; label: string }>(
    items: OptionalMeta<T>[],
    prefix: string
): T[] {
    return items.map((item, index) => ({
        ...item,
        id: item.id ?? `${prefix}_g${index + 1}`,
        label: item.label ?? `Group ${index + 1}`,
    })) as T[];
}


// Version 1:
// stats: 'torpedo'
// Version 2:
// stats: ['armor', 'evasion'],
// baseAmount: 1,
// levelMult: 0.015
// Version 3:
// stats: [
//     { stat: 'firepower', baseAmount: 4, levelMult: 0.04 },
//     { stat: 'aa', baseAmount: 2, levelMult: 0.02 }
// ]
// ---------------------------------------------------------------------------
// 2. MODERNIZATION GROUPS (Auto-numbered with universal level scaling)
// ---------------------------------------------------------------------------
export const MODERNIZATION_GROUPS: ModernizationGroupConfig[] = createGroups<ModernizationGroupConfig>(
    [
        {
            // Single Stat Example
            shipTypes: ['torpedo_boat', 'coastal', 'submarine'],
            stats: 'torpedo',
            baseAmount: 1,
            levelMult: 0.01,
        },
        {
            // Option A: Multiple Stats sharing group defaults (+Armor and +Evasion)
            shipTypes: [
                'corvette',
                'frigate',
                'decoy_ship',
                'cargo_ship',
                'reefer',
                'submarine_tender',
                'fleet_oiler',
                'ironclad',
                'protected_cruiser',
            ],
            stats: ['armor', 'evasion'],
            baseAmount: 1,
            levelMult: 0.015,
        },
        {
            shipTypes: ['troop_transport', 'auxiliary', 'icebreaker', 'seaplane_tender'],
            stats: 'firepower',
            baseAmount: 1,
            levelMult: 0.015,
        },
        {
            shipTypes: ['destroyer', 'destroyer_escort'],
            stats: 'firepower',
            baseAmount: 1,
            levelMult: 0.02,
        },
        {
            shipTypes: ['light_cruiser', 'heavy_cruiser'],
            stats: 'firepower',
            baseAmount: 2,
            levelMult: 0.025,
        },
        {
            shipTypes: [
                'battlecruiser',
                'battleship',
                'aircraft_carrier',
                'light_aircraft_carrier',
            ],
            stats: 'firepower',
            baseAmount: 3,
            levelMult: 0.03,
        },
        {
            shipTypes: ['repair_ship'],
            stats: 'luck',
            baseAmount: 1,
            levelMult: 0.01,
        },
        {
            // Option B: Multiple Stats with independent base & scaling overrides
            shipTypes: [
                'modern_aircraft_carrier',
                'guided_missile_destroyer',
                'guided_missile_cruiser',
                'nuclear_submarine',
            ],
            stats: [
                { stat: 'firepower', baseAmount: 4, levelMult: 0.04 },
                { stat: 'aa', baseAmount: 2, levelMult: 0.02 },
            ],
            baseAmount: 1,
            levelMult: 0.01,
        },
    ],
    'mod'
);

// ---------------------------------------------------------------------------
// 3. GROUP VALIDATION DIAGNOSTIC
// ---------------------------------------------------------------------------
export interface GroupValidationResult {
    unassigned: ShipType[];
    duplicates: ShipType[];
}

export function validateGroupAssignments(
    groups: { label: string; shipTypes: ShipType[] }[],
    systemName: string = 'Group System'
): GroupValidationResult {
    const assignedCounts = new Map<ShipType, number>();

    for (const group of groups) {
        for (const shipType of group.shipTypes) {
            assignedCounts.set(shipType, (assignedCounts.get(shipType) ?? 0) + 1);
        }
    }

    const unassigned = (SHIP_TYPE as readonly ShipType[]).filter(
        (st) => !assignedCounts.has(st)
    );

    const duplicates = Array.from(assignedCounts.entries())
        .filter(([_, count]) => count > 1)
        .map(([shipType]) => shipType);

    console.log(`\n=== VALIDATION REPORT: ${systemName.toUpperCase()} ===`);

    if (unassigned.length === 0 && duplicates.length === 0) {
        console.log(`✅ All ${SHIP_TYPE.length} ship types are uniquely and fully assigned.`);
    } else {
        if (unassigned.length > 0) {
            console.warn(`⚠️ Unassigned Ship Types (${unassigned.length}):`, unassigned);
        }
        if (duplicates.length > 0) {
            console.warn(`❌ Duplicate Ship Types (${duplicates.length}):`, duplicates);
        }
    }

    return { unassigned, duplicates };
}

// ---------------------------------------------------------------------------
// 4. LOOKUP & CALCULATION FUNCTIONS
// ---------------------------------------------------------------------------
export function getModernizationGroup(
    shipType: ShipType | string
): ModernizationGroupConfig | undefined {
    return MODERNIZATION_GROUPS.find((group) => group.shipTypes.includes(shipType as ShipType));
}

export function calculateShipModernization(
    shipType: ShipType | string,
    shipLevel: number
): ModernizationStats[] {
    if (shipType === 'test') {
        return [{ stats: 'firepower', amount: 1 }];
    }

    const group = getModernizationGroup(shipType);
    if (!group) {
        return [{ stats: 'firepower', amount: 1 }];
    }

    const defaultBaseAmount = group.baseAmount ?? 1;
    const defaultLevelMult = group.levelMult ?? 0.01;

    // Normalize stats to an array regardless of single string or array definition
    const statDefs = Array.isArray(group.stats) ? group.stats : [group.stats];

    return statDefs.map((def) => {
        if (typeof def === 'string') {
            // Shared scaling (Option A or Single Stat)
            const bonus = Math.floor(shipLevel * defaultLevelMult);
            return {
                stats: def,
                amount: defaultBaseAmount + bonus,
            };
        } else {
            // Independent scaling per stat (Option B)
            const baseAmount = def.baseAmount ?? defaultBaseAmount;
            const levelMult = def.levelMult ?? defaultLevelMult;
            const bonus = Math.floor(shipLevel * levelMult);
            return {
                stats: def.stat,
                amount: baseAmount + bonus,
            };
        }
    });
}

/**
 * Calculates and aggregates modernization yield for multiple ships in memory.
 */
export function calculateBulkModernization(
    ships: ModernizationInput[]
): ModernizationStats[] {
    const statTotals = new Map<BaseStatKey, number>();

    for (const ship of ships) {
        const shipYield = calculateShipModernization(ship.shipType, ship.level);

        for (const { stats, amount } of shipYield) {
            const current = statTotals.get(stats) ?? 0;
            statTotals.set(stats, current + amount);
        }
    }

    return Array.from(statTotals.entries()).map(([stats, amount]) => ({
        stats,
        amount,
    }));
}

/**
 * Calculates total luck yield for duplicate ship modernization.
 * Gives strictly +1 Luck for each fodder ship matching the target ship.
 */
export function calculateLuckBulkModernization(
    ships: ModernizationInput[],
    targetShipCode?: string
): ModernizationStats {
    const duplicateCount = ships.reduce((count, ship) => {
        const isDuplicate =
            ship.isDuplicate ??
            (targetShipCode != null && ship.originalShipCode === targetShipCode);

        return isDuplicate ? count + 1 : count;
    }, 0);

    return {
        stats: 'luck',
        amount: duplicateCount,
    };
}

// ---------------------------------------------------------------------------
// 5. INDEPENDENT TABLE PRINTER
// ---------------------------------------------------------------------------
export function printModernizationTable(): void {
    console.log('\n=== MODERNIZATION VALUES ===');

    const scenarios = [
        { name: 'Level 1', level: 1 },
        { name: 'Level 50', level: 50 },
        { name: 'Level 100', level: 100 },
    ];

    const tableData = MODERNIZATION_GROUPS.map((group) => {
        const repType = group.shipTypes[0];
        const row: Record<string, string> = {
            'Mod Group': group.label,
            'Sample Ship': repType,
        };

        scenarios.forEach(({ name, level }) => {
            const results = calculateShipModernization(repType, level);
            row[name] = results.map((r) => `+${r.amount} ${r.stats}`).join(', ');
        });

        return row;
    });

    console.table(tableData);
}

export function printModernizationDiagnostics(): void {
    validateGroupAssignments(MODERNIZATION_GROUPS, 'MODERNIZATION_GROUPS');
    printModernizationTable();
}

// Direct terminal execution check
const isMainScript = () => {
    const proc = (globalThis as any).process;
    if (!proc?.argv?.[1]) return false;
    return proc.argv[1].includes('modernizationCalculations');
};

if (isMainScript()) {
    printModernizationDiagnostics();
}