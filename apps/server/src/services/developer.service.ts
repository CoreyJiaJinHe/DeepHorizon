
import {
    shipTypeEnum,
    shipNationalityEnum,
    shipSpeedEnum,
    shipRangeEnum,
    equipmentTagEnum,
    equipmentTemplates,
    resourceTypes,
    shipTemplates,
    shipTemplateEquipmentSlots
} from '../db/schema';
import { db } from '../db/client'; // Adjust path to your drizzle client

import fs from 'fs/promises';
import path from 'path';
import { UnifiedJsonClass } from '../db/init-seed/seed-ship';

export async function getMetaData() {
    const shipTypes = (shipTypeEnum as any).enumValues || [];
    const nationalities = (shipNationalityEnum as any).enumValues || [];
    const speeds = (shipSpeedEnum as any).enumValues || [];
    const ranges = (shipRangeEnum as any).enumValues || [];
    const equipmentTypes = (equipmentTagEnum as any).enumValues || [];
    const rawTemplates = await db.select({
        code: equipmentTemplates.code
    }).from(equipmentTemplates);
    const resourceValues = (resourceTypes as any).enumValues || [];

    // Extract the direct weapon codes array safely
    const availableTemplates = rawTemplates.map(item => item.code);
    return {
        shipTypes,
        nationalities,
        speeds,
        ranges,
        equipmentTypes,
        equipmentTemplates: availableTemplates,
        resourceTypes: resourceValues
    };
}

export async function appendShipJsonSeed(formData: any): Promise<{ success: boolean; filePath: string }> {
    const envPath = process.env.SHIP_DATA_PATH;
    if (!envPath) {
        throw new Error('Missing target execution environment key: SHIP_DATA_PATH');
    }

    // 1. Structure the flat frontend form object into your rigorous UnifiedJsonClass contract shape
    const unifiedClassPayload: UnifiedJsonClass = {
        shipClass: formData.shipClass,
        shipType: formData.shipType,
        nationality: formData.nationality,
        launchYear: Number(formData.launchYear),
        rarity: Number(formData.rarity),
        slotCount: Number(formData.slotCount),
        speed: formData.speed,
        range: formData.range,
        totalFuel: Number(formData.totalFuel),
        totalAmmo: Number(formData.totalAmmo),
        weight: Number(formData.weight),
        airplaneCount: Number(formData.airplaneCount),

        // Core stats block mapping
        hp: Number(formData.hp),
        firepower: Number(formData.firepower),
        torpedo: Number(formData.torpedo),
        aa: Number(formData.aa),
        armor: Number(formData.armor),
        evasion: Number(formData.evasion),
        asw: Number(formData.asw),
        los: Number(formData.los),
        luck: Number(formData.luck),

        capFirepower: Number(formData.capFirepower),
        capTorpedo: Number(formData.capTorpedo),
        capAA: Number(formData.capAA),
        capArmor: Number(formData.capArmor),
        capEvasion: Number(formData.capEvasion),
        capASW: Number(formData.capASW),
        capLOS: Number(formData.capLOS),
        capLuck: Number(formData.capLuck),

        allowedEquipmentTypes: formData.allowedEquipmentTypes || [],

        // Ensure slot assignments filter explicitly to match current slot count constraints
        defaultEquipmentSlots: (formData.defaultEquipmentSlots || [])
            .filter((slot: any) => slot.slotIndex < Number(formData.slotCount))
            .map((slot: any) => ({
                slotIndex: Number(slot.slotIndex),
                equipmentCode: slot.equipmentCode
            })),

        // Reconstruct clean progression steps if built dynamically inside form workflows
        tiers: (formData.tiers || []).map((t: any) => ({
            tierIndex: Number(t.tierIndex),
            suffix: t.suffix || "",
            launchYearFallback: Number(t.launchYearFallback || formData.launchYear),
            requiredShipLevel: t.requiredShipLevel ? Number(t.requiredShipLevel) : undefined,
            statOverrides: t.statOverrides || {}
        })),

        variants: (formData.variants || []).map((v: any) => ({
            name: v.name,
            launchYear: Number(v.launchYear),
            statOverrides: v.statOverrides || {}
        }))
    };

    // 2. Resolve safe target paths using your design layout configuration parameters
    const targetFolder = path.resolve(envPath);
    const safeFileName = `${formData.shipClass.toLowerCase().replace(/[\s-]/g, '_')}_generation.json`;
    const targetFilePath = path.join(targetFolder, safeFileName);

    let outputCollection: UnifiedJsonClass[] = [];

    try {
        // If file already exists, maintain file-group architecture by appending inside it
        const fileContent = await fs.readFile(targetFilePath, 'utf8');
        outputCollection = JSON.parse(fileContent);
    } catch {
        // Falls back seamlessly to clean instance container initialization if file is missing
        outputCollection = [];
    }

    outputCollection.push(unifiedClassPayload);

    // 3. Commit beautiful human-readable JSON onto your drive storage block
    await fs.writeFile(targetFilePath, JSON.stringify(outputCollection, null, 4), 'utf8');

    return {
        success: true,
        filePath: targetFilePath
    };
}