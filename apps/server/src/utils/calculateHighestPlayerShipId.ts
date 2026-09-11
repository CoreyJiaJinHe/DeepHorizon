import { max, eq } from "drizzle-orm";
import { db } from "../db/client";
import { rosterEntries } from "../db/schema";

export async function calculateHighestPlayerShipID(playerID: number) {
    const highestShip = await db.select({ currentMax: max(rosterEntries.playerShipId) })
        .from(rosterEntries)
        .where(eq(rosterEntries.userId, playerID))

    const nextPlayerShipID = (highestShip[0]?.currentMax ?? 0) + 1;
    return nextPlayerShipID
}

