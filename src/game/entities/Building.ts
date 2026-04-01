import Phaser from "phaser";
import { BuildingDef, BuildingState } from "@game/data/buildings";
import {
  BUILDING_SCALE,
  STORAGE_SCALE,
  Depth,
  Colors,
  CLAIM_PULSE_DURATION,
  STORAGE_BASE_CAPACITY,
  STORAGE_CAPACITY_PER_LEVEL,
  FONT_FAMILY,
} from "@game/config/balance";
import { tweenIdleBob, tweenPulseScale } from "@game/utils/tweens";
import { ResourceColor, ResourceIcon } from "@game/data/resources";

export class Building extends Phaser.GameObjects.Container {
  public def: BuildingDef;
  public state: BuildingState = BuildingState.LOCKED;
  public level = 1;
  public storedAmount = 0;

  private sprite: Phaser.GameObjects.Sprite;
  private progressArc: Phaser.GameObjects.Graphics;
  private iconAnchorY: number; // fixed Y for icons above building (doesn't shift with anim frames)

  // Separate interactive elements
  private playButton: Phaser.GameObjects.Image | null = null;
  private claimIcon: Phaser.GameObjects.Image | null = null;
  private claimGlow: Phaser.GameObjects.Image | null = null;
  private pulseTween: Phaser.Tweens.Tween | null = null;

  // Badges
  private levelBadge: Phaser.GameObjects.Container | null = null;
  private countBadge: Phaser.GameObjects.Container | null = null;
  private storageFill: Phaser.GameObjects.Graphics | null = null;
  private resIconOnStorage: Phaser.GameObjects.Image | null = null;

