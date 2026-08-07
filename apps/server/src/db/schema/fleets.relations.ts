import { relations } from "drizzle-orm";
import { fleets, fleetMembers } from "./fleets";
import { rosterEntries } from "./roster";

export const fleetsRelations = relations(fleets, ({ many }) => ({
  members: many(fleetMembers),
}));

export const fleetMembersRelations = relations(fleetMembers, ({ one }) => ({
  fleet: one(fleets, {
    fields: [fleetMembers.fleetId],
    references: [fleets.id],
  }),
  rosterEntry: one(rosterEntries, {
    fields: [fleetMembers.rosterEntryId],
    references: [rosterEntries.id],
  }),
}));
