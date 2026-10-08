
import { ensureUser, syncColumnsOnConflict, seedUsers } from "./seed-index";
import "dotenv/config";

import { sql, type Table, and, eq, getTableColumns } from "drizzle-orm";

import {
  userSessions,
  playerProfiles,
  playerAccountCaps,
  playerLevelExpThresholds,
} from "../schema";
import { db } from "../client"
import { MAX_PLAYER_LEVEL } from "@deephorizon/shared";
import { getRequiredExpForAccountLevel } from "../../utils/expUtils";

export async function seedUserSession() {
  const seededUser = await seedUsers()
  const existingSession = await db.query.userSessions.findFirst({
    where: eq(userSessions.userId, seededUser.id),
  });

  if (!existingSession) {
    const nowTs = new Date();
    const expiresAt = new Date(nowTs);
    expiresAt.setUTCDate(expiresAt.getUTCDate() + 7);

    await db.insert(userSessions).values({
      userId: seededUser.id,
      sessionTokenHash: `seed_session_${seededUser.id}`,
      expiresAt,
    });
  }
}

export async function seedPlayerBase(){
  const seededUser = await seedUsers()
  await db.insert(playerProfiles).values({
      userId: seededUser.id,
      level: 1,
      experience: 0,
    }).onConflictDoNothing();
}

export async function seedPlayerAccountCaps(){
  const seededUser = await seedUsers()
  await db.insert(playerAccountCaps).values({
    userId: seededUser.id,
    // shipgirlCapAmount: 100,
    // equipmentCapAmount: 400,
    // activeFleetBaseCapacity: 1,
    // dockyardRepairBaseSlots: 1,
    // fleetPresetCapacity: 1,
    // shipEquipmentPresetCapacity: 2,
  }).onConflictDoNothing();
}

export async function seedPlayerAccountGrowth() {
    const expRows: Array<{ level: number; requiredExpToNext: bigint; totalExpToReach: bigint }> = [];
    let cumulativeExp = 0n;

    for (let level = 1; level <= MAX_PLAYER_LEVEL; level++) {
        const required = BigInt(getRequiredExpForAccountLevel(level));
        expRows.push({ level, requiredExpToNext: required, totalExpToReach: cumulativeExp });
        cumulativeExp += required;
    }

    await db.insert(playerLevelExpThresholds)
        .values(expRows)
        .onConflictDoUpdate({
            target: [playerLevelExpThresholds.level],
            set: syncColumnsOnConflict(playerLevelExpThresholds, ['level', 'createdAt'])
        });
}






