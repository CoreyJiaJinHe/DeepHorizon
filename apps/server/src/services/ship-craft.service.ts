import {shipPoolAssignments} from '../db/schema';
import { eq } from 'drizzle-orm';

import { db } from '../db/client'; // Adjust path to your drizzle client

interface CraftingInput {
    fuel: number;
    ammo: number;
    steel: number;
    bauxite: number;
}

export function evaluateCraftingPool(input: CraftingInput): "light" | "heavy" | "aviation" | "capital" | "misc" {
    const { fuel, ammo, steel, bauxite } = input;
    const total = fuel + ammo + steel + bauxite;

    // Rule 1: Under 100 total resources is a guaranteed Light pool
    if (total < 100) {
        return "light";
    }

    // Rule 2: Tier 1 - Over 500 in steel, ammo, OR bauxite yields Capital
    if (steel > 500 || ammo > 500 || bauxite > 500) {
        return "capital";
    }

    // Rule 3: Tier 2 - Resource Specific Thresholds (> 100)
    // Note: If they trigger both, you can decide priority, here Aviation takes priority over Heavy
    if (bauxite > 100) {
        return "aviation";
    }
    if (steel > 100 && ammo > 100) {
        return "heavy";
    }

    // Rule 4: Perfect Balance check (e.g., 300/300/300/300 or 150/150/150/150)
    if (fuel === ammo && ammo === steel && steel === bauxite) {
        return "misc";
    }

    // Fallback for everything else over 100 that didn't trigger specific flags
    return "misc";
}

async function executeCraft(input: CraftingInput) {
    // 1. Find out which pool they hit based on the math matrix
    const targetedPool = evaluateCraftingPool(input);

    // 2. Fetch all ships assigned to that pool
    const poolMembers = await db.select()
        .from(shipPoolAssignments)
        .where(eq(shipPoolAssignments.pool, targetedPool));

    if (poolMembers.length === 0) {
        throw new Error(`No ships configured in the ${targetedPool} pool!`);
    }

    // 3. Select a ship using a standard weighted random roll
    const totalWeight = poolMembers.reduce((sum, ship) => sum + ship.baseWeight, 0);
    let roll = Math.floor(Math.random() * totalWeight);

    for (const member of poolMembers) {
        roll -= member.baseWeight;
        if (roll < 0) {
            // Found our ship! Now pull the full ship template stats to show the player
            return member.shipTemplateId; 
        }
    }
}