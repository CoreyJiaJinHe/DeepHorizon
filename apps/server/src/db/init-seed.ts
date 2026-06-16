import "dotenv/config";

import {sql, type Table, getTableColumns} from "drizzle-orm";

import * as Seed from "./init-seed/seed-index";


/**
 * Dynamically builds a full `set` update payload for `onConflictDoUpdate`
 * Automatically maps schema changes and handles column conversions.
 * 
 * @param table The Drizzle table object (e.g., shipTemplates, users, items)
 * @param conflictKeys Keys that trigger the conflict (will be excluded from the update)
 */
export function syncColumnsOnConflict<T extends Table>(
  table: T,
  conflictKeys: (keyof T['_']['columns'])[]
) {
  // getTableColumns() handles the underlying structural metadata mapping natively
  const columns = getTableColumns(table);
  const updateSet: Record<string, any> = {};

  for (const columnName in columns) {
    // Automatically skip primary keys/uniques causing the conflict
    if (conflictKeys.includes(columnName as keyof T['_']['columns'])) {
      continue;
    }

    const dbColumnName = columns[columnName].name;
    // Map the JS property name to the raw SQL excluded counterpart
    updateSet[columnName] = sql.raw(`excluded.${dbColumnName}`);
  }

  return updateSet;
}

async function main() {
  // 1) Seed class slot rules. REMOVED
  
  //Okay, process needs to be changed. Seed equipment first, then ships.

  // 2) Seed a small ship template set.
  await Seed.seedEquipmentDatabase()
  await Seed.seedShipDatabase()

  // 3) Seed growth-cap domain tables.
  await Seed.seedShipGrowth()


  // 4) Seed a small equipment template set.
 // await Seed.seedEquipment()
  // 4.1) Seed equipment template stats
  //await Seed.seedEquipmentTemplateStats()
  // 4.2) Seed equipment upgrade costs with multi-resource combinations per level.
  //await Seed.seedEquipmentImprovement()
  // 4.3) Seed equipment into ship template slots
  //await Seed.seedShipTemplateEquipmentSlots()

  // 5) Seed Enemies
  await Seed.seedEnemyTemplates()
  await Seed.seedEnemyTemplateEquipmentSlots()
  await Seed.seedEnemyFleets()
  await Seed.seedHostileEncounters()

  // 5) Seed one player and baseline account state.
  await Seed.seedUsers()
  await Seed.seedUserSession()
  await Seed.seedPlayerBase()
  await Seed.seedPlayerAccountCaps()
  // 6) Seed baseline resources.
  await Seed.seedPlayerResources()


  // 7) Seed one roster row if player has none.
  await Seed.seedPlayerRoster()
  await Seed.seedPlayerEquipment()
  
  // 8) Seed one fleet if player has none.
  await Seed.seedFleet()



  // 9) Seed one expedition template and rewards.
  await Seed.seedExpedition()
  await Seed.seedPlayerExpedition()
  // 10.5) Seed world/stage graph content used by routing and progression.
  await Seed.seedWorld1()
  // 10.6) Seed player world progression
  await Seed.seedWorldProgression()


  // 11) Seed base-upgrade templates and costs.
  await Seed.seedBase()
  
  


  // 12) Seed quest cadence windows and baseline quest set.
  await Seed.seedQuests()
  // 12.1) Seed Quest Rewards
  await Seed.seedQuestRewards()
  // 13) Seed preset tables.
  await Seed.seedPresets()
  // 14) Seed repair runtime table.
  await Seed.seedPlayerRepairs()

  // 15) Seed player quest runtime tables.
  await Seed.seedPlayerQuest()

  // 16) Seed sortie runtime tables with one finalized sample.
  await Seed.seedPlayerActiveSortie()
  // 17) Seed audit table.
  await Seed.seedAudit()
  



  

  console.log("Seed completed successfully");
}

main()
  .catch((error) => {
    console.error("Seed failed", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    process.exit();
  });
