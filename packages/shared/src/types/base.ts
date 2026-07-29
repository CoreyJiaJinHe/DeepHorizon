
export const FACILITY_TYPE_KEY = [
    "armoury",        // Controls equipment storage capacity
    "dockyard",       // Controls shipgirl repair/healing slots
    "hq",             // Controls active fleet capacity, shipgirl limits
    "refinery",       // Controls passive resource regeneration
    "rare_earth_refinery", //Controls passive rare earth resource regeneration.
    //Gatekeeper facility for the modern era
    "warehouse",      // Controls resource caps
    "dispatch_hub",      // Controls expedition auto-rerun duration limits (NEW)
    "shipyard",
    "recreation" // Controls morale regen and maximum
] as const;

export type FacilityTypeKey= typeof FACILITY_TYPE_KEY[number];