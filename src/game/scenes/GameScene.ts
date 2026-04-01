import Phaser from "phaser";
import {
  GAME_WIDTH,
  GAME_HEIGHT,
  Depth,
  Colors,
  ProductionTime,
  ProductionYield,
  XP_PER_CLAIM,
  TRANSFER_SPEED,
  CONDUIT_OUTER_W,
  CONDUIT_INNER_W,
  WORLD_HEIGHT,
  FONT_FAMILY,
} from "@game/config/balance";
import {
  BuildingDefs,
  BuildingState,
  Tiers,
  getTierConduit,
  getTransferWaypoints,
} from "@game/data/buildings";
import {
  ResourceType,
  ResourceIcon,
  ResourceColor,
  ResourceName,
} from "@game/data/resources";
import { Building } from "@game/entities/Building";
import { tweenFloatUp, tweenAlongPath } from "@game/utils/tweens";
import { UpgradePopup, getUpgradeCost } from "@game/ui/UpgradePopup";

interface TierState {
  tier: number;
  unlocked: boolean;
  producers: Building[];
  storage: Building;
  ratePanel: Phaser.GameObjects.Container | null;
  rateText: Phaser.GameObjects.Text | null;
}

export class GameScene extends Phaser.Scene {
  private tierStates: TierState[] = [];
  private conduitGraphics!: Phaser.GameObjects.Graphics;
  private allBuildings: Building[] = [];
  private upgradePopup!: UpgradePopup;

  // Player state
  private resources: Record<string, number> = {
    [ResourceType.Earth]: 0,
    [ResourceType.Stone]: 0,
    [ResourceType.Clay]: 0,
    [ResourceType.Copper]: 0,
    [ResourceType.Energy]: 0,
  };
  private xp = 0;
  private level = 1;

  constructor() {
    super("GameScene");
  }

  create(): void {
    // Set world bounds larger than the viewport for scrolling
    this.cameras.main.setBounds(0, 0, GAME_WIDTH, WORLD_HEIGHT);
    this.physics?.world?.setBounds(0, 0, GAME_WIDTH, WORLD_HEIGHT);

    // Start camera at the bottom (earth building area)
    this.cameras.main.scrollY = WORLD_HEIGHT - GAME_HEIGHT;

    // Enable drag-to-scroll (vertical only)
    this.input.on("pointermove", (pointer: Phaser.Input.Pointer) => {
      if (pointer.isDown) {
        const cam = this.cameras.main;
        cam.scrollY -= pointer.y - pointer.prevPosition.y;
        cam.scrollY = Phaser.Math.Clamp(
          cam.scrollY,
          0,
          WORLD_HEIGHT - GAME_HEIGHT,
        );
      }
    });

    this.createTerrain();

    // Create conduit layer (drawn behind buildings)
    this.conduitGraphics = this.add.graphics();
    this.conduitGraphics.setDepth(Depth.CONDUIT);

    // Build all tiers
    for (const tierDef of Tiers) {
      this.createTier(tierDef.tier);
    }

    // Dev mode: unlock ALL tiers immediately
    for (let i = 0; i < Tiers.length; i++) {
      this.drawConduit(i);
      this.unlockTier(i);
    }

    // Create upgrade popup (one instance shared by all buildings)
    this.upgradePopup = new UpgradePopup(this);
    this.upgradePopup.on("do-upgrade", (building: Building) => {
      this.tryUpgrade(building);
    });
  }

  update(time: number, delta: number): void {
    for (const b of this.allBuildings) {
      if (b.state !== BuildingState.LOCKED) {
        b.update(time, delta);
      }
    }
  }

  // ─── Terrain ─────────────────────────────────────────────────────

  // Zone Y boundaries (top of each zone)
  private static readonly ZONE_LOCKED_Y = 0; // locked/future area
  private static readonly ZONE_TOP_Y = 250; // tier 2 volcanic (just above storage at y=280)
  private static readonly ZONE_MID_Y = 490; // tier 1 forest
  private static readonly ZONE_BOT_Y = 750; // tier 0 grass

