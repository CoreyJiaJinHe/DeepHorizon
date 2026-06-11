
import { syncColumnsOnConflict } from "./seed-index";
import {
    shipTemplates,
    shipTemplateEquipmentSlots,
    shipLevelExpThresholds,
    equipmentTemplates
} from "../schema";
import fs from 'fs';
import path from 'path';
import YAML from 'yaml';
import { db } from "../client"
import { eq, sql,InferInsertModel  } from "drizzle-orm"


export async function seedShip() {
    await db.insert(shipTemplates).values([
        {
            code: "fubuki_base",
            name: "Fubuki",
            description: "Starter destroyer template",
            rarity: 2,
            shipType: "destroyer",
            shipClass: "Fubuki",
            nationality: 'Japan',
            firepower: 12,
            torpedo: 24,
            aa: 10,
            armor: 9,
            hp: 15,
            evasion: 18,
            airplaneCount: 0,
            asw: 20,
            speed: "fast",
            los: 7,
            range: "short",
            luck: 10,
            capFirepower: 69,
            capTorpedo: 89,
            capAA: 59,
            capArmor: 49,
            capEvasion: 89,
            capASW: 79,
            capLOS: 49,
            capLuck: 49,
            totalFuel: 15,
            totalAmmo: 15,
            weight: 8,
            slotCount: 3,
        },
        {
            code: "akagi_base",
            name: "Akagi",
            description: "Starter carrier template",
            rarity: 4,
            shipType: "aircraft_carrier",
            shipClass: "Akagi",
            nationality: 'Japan',
            firepower: 0,
            torpedo: 0,
            aa: 28,
            armor: 32,
            hp: 44,
            evasion: 20,
            airplaneCount: 72,
            asw: 0,
            speed: "fast",
            los: 42,
            range: "long",
            luck: 12,
            capFirepower: 59,
            capTorpedo: 0,
            capAA: 119,
            capArmor: 89,
            capEvasion: 79,
            capASW: 0,
            capLOS: 99,
            capLuck: 69,
            totalFuel: 60,
            totalAmmo: 60,
            weight: 36,
            slotCount: 4,
        },
    ]).onConflictDoUpdate({
        target: shipTemplates.code,
        set: syncColumnsOnConflict(shipTemplates, ['code', 'id']),
    });

}

export async function seedShipTemplateEquipmentSlots() {
    const fubukiTemplate = await db.query.shipTemplates.findFirst({
        where: eq(shipTemplates.code, "fubuki_base")
    });
    const akagiTemplate = await db.query.shipTemplates.findFirst({
        where: eq(shipTemplates.code, "akagi_base")
    });

    // 2. Fetch the newly seeded default equipment templates
    const destroyerGun = await db.query.equipmentTemplates.findFirst({
        where: eq(equipmentTemplates.code, "wpn_dd_127mm_twin")
    });
    const basicFighter = await db.query.equipmentTemplates.findFirst({
        where: eq(equipmentTemplates.code, "wpn_ac_type0_fighter")
    });

    if (!fubukiTemplate || !akagiTemplate || !destroyerGun || !basicFighter) {
        throw new Error("Required baseline ship or equipment templates are missing for slot seeding.");
    }

    const templates = [fubukiTemplate, akagiTemplate];

    // 3. Build the payload, mapping specific gear to Slot 0
    const equipmentSlotsToInsert = templates.flatMap((template) =>
        Array.from({ length: template.slotCount }, (_, index) => {
            let defaultEquipmentId: number | null = null;

            // Fubuki gets the Twin Gun in slot 0
            if (template.code === "fubuki_base" && index === 0) {
                defaultEquipmentId = destroyerGun.id;
            }
            // Akagi gets the Fighter in slot 0
            else if (template.code === "akagi_base" && index === 0) {
                defaultEquipmentId = basicFighter.id;
            }

            return {
                shipTemplateId: template.id,
                slotIndex: index,
                defaultEquipmentTemplateId: defaultEquipmentId, // Pass the foreign key here!
            };
        })
    );

    await db.insert(shipTemplateEquipmentSlots)
        .values(equipmentSlotsToInsert)
        .onConflictDoUpdate({
            target: [shipTemplateEquipmentSlots.shipTemplateId, shipTemplateEquipmentSlots.slotIndex],
            // Update the equipment if the slot relationship already exists
            set: {
                defaultEquipmentTemplateId: sql`EXCLUDED.default_equipment_template_id`
            },
        });
}

