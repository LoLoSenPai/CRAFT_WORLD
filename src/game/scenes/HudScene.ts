import Phaser from "phaser";
import {
  GAME_WIDTH,
  GAME_HEIGHT,
  Depth,
  Colors,
  XP_PER_LEVEL,
  FONT_FAMILY,
} from "@game/config/balance";
import { ResourceType, ResourceIcon } from "@game/data/resources";

export class HudScene extends Phaser.Scene {
  private resourceTexts: Map<string, Phaser.GameObjects.Text> = new Map();
  private xpText!: Phaser.GameObjects.Text;
  private xpBar!: Phaser.GameObjects.Graphics;
  private levelText!: Phaser.GameObjects.Text;
  private xp = 0;
  private level = 1;

  constructor() {
    super("HudScene");
  }

  create(): void {
    // Top HUD bar background (two rows: XP + resources)
    const topBar = this.add.rectangle(
      GAME_WIDTH / 2,
      0,
      GAME_WIDTH,
      52,
      Colors.SURFACE,
      0.9,
    );
    topBar.setOrigin(0.5, 0);
    topBar.setDepth(Depth.HUD_BG);

    // ── Row 1: Level + XP bar ──
    // Level badge (bold number in circle-like style)
    this.levelText = this.add
      .text(10, 6, "1", {
        fontFamily: FONT_FAMILY,
        fontSize: "16px",
        fontStyle: "bold",
        color: "#ff44cc",
      })
      .setDepth(Depth.HUD);

    // XP bar — wide, spanning most of the top row
    const xpBarX = 30;
    const xpBarW = GAME_WIDTH - 110;
    this.xpBar = this.add.graphics().setDepth(Depth.HUD);
    this.drawXpBar(0);

    // XP text (right of bar)
    this.xpText = this.add
      .text(GAME_WIDTH - 75, 10, "0/100", {
        fontFamily: FONT_FAMILY,
        fontSize: "9px",
        color: "#aabbcc",
      })
      .setDepth(Depth.HUD);

    // ── Row 2: Resource icons + counts ──
    const displayRes = [
      ResourceType.Earth,
      ResourceType.Clay,
      ResourceType.Stone,
      ResourceType.Copper,
      ResourceType.Energy,
    ];

    const row2Y = 37;
    const iconSpacing = GAME_WIDTH / (displayRes.length + 1);

    for (let i = 0; i < displayRes.length; i++) {
      const resType = displayRes[i];
      const cx = iconSpacing * (i + 1);

      // Resource icon
      const iconKey = ResourceIcon[resType];
      if (iconKey) {
        const icon = this.add.image(cx - 14, row2Y, iconKey);
        icon.setScale(1.0);
        icon.setDepth(Depth.HUD);
      }

      // Count text
      const txt = this.add
        .text(cx + 2, row2Y, "0", {
          fontFamily: FONT_FAMILY,
          fontSize: "10px",
          fontStyle: "bold",
          color: "#ffffff",
        })
        .setOrigin(0, 0.5)
        .setDepth(Depth.HUD);
      this.resourceTexts.set(resType, txt);
    }

    // Bottom action bar
    const bottomBar = this.add.rectangle(
      GAME_WIDTH / 2,
      GAME_HEIGHT,
      GAME_WIDTH,
      50,
      Colors.SURFACE,
      0.9,
    );
    bottomBar.setOrigin(0.5, 1);
    bottomBar.setDepth(Depth.HUD_BG);

    // Tab labels
    const tabs = ["Map", "Build", "Shop"];
    const tabWidth = GAME_WIDTH / tabs.length;
    tabs.forEach((label, i) => {
      const tx = tabWidth * i + tabWidth / 2;
      const isActive = i === 0;
      this.add
        .text(tx, GAME_HEIGHT - 28, label, {
          fontFamily: FONT_FAMILY,
          fontSize: "12px",
          color: isActive ? "#5eff5e" : "#667788",
          fontStyle: isActive ? "bold" : "normal",
        })
        .setOrigin(0.5)
        .setDepth(Depth.HUD);
    });

    // Listen for game events
    const gameScene = this.scene.get("GameScene");
    gameScene.events.on("resources-changed", (res: Record<string, number>) => {
      this.updateResources(res);
    });
    gameScene.events.on("xp-changed", (xp: number, lv: number) => {
      this.xp = xp;
      this.level = lv;
      this.updateXp();
    });
  }

  private updateResources(res: Record<string, number>): void {
    for (const [key, txt] of this.resourceTexts) {
      const val = res[key] ?? 0;
      txt.setText(this.formatCount(val));
    }
  }

  private formatCount(n: number): string {
    if (n >= 10_000) return (n / 1000).toFixed(1) + "k";
    if (n >= 1_000) return (n / 1000).toFixed(1) + "k";
    return n.toString();
  }

  private updateXp(): void {
    const progress = (this.xp % XP_PER_LEVEL) / XP_PER_LEVEL;
    this.levelText.setText(this.level.toString());
    this.xpText.setText(`${this.xp % XP_PER_LEVEL}/${XP_PER_LEVEL}`);
    this.drawXpBar(progress);
  }

  private drawXpBar(pct: number): void {
    this.xpBar.clear();
    const x = 30;
    const y = 8;
    const w = GAME_WIDTH - 110;
    const h = 14;
    const r = 7;

    // Background
    this.xpBar.fillStyle(0x1a1a2e, 1);
    this.xpBar.fillRoundedRect(x, y, w, h, r);

    // Border
    this.xpBar.lineStyle(1, 0x334455, 0.6);
    this.xpBar.strokeRoundedRect(x, y, w, h, r);

    // Fill
    if (pct > 0) {
      this.xpBar.fillStyle(0xff44cc, 1);
      const fillW = Math.max(w * pct, h); // min width = height for round ends
      this.xpBar.fillRoundedRect(x, y, fillW, h, r);
    }
  }
}
