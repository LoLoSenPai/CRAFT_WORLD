import Phaser from "phaser";

export class BootScene extends Phaser.Scene {
  constructor() {
    super("BootScene");
  }

  create(): void {
    // Wait for the web font to be ready before proceeding
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        this.scene.start("PreloadScene");
      });
    } else {
      this.scene.start("PreloadScene");
    }
  }
}