  private createTerrain(): void {
    // ── Full-screen dark background ──
    const bg = this.add.graphics();
    bg.fillStyle(0x050a0f, 1);
    bg.fillRect(0, 0, GAME_WIDTH, WORLD_HEIGHT);
    bg.setDepth(Depth.BG);

    // ── Dead zone – Top (Locked / very dark) ──
    this.createZone(
      GameScene.ZONE_LOCKED_Y,
      GameScene.ZONE_TOP_Y,
      0x030308, // near black
      0x0a0515, // slightly purple at bottom
    );
    this.createLockedAreaVisual();

    // ── Zone 2 – Volcanic (dark purple) ──
    this.createZone(
      GameScene.ZONE_TOP_Y,
      GameScene.ZONE_MID_Y,
      0x1a0a28,
      0x120820,
    );

    // ── Zone 1 – Forest (dark green) ──
    this.createZone(
      GameScene.ZONE_MID_Y,
      GameScene.ZONE_BOT_Y,
      0x0c1e14,
      0x142e1c,
    );

    // ── Zone 0 – Grass (bright green) ──
    this.createZone(GameScene.ZONE_BOT_Y, WORLD_HEIGHT, 0x1a4020, 0x245530);

    // Small grass/plant decor in the green zones
    this.addDecor("terrain_grass", 25, 800, 1.5, 0.6);
    this.addDecor("terrain_grass3", 365, 820, 1.6, 0.55);
    this.addDecor("terrain_plant", 20, 920, 1.2, 0.5);
    this.addDecor("terrain_grass", 370, 970, 1.4, 0.5);
    this.addDecor("terrain_grass3", 30, 1050, 1.3, 0.45);
    this.addDecor("terrain_plant", 365, 1060, 1.1, 0.5);

    // ── Zone transition lines ──
    this.drawZoneBorder(GameScene.ZONE_TOP_Y);
    this.drawZoneBorder(GameScene.ZONE_MID_Y);
    this.drawZoneBorder(GameScene.ZONE_BOT_Y);
  }

  /** Visual indicator for the locked future zone at the top */
  private createLockedAreaVisual(): void {
    const cx = GAME_WIDTH / 2;
    const cy = 125;

    // Lock icon text
    const lock = this.add
      .text(cx, cy - 5, "🔒", { fontFamily: FONT_FAMILY, fontSize: "20px" })
      .setOrigin(0.5)
      .setDepth(Depth.TERRAIN_DETAIL + 5);

    const label = this.add
      .text(cx, cy + 18, "COMING SOON", {
        fontFamily: FONT_FAMILY,
        fontSize: "8px",
        fontStyle: "bold",
        color: "#334455",
        letterSpacing: 2,
      })
      .setOrigin(0.5)
      .setDepth(Depth.TERRAIN_DETAIL + 5);
  }

  /** Draw a coloured rectangle zone with a vertical gradient */
  private createZone(
    y1: number,
    y2: number,
    colorTop: number,
    colorBot: number,
  ): void {
    const g = this.add.graphics();
    g.fillGradientStyle(colorTop, colorTop, colorBot, colorBot, 1);
    g.fillRect(0, y1, GAME_WIDTH, y2 - y1);
    g.setDepth(Depth.TERRAIN);
  }

  /** Subtle horizontal divider between zones */
  private drawZoneBorder(y: number): void {
    const g = this.add.graphics();
    // Dark edge line
    g.fillStyle(0x000000, 0.5);
    g.fillRect(0, y - 2, GAME_WIDTH, 4);
    // Bright accent line
    g.fillStyle(0x334455, 0.4);
    g.fillRect(0, y - 1, GAME_WIDTH, 2);
    g.setDepth(Depth.TERRAIN_DETAIL + 5);
  }

