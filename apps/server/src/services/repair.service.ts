import { eq, and } from 'drizzle-orm';
import { playerRepairDocks, rosterEntries, playerAccountCaps } from '../db/schema';
import { db } from '../db/client'; // Adjust path to your drizzle client

export async function startRepair(payload: any, userId:number){
    // 1. Fetch user caps to see how many total docks they have unlocked
    const [caps] = await db.select().from(playerAccountCaps).where(eq(playerAccountCaps.userId, userId));

    // 2. Guard: Ensure they aren't trying to inject a ship into an locked index
    // If they have 4 docks unlocked, valid indices are 0, 1, 2, 3. Anything higher is forbidden.
    if (payload.dockIndex >= Math.min(caps.dockyardRepairBaseSlots + caps.dockyardRepairBonusSlots, 10)) {
        throw new Error("That dockyard slot is locked! Upgrade your facility or complete quests to open it.");
    }
    // 3. Proceed with INSERT. 
    // If another process somehow grabbed dockIndex: 1 in a split second, 
    // the database 'userDockUnique' constraint will safely trip and kill the request.
}

export async function finishRepair(chosenRepairId: number) {

    const [repairRun] = await db.select()
        .from(playerRepairDocks)
        .where(eq(playerRepairDocks.id, chosenRepairId));

    // Guard: Make sure they aren't trying to claim a ship that is still repairing
    if (new Date() < new Date(repairRun.endsAt)) {
        throw new Error("This shipgirl is still undergoing repairs!");
    }

    // 1. Restore the ship's HP to maximum in rosterEntries
    await db.update(rosterEntries)
        .set({ currentHp: rosterEntries.maxHp })
        .where(
            and(
                eq(rosterEntries.userId, repairRun.userId),
                eq(rosterEntries.playerShipId, repairRun.playerShipId)
        ));

    // 2. Delete the row to clean up the database and free the dock slot instantly
    await db.delete(playerRepairDocks)
        .where(eq(playerRepairDocks.id, chosenRepairId));
}

export async function instantRepair(chosenRepairId:number){
    
}
