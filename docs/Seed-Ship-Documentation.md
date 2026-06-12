Technical Documentation: Data Aggregation Pipeline
Architecture Overview
The system relies on a Hierarchical Single-File Ingestion Pattern. The database requires flat, completely independent rows for every ship variant to run fast queries, filters, and relationship constraints. However, managing data row-by-row in JSON creates massive maintenance overhead.

To solve this, our transformer acts as an intermediate compiler layer. It reads a nested tree structure, propagates base metrics downward, injects conditional variance modifications, and flattens the hierarchy into sequential model profiles satisfying Drizzle ORM.

Processing Matrix
When an entry is parsed from the source ledger, the compiler forks along two logical execution tracks:

Track A: Lone-Wolf Ingestion (No Variants)
If the node lacks a variants array array or the array is empty, the root element represents the actual vessel. The compiler copies the root naming data and metrics to compile exactly one database row.

Track B: Class-Sister Ingestion (Populated Variants)
If a variants array is detected, the root container acts strictly as a shared class baseline template. The engine ignores the root row itself and loops through the variants. For each sister ship, it clones the base class metrics, applies individual name modifications, and explicitly overlays any specific statistical overrides (such as localized upgrades, variable displacement, or unique historical luck metrics) before writing the dataset array.

1. The Unified Structure Blueprint (ships-unified.json)
This single file allows you to structure individual lone-wolf vessels or complex multi-vessel classes side-by-side cleanly.
[
  {
    "shipClass": "Shimakaze",
    "name": "Shimakaze",
    "shipType": "destroyer",
    "nationality": "Japan",
    "launchYear": 1942,
    "rarity": 4,
    "slotCount": 3,
    "speed": "fastest",
    "range": "short",
    "totalFuel": 20,
    "totalAmmo": 30,
    "weight": 12,
    "hp": 22, "firepower": 17, "torpedo": 54, "aa": 14, "armor": 11, "evasion": 42, "asw": 22, "los": 9, "luck": 15,
    "capFirepower": 75, "capTorpedo": 119, "capAA": 62, "capArmor": 54, "capEvasion": 109, "capASW": 82, "capLOS": 54, "capLuck": 69
  },
  {
    "shipClass": "Fletcher",
    "shipType": "destroyer",
    "nationality": "United States",
    "launchYear": 1942,
    "rarity": 3,
    "slotCount": 3,
    "speed": "fast",
    "range": "short",
    "totalFuel": 15,
    "totalAmmo": 20,
    "weight": 8,
    "hp": 17, "firepower": 14, "torpedo": 28, "aa": 15, "armor": 10, "evasion": 22, "asw": 24, "los": 8, "luck": 12,
    "capFirepower": 72, "capTorpedo": 92, "capAA": 64, "capArmor": 52, "capEvasion": 92, "capASW": 84, "capLOS": 52, "capLuck": 59,
    "variants": [
      { "name": "Fletcher", "launchYear": 1942 },
      { "name": "Radford", "launchYear": 1942 },
      { 
        "name": "Johnston", 
        "launchYear": 1943, 
        "luck": 40, 
        "capLuck": 89,
        "rarity": 4
      },
      { "name": "Hoel", "launchYear": 1943 }
    ]
  }
]

2. The Isolated Compiler Mapping Script (ship-transformers.ts)
This decoupled engine layer declares explicit types for your incoming JSON records, protecting your pipeline from typing drift, while evaluating structural overrides on the fly.

import { type InferInsertModel } from "drizzle-orm";
import { shipTemplates } from "./schema"; // Adjust destination relative to your project layout

// 1. Contract enforcing exactly what can be typed into the master ledger file
export interface UnifiedJsonClass {
    shipClass: string;
    shipType: "coastal" | "destroyer" | "light_cruiser" | "heavy_cruiser" | "aircraft_carrier" | "battleship" | "auxiliary";
    nationality: "Japan" | "United States" | "France" | "Russia" | "Germany" | "United Kingdoms" | "Canada" | "Italy" | "Australia";
    launchYear: number;
    rarity: number;
    slotCount: number;
    speed: "fastest" | "fast" | "slow" | "slowest";
    range: "short" | "medium" | "long" | "very_long";
    totalFuel: number;
    totalAmmo: number;
    weight: number;
    
    // Base Metrics
    hp: number; firepower: number; torpedo: number; aa: number; armor: number; evasion: number; asw: number; los: number; luck: number;
    // Progression Metrics
    capFirepower: number; capTorpedo: number; capAA: number; capArmor: number; capEvasion: number; capASW: number; capLOS: number; capLuck: number;
    
    // System definitions for structural sister vessel inheritance paths
    name?: string; // Optional at root level if the node relies entirely on variant generation
    variants?: Partial<UnifiedJsonClass> & { name: string; launchYear: number }[];
}

