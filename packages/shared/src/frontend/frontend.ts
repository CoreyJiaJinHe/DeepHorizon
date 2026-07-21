import { z } from "zod";

export const healthResponseSchema = z.object({
  ok: z.literal(true),
  service: z.string(),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;

export const fleetPlaceholderSchema = z.object({
  id: z.string(),
  name: z.string(),
  shipCount: z.number().int().nonnegative(),
  status: z.enum(["idle", "sortie", "expedition"]),
});

export const fleetPlaceholderListSchema = z.object({
  fleets: z.array(fleetPlaceholderSchema),
});

export type FleetPlaceholder = z.infer<typeof fleetPlaceholderSchema>;
export type FleetPlaceholderList = z.infer<typeof fleetPlaceholderListSchema>;


