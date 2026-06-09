
import { ensureUser, syncColumnsOnConflict,seedUsers } from "./seed-index";
import "dotenv/config";

import { sql, type Table, and, eq, getTableColumns } from "drizzle-orm";

import {
  playerResources,
  playerResourceCaps,
  playerPassiveRegen,
} from "../schema";
import { db } from "../client"

export async function seedPlayerResources(){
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
        target: playerResources.userId,
        set: syncColumnsOnConflict(playerResources, ['id','userId','createdAt'])
      }
    );
  
    await db.insert(playerResourceCaps).values([
      { userId: seededUser.id, resourceType: "fuel", level: 1, capAmount: 3000 },
      { userId: seededUser.id, resourceType: "ammo", level: 1, capAmount: 3000 },
      { userId: seededUser.id, resourceType: "steel", level: 1, capAmount: 3000 },
      { userId: seededUser.id, resourceType: "bauxite", level: 1, capAmount: 3000 },
    ]).onConflictDoUpdate(
      {
        target: playerResourceCaps.userId,
        set: syncColumnsOnConflict(playerResourceCaps, ['id','userId'])
      }
    );
  
    await db.insert(playerPassiveRegen).values([
      { userId: seededUser.id, resourceType: "fuel", level: 1, regenPerHour: 10 },
      { userId: seededUser.id, resourceType: "ammo", level: 1, regenPerHour: 10 },
      { userId: seededUser.id, resourceType: "steel", level: 1, regenPerHour: 8 },
      { userId: seededUser.id, resourceType: "bauxite", level: 1, regenPerHour: 6 },
    ]).onConflictDoUpdate(
      {
        target: playerPassiveRegen.userId,
        set: syncColumnsOnConflict(playerPassiveRegen, ['id','userId'])
      }
    );
}