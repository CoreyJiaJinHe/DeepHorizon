import { AllResourceTypes } from '../types/resources';
import { SHIP_TYPE, ShipType } from '../types/ships';

// ---------------------------------------------------------------------------
// 1. TIME TIERS CONFIGURATION (Controls repair duration)
// ---------------------------------------------------------------------------
export interface TimeTierConfig {
    id: string;
    label: string;
    shipTypes: ShipType[];
    levelMult: number;
    hpMult: number;
}

type OptionalMeta<T> = Omit<T, 'id' | 'label'> & { id?: string; label?: string };

function createTiers<T extends { id: string; label: string }>(
    items: OptionalMeta<T>[],
    prefix: string
): T[] {
    return items.map((item, index) => ({
        ...item,
        id: item.id ?? `${prefix}_t${index + 1}`,
        label: item.label ?? `Tier ${index + 1}`,
    })) as T[];
}

export const TIME_TIERS: TimeTierConfig[] = createTiers<TimeTierConfig>(
    [
        {
            shipTypes: ['torpedo_boat', 'coastal'],
            levelMult: 5,
            hpMult: 5,
        },
        {
            shipTypes: ['submarine'],
            levelMult: 5,
            hpMult: 6,
        },
        {
            shipTypes: [
                'decoy_ship',
                'cargo_ship',
                'reefer',
                'icebreaker',
                'fleet_oiler',
                'auxiliary',
            ],
            levelMult: 3,
            hpMult: 10,
        },
        {
            shipTypes: ['corvette', 'troop_transport'],
            levelMult: 3,
            hpMult: 10,
        },
        {
            shipTypes: ['ironclad', 'protected_cruiser', 'repair_ship', 'seaplane_tender'],
            levelMult: 5,
            hpMult: 30,
        },
        
        {
            shipTypes: ['frigate', 'destroyer', 'destroyer_escort', 'submarine_tender'],
            levelMult: 7,
            hpMult: 25,
        },
        {
            shipTypes: ['light_cruiser'],
            levelMult: 8,
            hpMult: 28,
        },
        {
            shipTypes: ['heavy_cruiser'],
            levelMult: 10,
            hpMult: 30,
        },
        {
            shipTypes: ['battlecruiser', 'light_aircraft_carrier'],
            levelMult: 12,
            hpMult: 30,
        },
        {
            shipTypes: ['battleship', 'aircraft_carrier'],
            levelMult: 13,
            hpMult: 40,
        },
        {
            shipTypes: ['guided_missile_destroyer', 'guided_missile_cruiser'],
            levelMult: 15,
            hpMult: 40,
        },
        {
            shipTypes: ['modern_aircraft_carrier', 'nuclear_submarine'],
            levelMult: 30,
            hpMult: 60,
        },
    ],
    'time'
);

// ---------------------------------------------------------------------------
// 2. COST TIERS CONFIGURATION (Controls resource consumption)
// ---------------------------------------------------------------------------
export interface CostTierConfig {
    id: string;
    label: string;
    shipTypes: ShipType[];
    hpMult: number;
    levelMult: number;
}

export const COST_TIERS: CostTierConfig[] = createTiers<CostTierConfig>(
    [
        {
            // cargo_ship and reefer placed in Cost T1A despite being in Time T1B
            shipTypes: ['torpedo_boat', 'coastal', 'cargo_ship', 'reefer'],
            hpMult: 3,
            levelMult: 2,
        },
        {
            shipTypes: ['corvette', 'decoy_ship'],
            hpMult: 4,
            levelMult: 2,
        },
        {
            shipTypes: [
                'destroyer',
                'destroyer_escort',
                'frigate',
                'troop_transport',
                'auxiliary',
                'icebreaker',
                'seaplane_tender',
            ],
            hpMult: 5,
            levelMult: 3,
        },
        {
            shipTypes: [
                'ironclad',
                'protected_cruiser',
                'light_cruiser',
                'heavy_cruiser',
                'submarine',
                'submarine_tender',
                'fleet_oiler',
                'repair_ship',
            ],
            hpMult: 8,
            levelMult: 5,
        },
        {
            shipTypes: [
                'battlecruiser',
                'battleship',
                'aircraft_carrier',
                'light_aircraft_carrier',
            ],
            hpMult: 12,
            levelMult: 8,
        },
        
        {
            shipTypes: [
                'guided_missile_cruiser',
                'guided_missile_destroyer'
            ],
            hpMult: 18,
            levelMult: 12,
        },
        {
            shipTypes: [
                'modern_aircraft_carrier',
                'nuclear_submarine',
            ],
            hpMult: 20,
            levelMult: 20,
        },
    ],
    'cost'
);

