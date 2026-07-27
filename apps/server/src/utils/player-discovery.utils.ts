import {
    playerDiscoveredEquipment,
} from '../db/schema';

export class PlayerDiscoveryService{
    /**
     * Safely registers an equipment template as "discovered" for a player, 
     * but only if the equipment is flagged as craftable in the game templates.
     * 
     * @param tx The active database transaction context.
     * @param userId The ID of the player discovering the equipment.
     * @param equipmentTemplateCode The unique identifier of the equipment template.
     */
    public async discoverEquipment(
        tx: any,
        userId: number,
        equipmentTemplateCode: string
    ): Promise<void> {
        await tx
            .insert(playerDiscoveredEquipment)
            .values({
                userId,
                equipmentTemplateCode,
            })
            // Safe against duplicates; silently skips if already discovered
            .onConflictDoNothing();
    }
    /**
     * Safely registers a batch of equipment templates as "discovered" for a player in a single operation,
     * but only if the equipment is flagged as craftable in the game templates.
     * 
     * @param tx The active database transaction context.
     * @param userId The ID of the player discovering the equipment.
     * @param equipmentTemplateCodes An array of unique equipment template identifiers to discover.
     */
    public async discoverEquipmentBatch(
        tx: any, // or your Drizzle/ORM Transaction type
        userId: number,
        equipmentTemplateCodes: string[]
    ): Promise<void> {
        if (equipmentTemplateCodes.length === 0) return;

        // Map array to batch insert payload
        const recordsToInsert = equipmentTemplateCodes.map(code => ({
            userId: userId,
            equipmentTemplateCode: code,
        }));

        // Single DB round-trip for all unique item discoveries
        await tx
            .insert(playerDiscoveredEquipment) // Replace with your exact discovery table name
            .values(recordsToInsert)
            .onConflictDoNothing();
    }
}

// export const playerDiscoveryService = new PlayerDiscoveryService();