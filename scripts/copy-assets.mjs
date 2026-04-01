/**
 * Copy needed assets from the Unity-extracted assets/ folder into public/assets/ for Phaser.
 * Run: node scripts/copy-assets.mjs
 */
import { copyFileSync, mkdirSync, existsSync, readdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT = join(__dirname, "..");
const SRC_ASSETS = join(ROOT, "assets");
const DST = join(ROOT, "public", "assets");

function ensure(dir) {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
}

function cp(src, dst) {
  ensure(dirname(dst));
  copyFileSync(src, dst);
  console.log(`  ${dst.replace(ROOT, ".")}`);
}

// --- Buildings ---
const FACTORIES_DIR = join(
  SRC_ASSETS,
  "Scenes",
  "Game",
  "Craft",
  "CraftWorld",
  "Factories",
  "FactoryFiles",
);
const BUILDINGS_TO_COPY = [
  "Stone",
  "Clay",
  "Copper",
  "Energy",
  "Storage",
  "GenericRuin",
  "Earth",
];
console.log("Copying building spritesheets...");
for (const name of BUILDINGS_TO_COPY) {
  const src = join(FACTORIES_DIR, `${name}.png`);
  if (existsSync(src)) cp(src, join(DST, "buildings", `${name}.png`));
}

// --- Terrain ---
const PLAYER_BASE_DIR = join(
  SRC_ASSETS,
  "Scenes",
  "Game",
  "PlayerBase",
  "PlayerBaseImages",
);
const TERRAIN_FILES = [
  "base.png",
  "CraftFloor2.png",
  "forestfloor.png",
  "PlayerBaseFloor.png",
  "Grass.png",
  "Grass3.png",
  "plant.png",
  "PortBelt.png",
  "Volcano.png",
  "WorkerHut.png",
];
console.log("Copying terrain...");
for (const f of TERRAIN_FILES) {
  const src = join(PLAYER_BASE_DIR, f);
  if (existsSync(src)) cp(src, join(DST, "terrain", f));
}

// --- UI ---
const CRAFT_IMAGES = join(SRC_ASSETS, "Scenes", "Game", "Craft", "Images");
const UI_CRAFT = [
  "PlayIcon.png",
  "ClockHouse.png",
  "ClockHand.png",
  "GlowWhite.png",
  "Shine.png",
  "SwappingIcon.png",
  "ButtonOutline.png",
];
console.log("Copying UI...");
for (const f of UI_CRAFT) {
  const src = join(CRAFT_IMAGES, f);
  if (existsSync(src)) cp(src, join(DST, "ui", f));
}

const GLOBAL_UI = join(SRC_ASSETS, "Scenes", "Game", "Global", "UiElements");
const UI_GLOBAL = [
  "UpgradeArrow.png",
  "Circle.png",
  "CircleOutline.png",
  "cloud.png",
  "Triangle.png",
];
for (const f of UI_GLOBAL) {
  const src = join(GLOBAL_UI, f);
  if (existsSync(src)) cp(src, join(DST, "ui", f));
}

// --- Resource symbols ---
const RES_DIR = join(SRC_ASSETS, "Scenes", "Game", "Global", "ResourceSymbols");
console.log("Copying resource symbols...");
if (existsSync(RES_DIR)) {
  for (const f of readdirSync(RES_DIR)) {
    if (f.endsWith(".png")) {
      cp(join(RES_DIR, f), join(DST, "resources", f));
    }
  }
}

// --- Uncompressed atlas ---
console.log("Copying atlas...");
const ATLAS_SRC = join(
  SRC_ASSETS,
  "Texture2D",
  "sactx-0-1024x1024-Uncompressed-SpriteAtlasPixelArtUncompressed-b4370499.png",
);
if (existsSync(ATLAS_SRC)) cp(ATLAS_SRC, join(DST, "atlas.png"));

console.log("Done!");
