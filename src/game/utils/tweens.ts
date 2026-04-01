import Phaser from "phaser";

/** Reusable tween factories */
export function tweenIdleBob(
  scene: Phaser.Scene,
  target: Phaser.GameObjects.GameObject,
  amplitude = 2,
  duration = 1800,
): Phaser.Tweens.Tween {
  return scene.tweens.add({
    targets: target,
    y: `-=${amplitude}`,
    duration: duration / 2,
    yoyo: true,
    repeat: -1,
    ease: "Sine.easeInOut",
  });
}

export function tweenPulseScale(
  scene: Phaser.Scene,
  target: Phaser.GameObjects.GameObject,
  maxScale = 1.08,
  duration = 600,
): Phaser.Tweens.Tween {
  return scene.tweens.add({
    targets: target,
    scaleX: maxScale,
    scaleY: maxScale,
    duration: duration / 2,
    yoyo: true,
    repeat: -1,
    ease: "Sine.easeInOut",
  });
}

export function tweenFloatUp(
  scene: Phaser.Scene,
  target: Phaser.GameObjects.GameObject,
  distance = 40,
  duration = 800,
): Phaser.Tweens.Tween {
  return scene.tweens.add({
    targets: target,
    y: `-=${distance}`,
    alpha: 0,
    duration,
    ease: "Cubic.easeOut",
    onComplete: () => {
      (target as Phaser.GameObjects.Sprite).destroy();
    },
  });
}

export function tweenPopIn(
  scene: Phaser.Scene,
  target: Phaser.GameObjects.GameObject,
  duration = 200,
): Phaser.Tweens.Tween {
  (target as Phaser.GameObjects.Sprite).setScale(0);
  return scene.tweens.add({
    targets: target,
    scaleX: 1,
    scaleY: 1,
    duration,
    ease: "Back.easeOut",
  });
}

/** Animate an object along a set of world-space waypoints */
export function tweenAlongPath(
  scene: Phaser.Scene,
  target: Phaser.GameObjects.GameObject,
  waypoints: { x: number; y: number }[],
  speed: number,
  onComplete?: () => void,
): Phaser.Tweens.TweenChain | null {
  if (waypoints.length < 2) return null;

  const tweenConfigs: Phaser.Types.Tweens.TweenBuilderConfig[] = [];
  for (let i = 1; i < waypoints.length; i++) {
    const prev = waypoints[i - 1];
    const next = waypoints[i];
    const dist = Phaser.Math.Distance.Between(prev.x, prev.y, next.x, next.y);
    const dur = (dist / speed) * 1000;
    tweenConfigs.push({
      targets: target,
      x: next.x,
      y: next.y,
      duration: dur,
      ease: "Linear",
    });
  }

  return scene.tweens.chain({
    tweens: tweenConfigs,
    onComplete,
  });
}
