
import { ensureUser, syncColumnsOnConflict, seedUsers } from "../utils";
import {
    fleets,
    fleetMembers,
    rosterEntries
} from "../../schema";
import { db } from "../../client"
import { eq } from "drizzle-orm"




export async function seedFleet() {
    const seededUser = await seedUsers()

    const existingFleet = await db.query.fleets.findFirst({
        where: eq(fleets.userId, seededUser.id),
    });

    if (!existingFleet) {
        await db.insert(fleets).values({
            userId: seededUser.id,
            name: "First Fleet",
            isLocked: false,
        });
    }

    const seededFleet = await db.query.fleets.findFirst({
        where: eq(fleets.userId, seededUser.id),
    });

    if (!seededFleet) {
        throw new Error("Seed fleet missing after fleet baseline insert");
    }


    const seededRoster = await db.query.rosterEntries.findFirst({
        where: eq(rosterEntries.userId, seededUser.id),
    });

    if (!seededRoster) {
        throw new Error("Seed roster entry missing after roster baseline insert");
    }

    await db.insert(fleetMembers).values({
        fleetId: seededFleet.id,
        rosterEntryId: seededRoster.id,
        slotIndex: 0,
    }).onConflictDoNothing();
}