  /** Place a terrain texture image */
  private addTerrainImage(
    key: string,
    x: number,
    y: number,
    scale?: number,
    alpha = 0.5,
    fitWidth = false,
  ): void {
    if (!this.textures.exists(key)) return;
    const img = this.add.image(x, y, key);
    if (fitWidth) {
      img.setScale(GAME_WIDTH / img.width);
    } else if (scale) {
      img.setScale(scale);
    }
    img.setAlpha(alpha);
    img.setDepth(Depth.TERRAIN);
  }

  private addDecor(
    key: string,
    x: number,
    y: number,
    scale: number,
    alpha = 0.5,
    flipX = false,
  ): void {
    if (!this.textures.exists(key)) return;
    const img = this.add.image(x, y, key);
    img.setScale(scale);
    img.setAlpha(alpha);
    if (flipX) img.setFlipX(true);
    img.setDepth(Depth.TERRAIN_DETAIL);
  }

  // ─── Conduit pipes ───────────────────────────────────────────────

  private drawConduit(tier: number): void {
    const segments = getTierConduit(tier);
    const g = this.conduitGraphics;

    for (const seg of segments) {
      // Outer dark edge
      g.lineStyle(CONDUIT_OUTER_W, Colors.CONDUIT_EDGE, 0.9);
      g.beginPath();
      g.moveTo(seg.x1, seg.y1);
      g.lineTo(seg.x2, seg.y2);
      g.strokePath();

      // Inner lighter fill
      g.lineStyle(CONDUIT_INNER_W, Colors.CONDUIT_FILL, 1);
      g.beginPath();
      g.moveTo(seg.x1, seg.y1);
      g.lineTo(seg.x2, seg.y2);
      g.strokePath();

      // Thin bright core
      g.lineStyle(2, Colors.CONDUIT_INNER, 0.5);
      g.beginPath();
      g.moveTo(seg.x1, seg.y1);
      g.lineTo(seg.x2, seg.y2);
      g.strokePath();
    }

    // Draw junction dots
    const junctions = new Set<string>();
    for (const seg of segments) {
      junctions.add(`${seg.x1},${seg.y1}`);
      junctions.add(`${seg.x2},${seg.y2}`);
    }
    for (const key of junctions) {
      const [x, y] = key.split(",").map(Number);
      g.fillStyle(Colors.CONDUIT_EDGE, 0.9);
      g.fillCircle(x, y, CONDUIT_OUTER_W / 2);
      g.fillStyle(Colors.CONDUIT_FILL, 1);
      g.fillCircle(x, y, CONDUIT_INNER_W / 2);
    }
  }

  // ─── Tier management ─────────────────────────────────────────────

  private createTier(tierIdx: number): void {
    const tierDef = Tiers[tierIdx];
    const storageDef = BuildingDefs["storage"];

    // Create storage building
    const storageBuilding = new Building(
      this,
      tierDef.storage.x,
      tierDef.storage.y,
      { ...storageDef, resourceType: this.getTierResource(tierIdx) },
    );

    // Create producer buildings
    const producers: Building[] = [];
    for (const slot of tierDef.producers) {
      const def = BuildingDefs[slot.buildingId];
      if (!def) continue;
      const building = new Building(this, slot.x, slot.y, def);
      // Listen for the new event-based click targets
      building.on("start-production", (b: Building) => this.startProduction(b));
      building.on("claim-resources", (b: Building) => this.claimResources(b));
      building.on("show-upgrade", (b: Building) => {
        this.upgradePopup.show(b, this.resources);
      });
      producers.push(building);
      this.allBuildings.push(building);
    }

    this.allBuildings.push(storageBuilding);

    const tierState: TierState = {
      tier: tierIdx,
      unlocked: false,
      producers,
      storage: storageBuilding,
      ratePanel: null,
      rateText: null,
    };
    this.tierStates.push(tierState);

    // Create production rate panel for this tier
    this.createRatePanel(tierState);
  }