  // Production timer
  private producing = false;
  private productionTimer = 0;
  private productionDuration = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, def: BuildingDef) {
    super(scene, x, y);
    this.def = def;

    const isStorage = def.type === "storage";
    const scale = isStorage ? STORAGE_SCALE : BUILDING_SCALE;

    // Use first non-ruin frame as default
    const startFrame = def.ruinFrame === 0 ? 1 : 0;
    this.sprite = scene.add.sprite(
      0,
      0,
      def.atlasKey,
      `${def.framePrefix}_${startFrame}`,
    );
    this.sprite.setScale(scale);
    this.sprite.setOrigin(0.5, 1);
    this.add(this.sprite);

    // Storage fill indicator
    if (isStorage) {
      this.storageFill = scene.add.graphics();
      this.add(this.storageFill);
    }

    // Progress arc
    this.progressArc = scene.add.graphics();
    this.add(this.progressArc);

    this.setSize(this.sprite.displayWidth, this.sprite.displayHeight);
    this.iconAnchorY = -this.sprite.displayHeight - 18;
    this.setDepth(Depth.BUILDING);

    scene.add.existing(this as unknown as Phaser.GameObjects.GameObject);
  }

  get capacity(): number {
    return (
      STORAGE_BASE_CAPACITY + (this.level - 1) * STORAGE_CAPACITY_PER_LEVEL
    );
  }

  get fillRatio(): number {
    if (this.def.type !== "storage") return 0;
    return Math.min(this.storedAmount / this.capacity, 1);
  }

  /** Activate the building */
  activate(): void {
    this.sprite.setAlpha(1);
    this.sprite.clearTint();

    // Don't auto-play animation — stays static until user clicks play

    // Level badge only for producers (storage has no levels)
    if (this.def.type === "producer") {
      this.createLevelBadge();
      // Tap on the sprite itself opens upgrade popup
      this.sprite.setInteractive({ useHandCursor: true });
      this.sprite.on("pointerup", (pointer: Phaser.Input.Pointer) => {
        // Only count as tap if finger didn't move far (ignore scroll drags)
        const dist = Phaser.Math.Distance.Between(
          pointer.downX,
          pointer.downY,
          pointer.upX,
          pointer.upY,
        );
        if (dist < 10) this.emit("show-upgrade", this);
      });
    }

    // Show resource icon on storage immediately
    if (this.def.type === "storage") {
      this.initStorageResourceIcon();
    }

    this.setBuildingState(BuildingState.IDLE);
  }

  /** Show ruin frame from the building's own atlas, or GenericRuin */
  showLocked(): void {
    this.state = BuildingState.LOCKED;
    if (this.def.ruinFrame !== undefined) {
      this.sprite.setTexture(
        this.def.atlasKey,
        `${this.def.framePrefix}_${this.def.ruinFrame}`,
      );
    } else {
      this.sprite.setTexture("bld_genericruin", "genericruin_0");
    }
    this.sprite.setScale(BUILDING_SCALE);
    this.sprite.setAlpha(0.6);
  }

  setBuildingState(newState: BuildingState): void {
    if (this.state === newState) return;
    this.state = newState;
    this.clearStateVisuals();

    switch (newState) {
      case BuildingState.IDLE:
        if (this.def.type === "producer") {
          this.showPlayButton();
          // Don't resume animation here — it restarts when user clicks play
        }
        break;
      case BuildingState.PRODUCING:
        this.showProgressArc();
        break;
      case BuildingState.CLAIM_READY:
        this.showClaimReady();
        break;
      case BuildingState.DISABLED:
        // Storage stays fully opaque
        break;
      case BuildingState.UPGRADE_READY:
        this.showUpgradeIcon();
        break;
      case BuildingState.LOCKED:
        this.sprite.setAlpha(0.4);
        break;
    }
  }

  startProduction(durationMs: number): void {
    // Restart idle animation when production starts
    if (this.def.animFps > 0 && this.def.frameCount > 1) {
      this.sprite.play(`anim_${this.def.framePrefix}`);
    }
    this.producing = true;
    this.productionTimer = 0;
    this.productionDuration = durationMs;
    this.setBuildingState(BuildingState.PRODUCING);
  }

  update(_time: number, delta: number): void {
    if (this.producing) {
      this.productionTimer += delta;
      const pct = Math.min(this.productionTimer / this.productionDuration, 1);
      this.drawProgressArc(pct);
      if (pct >= 1) {
        this.producing = false;
        this.setBuildingState(BuildingState.CLAIM_READY);
      }
    }
  }

  /** Update storage fill visuals */
  updateStorageFill(): void {
    if (!this.storageFill || this.def.type !== "storage") return;
    const g = this.storageFill;
    g.clear();

    const ratio = this.fillRatio;
    if (ratio <= 0) return;

    const w = this.sprite.displayWidth * 0.5;
    const fullH = this.sprite.displayHeight * 0.5;
    const h = fullH * ratio;
    const bottom = -10;

    g.fillStyle(ResourceColor[this.def.resourceType] ?? 0x5eff5e, 0.45);
    g.fillRoundedRect(-w / 2, bottom - h, w, h, 3);
  }

  /** Create resource icon on storage at activation (always visible) */
  private initStorageResourceIcon(): void {
    const iconKey = ResourceIcon[this.def.resourceType];
    if (!iconKey) return;
    this.resIconOnStorage = this.scene.add.image(
      0,
      -this.sprite.displayHeight * 0.25,
      iconKey,
    );
    this.resIconOnStorage.setScale(1.4);
    this.resIconOnStorage.setDepth(Depth.BUILDING_FX);
    this.add(this.resIconOnStorage);
  }

  /** Update count badge */
  updateCountBadge(count: number): void {
    this.storedAmount = count;
    if (this.def.type === "storage") {
      this.updateStorageFill();
    }

    if (!this.countBadge) {
      // Place count badge in the upper slot of storage, or below producer
      const badgeY =
        this.def.type === "storage" ? -this.sprite.displayHeight * 0.58 : 8;
      this.countBadge = this.scene.add.container(0, badgeY);

      // Only add background for producers (storage asset has its own slots)
      if (this.def.type !== "storage") {
        const bg = this.scene.add.graphics();
        bg.fillStyle(Colors.BADGE_BG, 0.85);
        bg.fillRoundedRect(-22, -9, 44, 18, 6);
        bg.lineStyle(1, 0x333355, 0.5);
        bg.strokeRoundedRect(-22, -9, 44, 18, 6);
        this.countBadge.add(bg);
      }
      const txt = this.scene.add
        .text(0, 0, "", {
          fontFamily: FONT_FAMILY,
          fontSize: "10px",
          fontStyle: "bold",
          color: "#ffffff",
        })
        .setOrigin(0.5);
      this.countBadge.add(txt);
      this.countBadge.setDepth(Depth.BADGE);
      this.add(this.countBadge);
    }

    const txt = this.countBadge.getAt(
      this.def.type === "storage" ? 0 : 1,
    ) as Phaser.GameObjects.Text;
    txt.setText(this.formatCount(count));
  }

  private formatCount(n: number): string {
    if (n >= 10000) return (n / 1000).toFixed(1) + "k";
    if (n >= 1000) return (n / 1000).toFixed(1) + "k";
    return n.toString();
  }

  // ─── Level badge ─────────────────────────────────────────────────

  private createLevelBadge(): void {
    if (this.levelBadge) this.levelBadge.destroy();
    const bx = this.sprite.displayWidth / 2 - 5;
    const by = -10;

    this.levelBadge = this.scene.add.container(bx, by);

    const star = this.scene.add.graphics();
    star.fillStyle(Colors.STAR_YELLOW, 1);
    this.drawStarShape(star, 0, 0, 11, 5, 5);
    this.levelBadge.add(star);

    const lvText = this.scene.add
      .text(0, 0, this.level.toString(), {
        fontFamily: FONT_FAMILY,
        fontSize: "8px",
        fontStyle: "bold",
        color: "#000000",
      })
      .setOrigin(0.5, 0.5);
    this.levelBadge.add(lvText);

    this.levelBadge.setDepth(Depth.BADGE);
    this.add(this.levelBadge);
  }

  setLevel(newLevel: number): void {
    this.level = newLevel;
    if (this.levelBadge) {
      const txt = this.levelBadge.getAt(1) as Phaser.GameObjects.Text;
      txt.setText(newLevel.toString());
    }
  }

  private drawStarShape(
    g: Phaser.GameObjects.Graphics,
    cx: number,
    cy: number,
    outerR: number,
    innerR: number,
    points: number,
  ): void {
    const step = Math.PI / points;
    g.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const angle = -Math.PI / 2 + i * step;
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
    g.fillPath();
  }

  // ─── State visuals ───────────────────────────────────────────────

  private clearStateVisuals(): void {
    if (this.playButton) {
      if ((this.playButton as any)._bg) {
        (this.playButton as any)._bg.destroy();
      }
      this.playButton.destroy();
      this.playButton = null;
    }
    if (this.claimIcon) {
      this.claimIcon.destroy();
      this.claimIcon = null;
    }
    if (this.claimGlow) {
      this.claimGlow.destroy();
      this.claimGlow = null;
    }
    if (this.pulseTween) {
      this.pulseTween.destroy();
      this.pulseTween = null;
    }
    this.progressArc.clear();
    this.sprite.setAlpha(1);
    this.sprite.clearTint();
  }

  /** Show a green play triangle above the building — clicking it starts production */
  private showPlayButton(): void {
    const iconY = this.iconAnchorY;
    // Dark badge background
    const bg = this.scene.add.graphics();
    bg.fillStyle(0x1a2a1a, 0.85);
    bg.fillRoundedRect(-16, iconY - 12, 32, 24, 6);
    bg.lineStyle(1, Colors.ACCENT_GREEN, 0.3);
    bg.strokeRoundedRect(-16, iconY - 12, 32, 24, 6);
    this.add(bg);

    this.playButton = this.scene.add.image(0, iconY, "ui_play");
    this.playButton.setScale(0.3);
    this.playButton.setTint(Colors.ACCENT_GREEN);
    this.playButton.setDepth(Depth.STATE_ICON);
    this.playButton.setInteractive({ useHandCursor: true });
    this.playButton.on("pointerdown", () =>
      this.emit("start-production", this),
    );
    this.add(this.playButton);

    // Store bg ref for cleanup
    (this.playButton as any)._bg = bg;
  }

  private showProgressArc(): void {
    // Just show clock + arc, no separate click target during production
    const iconY = this.iconAnchorY;
    this.playButton = this.scene.add.image(0, iconY, "ui_clock");
    this.playButton.setScale(0.3);
    this.playButton.setDepth(Depth.STATE_ICON);
    this.add(this.playButton);
  }

  private drawProgressArc(pct: number): void {
    this.progressArc.clear();
    const cx = 0;
    const cy = this.iconAnchorY;
    const r = 16;

    this.progressArc.lineStyle(3, 0x333333, 0.5);
    this.progressArc.strokeCircle(cx, cy, r);

    if (pct > 0) {
      this.progressArc.lineStyle(3, Colors.ACCENT_GREEN, 1);
      this.progressArc.beginPath();
      this.progressArc.arc(
        cx,
        cy,
        r,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * pct,
        false,
      );
      this.progressArc.strokePath();
    }
  }

  /** Show claimable resource icon — clicking it collects */
  private showClaimReady(): void {
    // Stop idle animation so building is static while waiting for claim
    if (this.sprite.anims.isPlaying) {
      this.sprite.stop();
    }
    const iconY = this.iconAnchorY - 6;
    const resKey = ResourceIcon[this.def.resourceType] ?? "res_earth";

    // Subtle glow behind
    this.claimGlow = this.scene.add.image(0, iconY, "ui_glow");
    this.claimGlow.setScale(0.25);
    this.claimGlow.setTint(Colors.GLOW_CLAIM);
    this.claimGlow.setAlpha(0.4);
    this.claimGlow.setDepth(Depth.BUILDING_FX);
    this.add(this.claimGlow);
    this.pulseTween = tweenPulseScale(
      this.scene,
      this.claimGlow,
      0.45,
      CLAIM_PULSE_DURATION,
    );

    // Resource icon — this is the click target
    this.claimIcon = this.scene.add.image(0, iconY, resKey);
    this.claimIcon.setScale(1.8);
    this.claimIcon.setDepth(Depth.STATE_ICON);
    this.claimIcon.setInteractive({ useHandCursor: true });
    this.claimIcon.on("pointerdown", () => this.emit("claim-resources", this));
    this.add(this.claimIcon);

    tweenIdleBob(this.scene, this.claimIcon, 4, 1000);
  }

  private showUpgradeIcon(): void {
    this.playButton = this.scene.add.image(
      0,
      -this.sprite.displayHeight - 15,
      "ui_upgrade",
    );
    this.playButton.setTint(Colors.GLOW_UPGRADE);
    this.playButton.setScale(0.45);
    this.playButton.setDepth(Depth.STATE_ICON);
    this.add(this.playButton);
    tweenIdleBob(this.scene, this.playButton, 5, 1000);
  }
}
