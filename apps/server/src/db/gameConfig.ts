export const GLOBAL_BASE_CAP = 50000;
export const PLAYER_LEVEL_MULTIPLIER = 1000;


export const WAREHOUSE_CONFIG = {
    fuel: { 1: 0, 2: 5000, 3: 12000 }, // Level 1 adds 0, Level 2 adds 5000, etc.
    ammo: { 1: 0, 2: 5000, 3: 12000 },
    steel: { 1: 0, 2: 4000, 3: 10000 },
    bauxite: { 1: 0, 2: 3000, 3: 8000 },
} as const;

export const REFINERY_CONFIG = {
    fuel:    { 1: 10, 2: 20 },
    ammo:    { 1: 10, 2: 20 },
    steel:   { 1: 8,  2: 16 },
    bauxite: { 1: 6,  2: 12 },
} as const;