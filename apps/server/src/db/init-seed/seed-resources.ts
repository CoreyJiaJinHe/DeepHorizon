
import { ensureUser, syncColumnsOnConflict, seedUsers } from "./seed-index";
import "dotenv/config";

import { sql, type Table, and, eq, getTableColumns } from "drizzle-orm";

import {
  playerResources,
  facilityTypeEnum,
  playerBaseFacilities
} from "../schema";
import { db } from "../client"

export async function seedPlayerResources() {
  const seededUser = await seedUsers()
  await db.insert(playerResources).values([
    { userId: seededUser.id, resourceType: "fuel", amount: 1500 },
    { userId: seededUser.id, resourceType: "ammo", amount: 1500 },
    { userId: seededUser.id, resourceType: "steel", amount: 1200 },
    { userId: seededUser.id, resourceType: "bauxite", amount: 900 },
    { userId: seededUser.id, resourceType: "instant_repair", amount: 5 },
    { userId: seededUser.id, resourceType: "instant_construction", amount: 2 },
    { userId: seededUser.id, resourceType: "premium_material", amount: 20 },
  ]).onConflictDoUpdate(
    {
      target: [
        playerResources.userId,
        playerResources.resourceType
      ],
      set: syncColumnsOnConflict(playerResources, ['id', 'userId', 'createdAt'])
    }
  );

  await db.insert(playerBaseFacilities).values(
    facilityTypeEnum.enumValues.map((type) => ({
      userId: seededUser.id,
      facilityType: type,
      level: 1,
    }))
  ).onConflictDoUpdate({
    target: [playerBaseFacilities.userId, playerBaseFacilities.facilityType],
    set: syncColumnsOnConflict(playerBaseFacilities, ['userId']),
  });
}