/** Game balance constants — single source of truth for tuning */

// Font
export const FONT_FAMILY = '"Silkscreen", cursive';

// Canvas & viewport
export const GAME_WIDTH = 390;
export const GAME_HEIGHT = 700;
export const WORLD_HEIGHT = 1100; // scrollable world is taller than viewport

// Depth layers (higher = closer to camera)
export const Depth = {
  BG: 0,
  TERRAIN: 10,
  TERRAIN_DETAIL: 20,
  CONDUIT: 50,
  BUILDING_BASE: 100,
  RESOURCE_TRANSFER: 150,
  BUILDING: 200,
  BUILDING_FX: 300,
  STATE_ICON: 400,
  BADGE: 450,
  HUD_BG: 900,
  HUD: 950,
  TOOLTIP: 1000,
  UNLOCK_OVERLAY: 1100,
} as const;

// Building production timers (ms)
export const ProductionTime: Record<string, number> = {
  earth: 3_000,
  stone: 5_000,
  clay: 8_000,
  copper: 12_000,
  energy: 6_000,
};

// Resources produced per cycle (base, multiplied by level)
export const ProductionYield: Record<string, number> = {
  earth: 5,
  stone: 3,
  clay: 2,
  copper: 1,
  energy: 5,
};

// XP
export const XP_PER_CLAIM = 10;
export const XP_PER_LEVEL = 100;
export const MAX_LEVEL = 20;

// Building upgrade cost per level: cost = BASE * level^1.5
export const UPGRADE_BASE_COST = 25;

// Storage capacity per level
export const STORAGE_BASE_CAPACITY = 500;
export const STORAGE_CAPACITY_PER_LEVEL = 250;

// Visual tuning
export const IDLE_BOB_AMPLITUDE = 2;
export const IDLE_BOB_DURATION = 1800;
export const CLAIM_PULSE_SCALE = 1.08;
export const CLAIM_PULSE_DURATION = 600;
export const TRANSFER_SPEED = 150; // px per second
export const TRANSFER_ARC_HEIGHT = 30;

// Building scale
export const BUILDING_SCALE = 0.85;
export const STORAGE_SCALE = 0.8;

// Conduit pipe visual
export const CONDUIT_OUTER_W = 8;
export const CONDUIT_INNER_W = 4;

// Colors
export const Colors = {
  BG: 0x050a0f,
  SURFACE: 0x0f1520,
  ACCENT_GREEN: 0x5eff5e,
  ACCENT_YELLOW: 0xffd644,
  ACCENT_RED: 0xff4444,
  ACCENT_PINK: 0xff44cc,
  TEXT_PRIMARY: 0xffffff,
  TEXT_SECONDARY: 0xaabbcc,
  TEXT_MUTED: 0x667788,
  DISABLED_GREY: 0x555555,
  CONDUIT_FILL: 0x6a5a7a,
  CONDUIT_EDGE: 0x3d3050,
  CONDUIT_INNER: 0x8877aa,
  GLOW_CLAIM: 0x5eff5e,
  GLOW_UPGRADE: 0xffd644,
  BADGE_BG: 0x1a1a2e,
  STAR_YELLOW: 0xffc020,
} as const;
