import Phaser from "phaser";
import {
  GAME_WIDTH,
  GAME_HEIGHT,
  Depth,
  Colors,
  FONT_FAMILY,
  ProductionTime,
  ProductionYield,
  UPGRADE_BASE_COST,
} from "@game/config/balance";
import { Building } from "@game/entities/Building";
import { ResourceIcon, ResourceName } from "@game/data/resources";

/** Computes upgrade cost for a building at a given level */
export function getUpgradeCost(level: number): number {
  return Math.round(UPGRADE_BASE_COST * Math.pow(level, 1.5));
}

/** Full-screen upgrade popup overlay */
export class UpgradePopup extends Phaser.GameObjects.Container {
  private building: Building | null = null;
  private overlay!: Phaser.GameObjects.Rectangle;
  private panel!: Phaser.GameObjects.Graphics;
  private titleText!: Phaser.GameObjects.Text;
  private levelText!: Phaser.GameObjects.Text;
  private statTexts: Phaser.GameObjects.Text[] = [];
  private upgradeBtn!: Phaser.GameObjects.Container;
  private upgradeCostText!: Phaser.GameObjects.Text;
  private upgradeBtnBg!: Phaser.GameObjects.Graphics;
  private closeBtn!: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    super(scene, 0, 0);
    this.setDepth(Depth.UNLOCK_OVERLAY);
    this.setScrollFactor(0); // fixed on screen

    this.createUI();
    this.setVisible(false);