export async function seedShipGrowth() {
    const expRows: Array<{ level: number; requiredExpToNext: bigint; totalExpToReach: bigint }> = [];
    let cumulativeExp = 0n;
    
    for (let level = 1; level <= 150; level += 1) {
        const required = level === 150 ? 0n : BigInt(100 + (level * 20));
        expRows.push({ level, requiredExpToNext: required, totalExpToReach: cumulativeExp });
        cumulativeExp += required;
    }
    await db
        .insert(shipLevelExpThresholds)
        .values(expRows)
        .onConflictDoUpdate({
            // 1. Target must be the unique identifier/primary key
            target: [shipLevelExpThresholds.level], 
            // 2. Pass the dynamic object directly to 'set'
            set: syncColumnsOnConflict(shipLevelExpThresholds, ['level', 'createdAt']) 
        });
}




export async function seedShipFromJSON(){
    // 1. Build the path to your new .json data file
    const filePath = path.join(__dirname, 'ships-aircraft-carrier.json');
    const fileContent = fs.readFileSync(filePath, 'utf8');
    
    // 2. Parse natively using JSON.parse and apply Drizzle type rules
    const parsedData = JSON.parse(fileContent) as InferInsertModel<typeof shipTemplates>[];

    console.log(`⚓ Loading ${parsedData.length} ship templates from JSON...`);

    // 3. Batch insert into your shipTemplates table using your conflict utilities
    await db
        .insert(shipTemplates)
        .values(parsedData)
        .onConflictDoUpdate({
            target: shipTemplates.code,
            set: syncColumnsOnConflict(shipTemplates, ['code', 'id']),
        });
        
    console.log('✅ Ship templates successfully synchronized from JSON!');
}

//Yaml loading seed functions
export async function seedShipFromYAML() {
    // 1. Build path to the yaml file
    const filePath = path.join(__dirname, 'ships-aircraft-carrier.yaml');
    const fileContent = fs.readFileSync(filePath, 'utf8');
    
    // 2. Parse and apply strong type boundaries from Drizzle
    const parsedData = YAML.parse(fileContent) as InferInsertModel<typeof shipTemplates>[];

    console.log(`⚓ Loading ${parsedData.length} ship templates from YAML...`);

    // 3. Batch insert using your conflict handling rules
    await db
        .insert(shipTemplates)
        .values(parsedData)
        .onConflictDoUpdate({
            target: shipTemplates.code,
            set: syncColumnsOnConflict(shipTemplates, ['code', 'id']),
        });
        
    console.log('✅ Ship templates successfully synchronized!');
}


// /**
//  * FUTURE IMPLEMENTATION ARCHITECTURE: AUTOMATED MODULE SEEDING
//  * 
//  * WHY THIS WAS DESIGNED:
//  * To completely decoupling game data scaling from code adjustments. As the game expands 
//  * to thousands of templates (e.g., ships-cruisers.yaml, ships-battleships.yaml), this 
//  * utility dynamically loads them without needing structural code modifications.
//  * 
//  * DEPLOYMENT INSTRUCTIONS:
//  * 1. Move all ship target YAML datasets into a unified sub-directory (e.g., /data).
//  * 2. Replace the hardcoded `seedShip()` invocation inside your master `main.ts` script 
//  *    with an invocation of `futureAutoSeedAllShips()`.
//  * 3. Keep the "ships-" prefix nomenclature constraints intact for automatic detection.
//  */
// export async function futureAutoSeedAllShips() {
//   // Target folder where modular game datasets will live
//   const seedsDirectory = path.join(__dirname, 'data');

//   // Verify directory existence to prevent execution crashes
//   if (!fs.existsSync(seedsDirectory)) {
//     console.warn(`⚠️ Auto-seeder failed: Directory not found at [${seedsDirectory}]`);
//     return;
//   }

//   // 1. SCAN: Gather files matching prefix/suffix criteria
//   const files = fs.readdirSync(seedsDirectory);
//   const targetShipFiles = files.filter(
//     (file) => file.startsWith('ships-') && file.endsWith('.yaml')
//   );

//   console.log(`🔍 Auto-Seeder: Found ${targetShipFiles.length} dataset modules...`);

//   // 2. LOOP & BATCH: Process each dataset dynamically inside an isolated iteration loop
//   for (const file of targetShipFiles) {
//     const filePath = path.join(seedsDirectory, file);
//     const fileContent = fs.readFileSync(filePath, 'utf8');
    
//     // Parse individual text files cleanly into strict TypeScript shapes
//     const batchData = YAML.parse(fileContent) as InferInsertModel<typeof shipTemplates>[];

//     if (!batchData || batchData.length === 0) {
//       console.log(`⏩ Skipping empty data block in: [${file}]`);
//       continue;
//     }

//     console.log(`⚓ Streaming ${batchData.length} records into DB from file: [${file}]`);

//     // 3. UPSERT EXECUTION: Safely seed or update data fields
//     await db
//       .insert(shipTemplates)
//       .values(batchData)
//       .onConflictDoUpdate({
//         target: shipTemplates.code,
//         set: syncColumnsOnConflict(shipTemplates, ['code', 'id']),
//       });
//   }

//   console.log('✅ Automated batch processing execution sequence finalized.');
// }