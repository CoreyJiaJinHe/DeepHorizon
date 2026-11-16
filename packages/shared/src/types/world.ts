export const WORLD_NODE_TYPES = ['normal', 'start', 'routing', 'resource', 'boss', 'dead_end'] as const;
export type WorldNodeType = typeof WORLD_NODE_TYPES[number];