  private getTierResource(tierIdx: number): ResourceType {
    if (tierIdx === 0) return ResourceType.Earth;
    if (tierIdx === 1) return ResourceType.Clay;
    return ResourceType.Stone;
  }

  private unlockTier(tierIdx: number): void {
    const ts = this.tierStates[tierIdx];
    if (!ts || ts.unlocked) return;
    ts.unlocked = true;

    // Activate storage
    ts.storage.activate();
    ts.storage.setBuildingState(BuildingState.DISABLED);
    ts.storage.updateCountBadge(0);

    // Activate producers
    for (const p of ts.producers) {
      p.activate();
      p.setBuildingState(BuildingState.IDLE);
    }

    this.updateRatePanel(tierIdx);
  }

  // ─── Production rate panels ──────────────────────────────────────

  /** Positions: top-left of each tier zone */
  private static readonly RATE_PANEL_POS = [
    { x: 15, y: 765 }, // Tier 0 — bottom green zone
    { x: 15, y: 505 }, // Tier 1 — middle forest zone
    { x: 15, y: 265 }, // Tier 2 — top volcanic zone (just below zone start)
  ];

  private createRatePanel(ts: TierState): void {
    const pos = GameScene.RATE_PANEL_POS[ts.tier];
    if (!pos) return;

    const container = this.add.container(pos.x, pos.y);
    container.setDepth(Depth.HUD_BG - 10); // above terrain, below HUD

    // Background
    const bg = this.add.graphics();
    bg.fillStyle(Colors.SURFACE, 0.85);
    bg.fillRoundedRect(0, 0, 130, 28, 6);
    bg.lineStyle(1, 0x334455, 0.5);
    bg.strokeRoundedRect(0, 0, 130, 28, 6);
    container.add(bg);

    // Arrow icon "→"
    const arrow = this.add
      .text(8, 14, "→", {
        fontFamily: FONT_FAMILY,
        fontSize: "11px",
        color: "#5eff5e",
        fontStyle: "bold",
      })
      .setOrigin(0, 0.5);
    container.add(arrow);

    // Resource icon
    const resType = this.getTierResource(ts.tier);
    const iconKey = ResourceIcon[resType];
    if (iconKey && this.textures.exists(iconKey)) {
      const icon = this.add.image(28, 14, iconKey);
      icon.setScale(1.2);
      container.add(icon);
    }

    // Rate text
    const rateTxt = this.add
      .text(42, 14, "0/min", {
        fontFamily: FONT_FAMILY,
        fontSize: "10px",
        color: "#ffffff",
        fontStyle: "bold",
      })
      .setOrigin(0, 0.5);
    container.add(rateTxt);

    ts.ratePanel = container;
    ts.rateText = rateTxt;

    // Hidden until tier unlocked
    container.setAlpha(0);
  }

  private updateRatePanel(tierIdx: number): void {
    const ts = this.tierStates[tierIdx];
    if (!ts || !ts.rateText || !ts.ratePanel) return;

    // Show panel
    ts.ratePanel.setAlpha(1);

    // Calculate aggregate rate: sum of all producers' rates
    // Rate per building = (baseYield * level) / (baseTime / (1 + 0.1*(level-1))) * 60000
    let totalPerMin = 0;
    for (const p of ts.producers) {
      const baseYield = ProductionYield[p.def.id] ?? 1;
      const baseTime = ProductionTime[p.def.id] ?? 5000;
      const speedMult = 1 + 0.1 * (p.level - 1);
      const effectiveTime = baseTime / speedMult;
      const cyclesPerMin = 60000 / effectiveTime;
      const yieldPerCycle = baseYield * p.level;
      totalPerMin += cyclesPerMin * yieldPerCycle;
    }

    const display =
      totalPerMin >= 100
        ? Math.round(totalPerMin).toString()
        : totalPerMin.toFixed(1).replace(/\.0$/, "");
    ts.rateText.setText(`${display}/min`);
  }

