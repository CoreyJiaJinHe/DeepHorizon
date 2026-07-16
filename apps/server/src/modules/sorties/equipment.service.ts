import { db } from "../../db/client";
import { equipmentTemplates, playerEquipment, rosterEntries, shipTemplates, equipmentTagEnum
    ,shipEquipmentRestrictions
} from "../../db/schema";

import { eq, and, or, isNull } from "drizzle-orm";

export async function equipItem(userId: number, rosterEntryId: number, playerEquipmentId: number, slotIndex: number) {    
    // 1. Destructure the joined tables out of the query result
    const [result] = await db.select()
        .from(rosterEntries)
        .innerJoin(shipTemplates, eq(rosterEntries.shipTemplateCode, shipTemplates.code))
        .where(
            and(
                eq(rosterEntries.id, rosterEntryId),
                eq(rosterEntries.userId, userId) // Security Fix: Enforce ownership!
            )
        );

    if (!result) throw new Error("Roster entry not found.");
    
    // Alias them for readability
    const unitRoster = result.roster_entries;
    const unitTemplate = result.ship_templates;

    const [gearResult] = await db.select()
        .from(playerEquipment)
        .innerJoin(equipmentTemplates, eq(playerEquipment.equipmentTemplateCode, equipmentTemplates.code))
        .where(
            and(
                eq(playerEquipment.id, playerEquipmentId),
                eq(playerEquipment.userId, userId) // Security Fix: Enforce ownership!
            )
        );
        
    if (!gearResult) throw new Error("Equipment not found.");
    
    const gearTemplate = gearResult.equipment_templates;

    // 2. Perform faction gear restrictions using the aligned schema values
    const isUnitAbyssal = unitTemplate.templateType === 'abyssal_unit'; // or 'abyssal_unit' depending on your enum
    const isGearAbyssal = gearTemplate.isAbyssalGear;

    if (isUnitAbyssal && !isGearAbyssal) {
        throw new Error("Captured bosses can only equip hostile-faction equipment.");
    }
    
    if (!isUnitAbyssal && isGearAbyssal) {
        throw new Error("Friendly units cannot equip hostile-faction equipment.");
    }

    // 🌟 3. Execute the Unified Era, Caliber, and Custom Slot Allowlist Validations
    const validation = await verifyEquipmentDeployment({
        shipTemplateCode: unitTemplate.code,
        shipType: unitTemplate.shipType as any, // Casted safely to match our valid validation bounds
        shipLaunchYear: unitTemplate.launchYear ?? 1900,
        equipmentType: gearTemplate.type,
        equipmentServiceYear: gearTemplate.serviceYear,
        targetSlotIndex: slotIndex
    });

    if (!validation.allowed) {
        throw new Error(`[INVALID LAYOUT ALTERATION]: ${validation.reason}`);
    }

    // Proceed with assignment...
}


// Inside your combat or stat calculation engine
function calculateCurrentStat(baseStat: number, currentUpgradeLevel: number): number {
    const PERCENT_PER_LEVEL = 0.04; // 4% per level
    return baseStat * (1 + (currentUpgradeLevel * PERCENT_PER_LEVEL));
}

export interface EquipValidationRequest {
    shipTemplateCode: string; // 🌟 Track variant id to enable custom explicit hull overrides
    shipType: "coastal" | "destroyer" | "light_cruiser" | "heavy_cruiser" | "aircraft_carrier" | "battleship" | "auxiliary" | "submarine"; // 🌟 Added submarine bound
    shipLaunchYear: number;
    equipmentType: typeof equipmentTagEnum.enumValues[number];
    equipmentServiceYear: number;
    targetSlotIndex: number; // 🌟 Track individual target slots
}


export async function verifyEquipmentDeployment(req: EquipValidationRequest): Promise<{ allowed: boolean; reason?: string }> {
    
    // --- RULE A: CHRONOLOGICAL ERA BOUNDARY CHECK ---
    // Prevents older ship generations from using highly advanced hardware variants
    const TECH_ERA_THRESHOLD_YEARS = 20;
    
    if (req.equipmentServiceYear > (req.shipLaunchYear + TECH_ERA_THRESHOLD_YEARS)) {
        return {
            allowed: false,
            reason: `Generation Gap Out of Bounds: This hull framework (${req.shipLaunchYear}) cannot support systems designed in ${req.equipmentServiceYear}.`
        };
    }

    // --- RULE B: CALIBER SPECIFIC WEIGHT VERIFICATIONS ---
    // Protects hull weight capacities from invalid gear sizes
    
    // 1. Destroyers cannot mount cruiser or capital batteries
    if (req.shipType === "destroyer") {
        if (req.equipmentType === "main_gun_medium" || req.equipmentType === "main_gun_large") {
            return { allowed: false, reason: "Structural Constraint: Destroyer hulls cannot support Medium or Large main artillery mountings." };
        }
    }

    // 2. Cruisers are blocked from mounting dreadnought/battleship calibers
    if (req.shipType === "light_cruiser" || req.shipType === "heavy_cruiser") {
        if (req.equipmentType === "main_gun_large") {
            return { allowed: false, reason: "Stability Limit: Cruiser deck frames cannot withstand the structural recoil of Large capital weaponry." };
        }
    }

    // 3. Coastal defense and Auxiliaries can only equip light small weapons
    if (req.shipType === "coastal" || req.shipType === "auxiliary") {
        const structuralAllowlist = ["main_gun_small", "secondary_gun_small", "auxiliary", "drum", "special"];
        if (!structuralAllowlist.includes(req.equipmentType)) {
            return { allowed: false, reason: "Displacement Cap: Support or coastal hulls can only accommodate Small hardware classes." };
        }
    }

    // --- RULE C: 🌟 CUSTOM ALLOWLIST MATRIX VERIFICATIONS ---
    // Pulls explicit configurations from DB to check if this equipment tag is blocked or allowed
    const lookupRules = await db.select()
        .from(shipEquipmentRestrictions)
        .where(
            and(
                // Matches explicit item template variations OR global weight class type mappings
                or(
                    eq(shipEquipmentRestrictions.shipTemplateCode, req.shipTemplateCode),
                    eq(shipEquipmentRestrictions.shipType, req.shipType)
                ),
                // Evaluates if structural restriction applies globally to all slots (null) or a specific target index
                or(
                    eq(shipEquipmentRestrictions.slotIndex, req.targetSlotIndex),
                    isNull(shipEquipmentRestrictions.slotIndex)
                )
            )
        );

    // If an asset class has rules specified in the database, it becomes an enforced Allowlist.
    if (lookupRules.length > 0) {
        const isExplicitlyPermitted = lookupRules.some(rule => rule.allowedEquipmentType === req.equipmentType);
        
        if (!isExplicitlyPermitted) {
            return {
                allowed: false,
                reason: `Deployment Denied: Equipment type [${req.equipmentType}] is unauthorized on this hull variant (${req.shipType}) or target slot assignment.`
            };
        }
    }

    return { allowed: true };
}