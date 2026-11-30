import { DisplayStatKey } from "./shared";

export type StatMatrixId = 'survivability' | 'combat' | 'aviation';

export interface StatMatrixTabConfig {
    id: StatMatrixId;
    label: string;
    keys: readonly DisplayStatKey[];
}

export const STAT_MATRIX_TABS: readonly StatMatrixTabConfig[] = [
    {
        id: 'survivability',
        label: 'Survivability',
        keys: ['hp', 'armor', 'evasion', 'luck'],
    },
    {
        id: 'combat',
        label: 'Combat',
        keys: ['firepower', 'torpedo', 'aa', 'asw', 'los'],
    },
    {
        id: 'aviation',
        label: 'Aviation',
        keys: [
            'aircraftCount',
            'fighterPower',
            'aircraftTorpedo',
            'aircraftBomb',
            'aircraftInterception',
        ],
    },
] as const;
