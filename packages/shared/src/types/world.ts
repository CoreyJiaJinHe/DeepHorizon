export const WORLD_NODE_TYPES = ["normal", "start", "routing", "resource-gain", "resource-lost", "boss", "dead_end"] as const;
export type WorldNodeType = typeof WORLD_NODE_TYPES[number];

export const WORLD_STAGE_TYPES=["normal","monthly","event"] as const;
export type WorldStageType = typeof WORLD_STAGE_TYPES[number];

export const WORLD_ROUTE_CONDITION_TYPES =['composition','line_of_sight','stat_requirement','item_requirement'] as const;

export interface MapNode {
  id: string;
  nodeCode: string;
  nodeType: WorldNodeType;
  routeMode?: 'auto' | 'manual';
  encounterPool?: string | null;
  nodeIndex: number;
  isStart?: boolean;
  x: number;
  y: number;
}

export interface MapBridge {
  from: string;
  to: string;
  condition?: string | null;
}

export interface WorldStageData {
  id: number;
  name: string;
  description?: string;
  stageType: WorldStageType;
  clearsRequired: number;
  hasBossHealthBar: boolean;
  nodeCount?: number;
  nodes: MapNode[];
  bridges: MapBridge[];
}


export interface WorldTemplateData {
  id: number;
  name: string;
  description?: string;
  stages: WorldStageData[];
}