/**
 * Parses and expands a nested game-balance JSON schema down into 
 * completely independent, flat database records for mass ingestion.
 */
export function flattenUnifiedJsonToModels(classesList: UnifiedJsonClass[]): InferInsertModel<typeof shipTemplates>[] {
    const recordsToInsert: InferInsertModel<typeof shipTemplates>[] = [];

    for (const node of classesList) {
        // Track A: Lone-Wolf Evaluation Rule
        if (!node.variants || node.variants.length === 0) {
            const shipName = node.name ?? node.shipClass;
            recordsToInsert.push(compileRow(shipName, node.launchYear, node));
            continue;
        }

        // Track B: Class Variant Generation Rule with Statistical Inheritance
        for (const variant of node.variants) {
            // Merge root class attributes with granular sister vessel overrides
            const combinedData: UnifiedJsonClass = {
                ...node,
                ...variant,
                // Force nested data primitives to roll back cleanly onto class fallbacks if left undefined
                nationality: variant.nationality ?? node.nationality,
                rarity: variant.rarity ?? node.rarity,
                slotCount: variant.slotCount ?? node.slotCount,
                speed: variant.speed ?? node.speed,
                range: variant.range ?? node.range,
                totalFuel: variant.totalFuel ?? node.totalFuel,
                totalAmmo: variant.totalAmmo ?? node.totalAmmo,
                weight: variant.weight ?? node.weight,
            };

            recordsToInsert.push(compileRow(variant.name, variant.launchYear, combinedData));
        }
    }

    return recordsToInsert;
}

// Low-level record compiler translating game mechanics format directly to Drizzle entities
function compileRow(name: string, year: number, data: Omit<UnifiedJsonClass, 'variants'>): InferInsertModel<typeof shipTemplates> {
    const slugName = name.toLowerCase().replace(/[\s-]/g, "_");
    const slugNation = data.nationality.toLowerCase().replace(/[\s-]/g, "_");

    return {
        templateType: "friendly",
        // System tracking code generation standardizes across all paths safely
        code: `${slugNation}_${slugName}_${year}_base`,
        name: name,
        launchYear: year,
        nationality: data.nationality,
        shipClass: data.shipClass,
        shipType: data.shipType,
        rarity: data.rarity,
        slotCount: data.slotCount,
        speed: data.speed,
        range: data.range,
        totalFuel: data.totalFuel,
        totalAmmo: data.totalAmmo,
        weight: data.weight,
        description: `The historical ${data.shipClass}-class ${data.shipType}, ${name}.`,

        hp: data.hp,
        firepower: data.firepower,
        torpedo: data.torpedo,
        aa: data.aa,
        armor: data.armor,
        evasion: data.evasion,
        asw: data.asw,
        los: data.los,
        luck: data.luck,
        airplaneCount: data.shipType === "aircraft_carrier" ? 60 : 0,

        capFirepower: data.capFirepower,
        capTorpedo: data.capTorpedo,
        capAA: data.capAA,
        capArmor: data.capArmor,
        capEvasion: data.capEvasion,
        capASW: data.capASW,
        capLOS: data.capLOS,
        capLuck: data.capLuck,
    };
}

3. The Rebuilt Seeding Interface (seed-ship.ts)
This function executes your operational I/O. It reads your unified database config, triggers the compression parser mapping layers, and cleanly streams the expanded parameters out to your conflict protection parameters.

import * as fs from 'fs';
import * as path from 'path';
import { shipTemplates } from './schema';
import { db } from './db';
import { flattenUnifiedJsonToModels, type UnifiedJsonClass } from './ship-transformers';

export async function seedShipFromJSON() {
    // 1. Locate the single source of truth balance ledger file
    const filePath = path.join(__dirname, 'ships-unified.json');
    const fileContent = fs.readFileSync(filePath, 'utf8');
    
    // 2. Safely capture data as our unified interface tree configuration array
    const masterJsonList = JSON.parse(fileContent) as UnifiedJsonClass[];

    console.log(`⚓ Processing game metrics registry...`);

    // 3. Flatten structural classes and variant variations down into direct engine values
    const parsedData = flattenUnifiedJsonToModels(masterJsonList);

    console.log(`🚀 Bulk synchronizing ${parsedData.length} active database tracking models...`);

    // 4. Batch push objects out to database engine using your exact conflict utilities
    await db
        .insert(shipTemplates)
        .values(parsedData)
        .onConflictDoUpdate({
            target: shipTemplates.code,
            set: syncColumnsOnConflict(shipTemplates, ['code', 'id']),
        });
        
    console.log('✅ Balance ledger and mass ship variants successfully synchronized!');
}