    scene.add.existing(this as unknown as Phaser.GameObjects.GameObject);
  }

  private createUI(): void {
    // Dark overlay
    this.overlay = this.scene.add.rectangle(
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2,
      GAME_WIDTH,
      GAME_HEIGHT,
      0x000000,
      0.7,
    );
    this.overlay.setInteractive(); // blocks clicks through
    this.overlay.on("pointerdown", () => this.hide());
    this.add(this.overlay);

    // Panel background
    const panelW = 300;
    const panelH = 320;
    const panelX = (GAME_WIDTH - panelW) / 2;
    const panelY = (GAME_HEIGHT - panelH) / 2 - 20;

    this.panel = this.scene.add.graphics();
    // Outer border
    this.panel.fillStyle(0x2a1a3a, 1);
    this.panel.fillRoundedRect(
      panelX - 2,
      panelY - 2,
      panelW + 4,
      panelH + 4,
      14,
    );
    // Inner fill
    this.panel.fillStyle(0x1a1028, 0.97);
    this.panel.fillRoundedRect(panelX, panelY, panelW, panelH, 12);
    // Purple accent top edge
    this.panel.fillStyle(0x8844aa, 0.6);
    this.panel.fillRoundedRect(panelX, panelY, panelW, 40, {
      tl: 12,
      tr: 12,
      bl: 0,
      br: 0,
    });
    this.add(this.panel);

    // Close button
    this.closeBtn = this.scene.add
      .text(panelX + panelW - 12, panelY + 8, "✕", {
        fontFamily: FONT_FAMILY,
        fontSize: "14px",
        color: "#ff4444",
      })
      .setOrigin(0.5, 0)
      .setInteractive({ useHandCursor: true });
    this.closeBtn.on("pointerdown", () => this.hide());
    this.add(this.closeBtn);

    // Title
    this.titleText = this.scene.add
      .text(GAME_WIDTH / 2, panelY + 12, "", {
        fontFamily: FONT_FAMILY,
        fontSize: "14px",
        fontStyle: "bold",
        color: "#ffffff",
      })
      .setOrigin(0.5, 0);
    this.add(this.titleText);

    // Level
    this.levelText = this.scene.add
      .text(GAME_WIDTH / 2, panelY + 32, "", {
        fontFamily: FONT_FAMILY,
        fontSize: "10px",
        color: "#ffd644",
      })
      .setOrigin(0.5, 0);
    this.add(this.levelText);

    // Stats rows (6 lines)
    const statLabels = [
      "Speed",
      "Output",
      "Duration",
      "Yield/cycle",
      "Upgrade cost",
      "Next output",
    ];
    const startY = panelY + 62;
    for (let i = 0; i < statLabels.length; i++) {
      const rowY = startY + i * 30;

      // Label
      const label = this.scene.add.text(panelX + 16, rowY, statLabels[i], {
        fontFamily: FONT_FAMILY,
        fontSize: "9px",
        color: "#8888aa",
      });
      this.add(label);

      // Value (right-aligned)
      const val = this.scene.add
        .text(panelX + panelW - 16, rowY, "", {
          fontFamily: FONT_FAMILY,
          fontSize: "9px",
          fontStyle: "bold",
          color: "#ffffff",
          align: "right",
        })
        .setOrigin(1, 0);
      this.add(val);
      this.statTexts.push(val);

      // Separator line
      if (i < statLabels.length - 1) {
        const sep = this.scene.add.graphics();
        sep.fillStyle(0x333355, 0.4);
        sep.fillRect(panelX + 12, rowY + 22, panelW - 24, 1);
        this.add(sep);
      }
    }

    // Upgrade button
    const btnY = panelY + panelH - 55;
    this.upgradeBtn = this.scene.add.container(GAME_WIDTH / 2, btnY);

    this.upgradeBtnBg = this.scene.add.graphics();
    this.drawUpgradeButton(0xffd644, true);
    this.upgradeBtn.add(this.upgradeBtnBg);

    this.upgradeCostText = this.scene.add
      .text(0, 0, "UPGRADE", {
        fontFamily: FONT_FAMILY,
        fontSize: "11px",
        fontStyle: "bold",
        color: "#000000",
      })
      .setOrigin(0.5);
    this.upgradeBtn.add(this.upgradeCostText);

    // Make button interactive
    const hitArea = this.scene.add.rectangle(0, 0, 160, 32, 0x000000, 0);
    hitArea.setInteractive({ useHandCursor: true });
    hitArea.on("pointerdown", () => this.onUpgrade());
    this.upgradeBtn.add(hitArea);

    this.add(this.upgradeBtn);
  }

  private drawUpgradeButton(color: number, enabled: boolean): void {
    this.upgradeBtnBg.clear();
    const alpha = enabled ? 1 : 0.4;
    this.upgradeBtnBg.fillStyle(color, alpha);
    this.upgradeBtnBg.fillRoundedRect(-80, -16, 160, 32, 8);
    if (enabled) {
      this.upgradeBtnBg.lineStyle(1, 0xffee88, 0.5);
      this.upgradeBtnBg.strokeRoundedRect(-80, -16, 160, 32, 8);
    }
  }

  show(building: Building, playerResources: Record<string, number>): void {
    this.building = building;
    this.refresh(playerResources);
    this.setVisible(true);
  }

  hide(): void {
    this.building = null;
    this.setVisible(false);
  }

  private refresh(playerResources: Record<string, number>): void {
    const b = this.building;
    if (!b) return;

    const def = b.def;
    const lvl = b.level;
    const resType = def.resourceType;

    // Title & level
    this.titleText.setText(def.name.toUpperCase());
    this.levelText.setText(`LEVEL ${lvl}`);

    // Current stats
    const baseYield = ProductionYield[def.id] ?? 1;
    const baseTime = ProductionTime[def.id] ?? 5000;
    const speedMult = 1 + 0.1 * (lvl - 1);
    const effectiveTime = baseTime / speedMult;
    const cyclesPerMin = 60000 / effectiveTime;
    const yieldPerCycle = baseYield * lvl;
    const outputPerMin = cyclesPerMin * yieldPerCycle;

    // Next level stats
    const nextLvl = lvl + 1;
    const nextSpeedMult = 1 + 0.1 * (nextLvl - 1);
    const nextEffectiveTime = baseTime / nextSpeedMult;
    const nextCyclesPerMin = 60000 / nextEffectiveTime;
    const nextYieldPerCycle = baseYield * nextLvl;
    const nextOutputPerMin = nextCyclesPerMin * nextYieldPerCycle;

    const cost = getUpgradeCost(lvl);
    const resName = ResourceName[resType] ?? resType;
    const available = playerResources[resType] ?? 0;
    const canAfford = available >= cost;

    // Speed
    this.statTexts[0].setText(`${outputPerMin.toFixed(1)}/min`);
    this.statTexts[0].setColor("#ffffff");

    // Output per cycle
    this.statTexts[1].setText(`${yieldPerCycle} ${resName}`);

    // Duration
    this.statTexts[2].setText(`${(effectiveTime / 1000).toFixed(1)}s`);

    // Yield/cycle (with next level preview)
    const nextYieldDiff = nextYieldPerCycle - yieldPerCycle;
    this.statTexts[3].setText(
      `${yieldPerCycle}  →  ${nextYieldPerCycle} (+${nextYieldDiff})`,
    );
    this.statTexts[3].setColor("#5eff5e");

    // Upgrade cost
    this.statTexts[4].setText(`${cost} ${resName}`);
    this.statTexts[4].setColor(canAfford ? "#5eff5e" : "#ff4444");

    // Next output/min
    const outputDiff = nextOutputPerMin - outputPerMin;
    this.statTexts[5].setText(
      `${nextOutputPerMin.toFixed(1)}/min (+${outputDiff.toFixed(1)})`,
    );
    this.statTexts[5].setColor("#5eff5e");

    // Button
    this.drawUpgradeButton(canAfford ? 0xffd644 : 0x555555, canAfford);
    this.upgradeCostText.setText(`UPGRADE  ⚡${cost}`);
    this.upgradeCostText.setColor(canAfford ? "#000000" : "#888888");
  }

  private onUpgrade(): void {
    if (!this.building) return;
    this.emit("do-upgrade", this.building);
  }
}
