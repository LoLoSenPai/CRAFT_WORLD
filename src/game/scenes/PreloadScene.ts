import Phaser from "phaser";
import {
  GAME_WIDTH,
  GAME_HEIGHT,
  Colors,
  FONT_FAMILY,
} from "@game/config/balance";

export class PreloadScene extends Phaser.Scene {
  constructor() {
    super("PreloadScene");
  }

  preload(): void {
    this.createProgressBar();

    // --- Building atlases (JSON hash + PNG) ---
    const buildings = [
      "Stone",
      "Clay",
      "Copper",
      "Energy",
      "Storage",
      "Earth",
      "GenericRuin",
    ];
    for (const b of buildings) {
      this.load.atlas(
        `bld_${b.toLowerCase()}`,
        `assets/buildings/${b}.png`,
        `assets/buildings/${b}.json`,
      );
    }

    // --- Terrain ---
    this.load.image("terrain_base", "assets/terrain/base.png");
    this.load.image("terrain_floor", "assets/terrain/CraftFloor2.png");
    this.load.image("terrain_forest", "assets/terrain/forestfloor.png");
    this.load.image("terrain_cliff", "assets/terrain/PlayerBaseFloor.png");
    this.load.image("terrain_grass", "assets/terrain/Grass.png");
    this.load.image("terrain_grass1", "assets/terrain/grass1.png");
    this.load.image("terrain_grass2", "assets/terrain/grass2.png");
    this.load.image("terrain_grass3", "assets/terrain/Grass3.png");
    this.load.image("terrain_grass3_tile", "assets/terrain/grass3_tile.png");
    this.load.image("terrain_plant", "assets/terrain/plant.png");
    this.load.image("terrain_portbelt", "assets/terrain/PortBelt.png");
    this.load.image("terrain_volcano", "assets/terrain/Volcano.png");
    this.load.image("terrain_rock1", "assets/terrain/rock1.png");
    this.load.image("terrain_rock2", "assets/terrain/rock2.png");
    this.load.image("terrain_rock3", "assets/terrain/rock3.png");
    this.load.image("terrain_rock_large1", "assets/terrain/RockLarge1.png");
    this.load.image("terrain_rock_large2", "assets/terrain/RockLarge2.png");
    this.load.image("terrain_rock_small1", "assets/terrain/RockSmall1.png");
    this.load.image("terrain_rock_small2", "assets/terrain/RockSmall2.png");

    // --- UI ---
    this.load.image("ui_play", "assets/ui/PlayIcon.png");
    this.load.image("ui_clock", "assets/ui/ClockHouse.png");
    this.load.image("ui_clockhand", "assets/ui/ClockHand.png");
    this.load.image("ui_glow", "assets/ui/GlowWhite.png");
    this.load.image("ui_shine", "assets/ui/Shine.png");
    this.load.image("ui_swap", "assets/ui/SwappingIcon.png");
    this.load.image("ui_button", "assets/ui/ButtonOutline.png");
    this.load.image("ui_upgrade", "assets/ui/UpgradeArrow.png");
    this.load.image("ui_circle", "assets/ui/Circle.png");
    this.load.image("ui_circle_outline", "assets/ui/CircleOutline.png");
    this.load.image("ui_cloud", "assets/ui/cloud.png");
    this.load.image("ui_triangle", "assets/ui/Triangle.png");

    // --- Resource symbols ---
    const resources = [
      "algae",
      "bugs",
      "earth",
      "fire",
      "hydrogen",
      "steam",
      "stone",
      "water",
    ];
    for (const r of resources) {
      this.load.image(`res_${r}`, `assets/resources/${r}.png`);
    }

    // --- Full atlas for small sprites ---
    this.load.image("atlas_main", "assets/atlas.png");
  }

  create(): void {
    // Create building animations from atlas frames
    this.createBuildingAnims();

    this.scene.start("GameScene");
    this.scene.start("HudScene");
  }

  private createBuildingAnims(): void {
    // Ruin frames to exclude from animations (dark/destroyed variants)
    const ruinFrames: Record<string, number[]> = {
      clay: [3],
      copper: [1],
    };

    const animDefs = [
      { key: "bld_stone", prefix: "stone", count: 7, fps: 6 },
      { key: "bld_clay", prefix: "clay", count: 8, fps: 6 },
      { key: "bld_copper", prefix: "copper", count: 10, fps: 6 },
      { key: "bld_energy", prefix: "energy", count: 10, fps: 8 },
    ];

    for (const def of animDefs) {
      const skip = ruinFrames[def.prefix] ?? [];
      const frames: Phaser.Types.Animations.AnimationFrame[] = [];
      for (let i = 0; i < def.count; i++) {
        if (skip.includes(i)) continue;
        frames.push({ key: def.key, frame: `${def.prefix}_${i}` });
      }
      this.anims.create({
        key: `anim_${def.prefix}`,
        frames,
        frameRate: def.fps,
        repeat: -1,
      });
    }
  }

  private createProgressBar(): void {
    const cx = GAME_WIDTH / 2;
    const cy = GAME_HEIGHT / 2;
    const barW = 200;
    const barH = 12;

    const bg = this.add
      .rectangle(cx, cy, barW, barH, 0x111111)
      .setStrokeStyle(1, 0x333333);
    const fill = this.add
      .rectangle(cx - barW / 2, cy, 0, barH, Colors.ACCENT_GREEN)
      .setOrigin(0, 0.5);
    const txt = this.add
      .text(cx, cy + 20, "Loading...", {
        fontFamily: FONT_FAMILY,
        fontSize: "12px",
        color: "#667788",
      })
      .setOrigin(0.5);

    this.load.on("progress", (value: number) => {
      fill.width = barW * value;
    });
    this.load.on("complete", () => {
      bg.destroy();
      fill.destroy();
      txt.destroy();
    });
  }
}