  // ─── Building interaction ────────────────────────────────────────

  private startProduction(building: Building): void {
    const baseTime = ProductionTime[building.def.id] ?? 5000;
    const duration = baseTime / (1 + 0.1 * (building.level - 1));
    building.startProduction(duration);
  }

  private claimResources(building: Building): void {
    const baseYield = ProductionYield[building.def.id] ?? 1;
    const yieldAmt = baseYield * building.level;
    const resType = building.def.resourceType;

    this.resources[resType] = (this.resources[resType] || 0) + yieldAmt;
    this.xp += XP_PER_CLAIM;

    this.showClaimFeedback(building, `+${yieldAmt}`);

    // Animate transfer along conduit to this tier's storage
    const tierState = this.findTierForBuilding(building);
    if (tierState) {
      this.animateTransfer(building, tierState.storage, tierState.tier);
      tierState.storage.storedAmount += yieldAmt;
      tierState.storage.updateCountBadge(tierState.storage.storedAmount);
    }

    building.setBuildingState(BuildingState.IDLE);

    this.events.emit("resources-changed", this.resources);
    this.events.emit("xp-changed", this.xp, this.level);
  }

  private tryUpgrade(building: Building): void {
    const cost = getUpgradeCost(building.level);
    const resType = building.def.resourceType;
    const available = this.resources[resType] ?? 0;
    if (available < cost) return;

    // Deduct cost
    this.resources[resType] -= cost;

    // Level up
    building.setLevel(building.level + 1);

    // Update rate panel for the tier
    const ts = this.findTierForBuilding(building);
    if (ts) this.updateRatePanel(ts.tier);

    // Notify HUD
    this.events.emit("resources-changed", this.resources);

    // Refresh popup with new stats
    this.upgradePopup.show(building, this.resources);
  }

  private findTierForBuilding(building: Building): TierState | undefined {
    return this.tierStates.find((ts) => ts.producers.includes(building));
  }

  private showClaimFeedback(building: Building, text: string): void {
    const ft = this.add
      .text(building.x, building.y - 100, text, {
        fontFamily: FONT_FAMILY,
        fontSize: "18px",
        fontStyle: "bold",
        color: "#5eff5e",
        stroke: "#000000",
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(Depth.TOOLTIP);
    tweenFloatUp(this, ft, 50, 1000);
  }

  private animateTransfer(
    source: Building,
    target: Building,
    tierIdx: number,
  ): void {
    const resKey = ResourceIcon[source.def.resourceType] ?? "res_earth";
    const resTint = ResourceColor[source.def.resourceType] ?? 0x5eff5e;

    // Create resource orb sprite following the conduit
    const orb = this.add.image(source.x, source.y - 50, resKey);
    orb.setScale(1.8);
    orb.setDepth(Depth.RESOURCE_TRANSFER);

    // Subtle glow behind orb
    const glow = this.add.circle(source.x, source.y - 50, 8, resTint, 0.4);
    glow.setDepth(Depth.RESOURCE_TRANSFER - 1);

    // Get waypoints from building.ts that follow the conduit path
    const waypoints = getTransferWaypoints(
      { x: source.x, y: source.y },
      { x: target.x, y: target.y },
      tierIdx,
    );
    const fullPath = [{ x: source.x, y: source.y - 50 }, ...waypoints];

    // Animate orb along path
    tweenAlongPath(this, orb, fullPath, TRANSFER_SPEED, () => {
      this.tweens.add({
        targets: [orb, glow],
        scale: 0,
        alpha: 0,
        duration: 150,
        onComplete: () => {
          orb.destroy();
          glow.destroy();
        },
      });
    });

    // Glow follows orb
    tweenAlongPath(this, glow, fullPath, TRANSFER_SPEED);
  }
}
