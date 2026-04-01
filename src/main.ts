import Phaser from "phaser";
import { createGameConfig } from "@game/config/game-config";
import { BootScene } from "@game/scenes/BootScene";
import { PreloadScene } from "@game/scenes/PreloadScene";
import { GameScene } from "@game/scenes/GameScene";
import { HudScene } from "@game/scenes/HudScene";

const config = createGameConfig([BootScene, PreloadScene, GameScene, HudScene]);
new Phaser.Game(config);