// ---------------------------------------------------------------------------
// 3. TIER VALIDATION DIAGNOSTIC
// ---------------------------------------------------------------------------
export interface TierValidationResult {
    unassigned: ShipType[];
    duplicates: ShipType[];
}

export function validateTierAssignments(
    tiers: { label: string; shipTypes: ShipType[] }[],
    tierSystemName: string = 'Tier System'
): TierValidationResult {
    const assignedCounts = new Map<ShipType, number>();

    // Track how many times each ship type appears in this tier set
    for (const tier of tiers) {
        for (const shipType of tier.shipTypes) {
            assignedCounts.set(shipType, (assignedCounts.get(shipType) ?? 0) + 1);
        }
    }

    // A. Check for any ship types from SHIP_TYPE that aren't in this tier set
    const unassigned = (SHIP_TYPE as readonly ShipType[]).filter(
        (st) => !assignedCounts.has(st)
    );

    // B. Check for any ship types assigned more than once
    const duplicates = Array.from(assignedCounts.entries())
        .filter(([_, count]) => count > 1)
        .map(([shipType]) => shipType);

    console.log(`\n=== VALIDATION REPORT: ${tierSystemName.toUpperCase()} ===`);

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
// 4. LOOKUP HELPERS & FUNCTIONS
// ---------------------------------------------------------------------------
export function getTimeTier(shipType: ShipType | string): TimeTierConfig | undefined {
    return TIME_TIERS.find((tier) => tier.shipTypes.includes(shipType as ShipType));
}

export function getCostTier(shipType: ShipType | string): CostTierConfig | undefined {
    return COST_TIERS.find((tier) => tier.shipTypes.includes(shipType as ShipType));
}

export function calculateRepairTime(
    shipLevel: number,
    missingHP: number,
    tierIndex: number,
    shipType: ShipType | string
): number {
    if (shipType === 'test') return shipLevel * 10;

    const tier = getTimeTier(shipType);
    const levelMult = tier?.levelMult ?? 5;
    const hpMult = tier?.hpMult ?? 2;

    return Math.ceil(shipLevel * levelMult * missingHP + missingHP * hpMult * tierIndex);
}

export function calculateRepairCosts(
    shipLevel: number,
    missingHP: number,
    tierIndex: number,
    shipType: ShipType | string
): Partial<Record<AllResourceTypes, number>> {
    // If the ship has full health or no missing HP, there are no repair costs
    if (missingHP <= 0) {
        return {};
    }
    // Tier multiplier calculation
    const tierMultiplier = 1 + (Math.max(1, tierIndex) - 1) * 0.1;
    
    if (shipType === 'test') {
        return { steel: Math.ceil(shipLevel * 50 * tierMultiplier) };
    }

    const tier = getCostTier(shipType);
    const hpMult = tier?.hpMult ?? 10;
    const levelMult = tier?.levelMult ?? 0;

    const advancedShipTypes = [
        'modern_aircraft_carrier', 
        'guided_missile_cruiser', 
        'nuclear_submarine', 
        'guided_missile_destroyer'
    ];

    const rawCost = missingHP * hpMult + shipLevel * levelMult;
    const amount = Math.ceil(rawCost * tierMultiplier);
    const rareEarthAmount = Math.ceil((rawCost / 2) * tierMultiplier);

    if (advancedShipTypes.includes(shipType as ShipType)) {
        return {
            steel: amount,
            fuel: amount,
            rare_earths: rareEarthAmount,
        };
    }

    return {
        steel: amount,
        fuel: amount,
    };
}

// ---------------------------------------------------------------------------
// 5. INDEPENDENT TABLE PRINTERS
// ---------------------------------------------------------------------------
function formatDuration(sec: number): string {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (h > 0) return `${h}h ${m.toString().padStart(2, '0')}m ${s.toString().padStart(2, '0')}s`;
    if (m > 0) return `${m}m ${s.toString().padStart(2, '0')}s`;
    return `${s}s`;
}

export function printRepairTimeTable(): void {
    console.log('\n=== REPAIR TIMES ===');

    const scenarios = [
        { name: 'L1/1HP/T1', level: 1, missingHP: 1, tierIndex: 1 },
        { name: 'L1/10HP/T1', level: 1, missingHP: 10, tierIndex: 1 },
        { name: 'L10/10HP/T1', level: 10, missingHP: 10, tierIndex: 1 },
        { name: 'L100/50HP/T2', level: 100, missingHP: 50, tierIndex: 2 },
        { name: 'L100/50HP/T3', level: 100, missingHP: 50, tierIndex: 3 },
    ];

    const tableData = TIME_TIERS.map((tier) => {
        const repType = tier.shipTypes[0];
        const row: Record<string, string> = {
            'Time Tier': tier.label,
            //'Ship Types': tier.shipTypes.join(', '),
        };

        scenarios.forEach(({ name, level, missingHP, tierIndex }) => {
            const sec = calculateRepairTime(level, missingHP, tierIndex, repType);
            row[name] = `${sec}s (${formatDuration(sec)})`;
        });

        return row;
    });

    console.table(tableData);
}

export function printRepairCostTable(): void {
    console.log('\n=== REPAIR COSTS ===');

    const scenarios = [
        { name: 'L1/1HP/T1', level: 1, missingHP: 1, tier: 1 },
        //{ name: 'L20/20HP/T2', level: 20, missingHP: 20, tier: 2 },
        { name: 'L30/30HP/T3', level: 30, missingHP: 30, tier: 3 },
        // { name: 'L50/30HP/T4', level: 50, missingHP: 30, tier: 4 },
        // { name: 'L100/50HP/T4', level: 100, missingHP: 50, tier: 4},
        { name: 'L100/150HP/T5', level: 100, missingHP: 50, tier: 5 },
    ];

    const tableData = COST_TIERS.map((tier) => {
        const repType = tier.shipTypes[0];
        const row: Record<string, string> = {
            'Cost Tier': tier.label,
            //'Ship Types': tier.shipTypes.join(', '),
        };

        scenarios.forEach(({ name, level, missingHP, tier }) => {
            const costs = calculateRepairCosts(level, missingHP, tier, repType);
            row[name] = Object.entries(costs)
                .map(([resourceType, amount]) => `${amount} ${resourceType}`)
                .join(', ') || '0';
            // const steel = costs.find((c) => c.resourceType === 'steel')?.amount ?? 0;
            // row[`${name} Steel`] = `${steel}`;
        });

        return row;
    });

    console.table(tableData);
}

export function printRepairTables(): void {
    validateTierAssignments(TIME_TIERS, 'TIME_TIERS');
    validateTierAssignments(COST_TIERS, 'COST_TIERS');

    printRepairTimeTable();
    printRepairCostTable();
}

// Safe execution check
const isMainScript = () => {
    const proc = (globalThis as any).process;
    if (!proc?.argv?.[1]) return false;
    return proc.argv[1].includes('repairCalculation');
};

if (isMainScript()) {
    printRepairTables();
}

//To run: npx tsx repairCalculations.ts
//Run after: cd packages/shared/src/utils

