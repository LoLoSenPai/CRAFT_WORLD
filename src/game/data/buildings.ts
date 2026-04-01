import { ResourceType } from "./resources";

export enum BuildingState {
  IDLE = "IDLE",
  PRODUCING = "PRODUCING",
  CLAIM_READY = "CLAIM_READY",
  DISABLED = "DISABLED",
  LOCKED = "LOCKED",
  UPGRADE_READY = "UPGRADE_READY",
}

export interface BuildingDef {
  id: string;
  name: string;
  atlasKey: string;
  framePrefix: string;
  frameCount: number;
  animFps: number;
  resourceType: ResourceType;
  type: "producer" | "storage";
  /** Frame index to use for "ruin/locked" appearance (if this building has one) */
  ruinFrame?: number;
  baseCapacity?: number;
}

export const BuildingDefs: Record<string, BuildingDef> = {
  earth: {
    id: "earth",
    name: "Earth Digger",
    atlasKey: "bld_earth",
    framePrefix: "earth",
    frameCount: 2,
    animFps: 0, // no animation, static
    resourceType: ResourceType.Earth,
    type: "producer",
    ruinFrame: 0, // earth_0 is the small destroyed version
  },
  stone: {
    id: "stone",
    name: "Stone Quarry",
    atlasKey: "bld_stone",
    framePrefix: "stone",
    frameCount: 7,
    animFps: 6,
    resourceType: ResourceType.Stone,
    type: "producer",
  },
  clay: {
    id: "clay",
    name: "Clay Pit",
    atlasKey: "bld_clay",
    framePrefix: "clay",
    frameCount: 8,
    animFps: 6,
    resourceType: ResourceType.Clay,
    type: "producer",
    ruinFrame: 3,
  },
  copper: {
    id: "copper",
    name: "Copper Mine",
    atlasKey: "bld_copper",
    framePrefix: "copper",
    frameCount: 10,
    animFps: 6,
    resourceType: ResourceType.Copper,
    type: "producer",
    ruinFrame: 1,
  },
  energy: {
    id: "energy",
    name: "Energy Plant",
    atlasKey: "bld_energy",
    framePrefix: "energy",
    frameCount: 10,
    animFps: 8,
    resourceType: ResourceType.Energy,
    type: "producer",
  },
  storage: {
    id: "storage",
    name: "Storage",
    atlasKey: "bld_storage",
    framePrefix: "storage",
    frameCount: 1,
    animFps: 0,
    resourceType: ResourceType.Stone,
    type: "storage",
    baseCapacity: 500,
  },
};

// ─── Tier layout ───────────────────────────────────────────────────
export interface TierSlot {
  x: number;
  y: number;
  buildingId: string;
}

export interface TierDef {
  tier: number;
  storage: { x: number; y: number };
  producers: TierSlot[];
  /** Which building type this tier produces */
  producerType: string;
}

export const Tiers: TierDef[] = [
  {
    tier: 0,
    storage: { x: 195, y: 820 },
    producers: [{ x: 195, y: 1000, buildingId: "earth" }],
    producerType: "earth",
  },
  {
    tier: 1,
    storage: { x: 195, y: 540 },
    producers: [
      { x: 80, y: 695, buildingId: "clay" },
      { x: 195, y: 695, buildingId: "clay" },
      { x: 310, y: 695, buildingId: "clay" },
    ],
    producerType: "clay",
  },
  {
    tier: 2,
    storage: { x: 195, y: 280 },
    producers: [
      { x: 130, y: 440, buildingId: "stone" },
      { x: 260, y: 440, buildingId: "stone" },
    ],
    producerType: "stone",
  },
];

// ─── Conduit segments per tier ─────────────────────────────────────
export interface ConduitSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/** Build waypoints from a producer up to a storage for resource transfer */
export function getTransferWaypoints(
  source: { x: number; y: number },
  target: { x: number; y: number },
  tier: number,
): { x: number; y: number }[] {
  if (tier === 0) {
    return [
      { x: source.x, y: source.y - 60 },
      { x: target.x, y: target.y - 25 },
    ];
  }
  if (tier === 1) {
    const barY = 635;
    return [
      { x: source.x, y: source.y - 50 },
      { x: source.x, y: barY },
      { x: 195, y: barY },
      { x: 195, y: target.y - 25 },
    ];
  }
  if (tier === 2) {
    const barY = 380;
    return [
      { x: source.x, y: source.y - 50 },
      { x: source.x, y: barY },
      { x: 195, y: barY },
      { x: 195, y: target.y - 25 },
    ];
  }
  return [
    { x: source.x, y: source.y - 50 },
    { x: target.x, y: target.y - 25 },
  ];
}

/** Conduit pipe segments drawn for each tier */
export function getTierConduit(tier: number): ConduitSegment[] {
  if (tier === 0) {
    return [{ x1: 195, y1: 945, x2: 195, y2: 820 }];
  }
  if (tier === 1) {
    return [
      // Trunk from tier0 storage up to split
      { x1: 195, y1: 795, x2: 195, y2: 735 },
      // Horizontal split bar
      { x1: 80, y1: 735, x2: 310, y2: 735 },
      // Down stubs to buildings
      { x1: 80, y1: 735, x2: 80, y2: 695 },
      { x1: 195, y1: 735, x2: 195, y2: 695 },
      { x1: 310, y1: 735, x2: 310, y2: 695 },
      // Up stubs from buildings to merge bar
      { x1: 80, y1: 650, x2: 80, y2: 635 },
      { x1: 195, y1: 650, x2: 195, y2: 635 },
      { x1: 310, y1: 650, x2: 310, y2: 635 },
      // Horizontal merge bar
      { x1: 80, y1: 635, x2: 310, y2: 635 },
      // Up to tier1 storage
      { x1: 195, y1: 635, x2: 195, y2: 540 },
    ];
  }
  if (tier === 2) {
    return [
      // Trunk from tier1 storage up to split
      { x1: 195, y1: 515, x2: 195, y2: 480 },
      // Horizontal split bar
      { x1: 130, y1: 480, x2: 260, y2: 480 },
      // Down stubs to buildings
      { x1: 130, y1: 480, x2: 130, y2: 440 },
      { x1: 260, y1: 480, x2: 260, y2: 440 },
      // Up stubs from buildings to merge bar
      { x1: 130, y1: 395, x2: 130, y2: 380 },
      { x1: 260, y1: 395, x2: 260, y2: 380 },
      // Horizontal merge bar
      { x1: 130, y1: 380, x2: 260, y2: 380 },
      // Up to tier2 storage
      { x1: 195, y1: 380, x2: 195, y2: 280 },
    ];
  }
  return [];
}
