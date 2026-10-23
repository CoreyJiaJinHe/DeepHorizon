
export const resupplyTypes = [
    "ammo",
    "fuel",
    "aircraft"
] as const;

export type ResupplyTypes = typeof resupplyTypes[number]