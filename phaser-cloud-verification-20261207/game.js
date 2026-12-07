'use strict';
(() => {
  const status = document.getElementById('status');
  if (!window.Phaser) {
    status.textContent = 'Phaser 載入失敗，請確認網路連線。';
    return;
  }
  const WORLD = { width: 1800, height: 1200 };
  const SPEED = 240;
  const ATTACK_RANGE = 82;
  const directions = new Set();
  const pointers = new Map();
  let activeScene;
  const state = () => activeScene ? {
    version: Phaser.VERSION,
    ready: true,
    x: Math.round(activeScene.player.x),
    y: Math.round(activeScene.player.y),
    cameraX: Math.round(activeScene.cameras.main.scrollX),
    cameraY: Math.round(activeScene.cameras.main.scrollY),
    targetHP: activeScene.targetHP,
    attacks: activeScene.attacks,
    worldWidth: WORLD.width,
    worldHeight: WORLD.height,
    viewWidth: activeScene.cameras.main.width
  } : { ready: false };

  class VerificationScene extends Phaser.Scene {
    constructor() { super('verification'); }
    create() {
      this.physics.world.setBounds(0, 0, WORLD.width, WORLD.height);
      const grid = this.add.graphics();
      grid.fillStyle(0x20394a).fillRect(0, 0, WORLD.width, WORLD.height);
      grid.lineStyle(1, 0x385364, 0.6);
      for (let x = 0; x <= WORLD.width; x += 64) grid.lineBetween(x, 0, x, WORLD.height);
      for (let y = 0; y <= WORLD.height; y += 64) grid.lineBetween(0, y, WORLD.width, y);
      this.targetHP = 3;
      this.attacks = 0;
      this.lastAttack = -1000;
      this.player = this.add.rectangle(160, 210, 34, 42, 0x5ee5c0);
      this.physics.add.existing(this.player);
      this.player.body.setCollideWorldBounds(true);
      this.target = this.add.rectangle(290, 210, 40, 40, 0xffa35c);
      const obstacle = this.add.rectangle(440, 210, 48, 156, 0x8595a3);
      this.physics.add.existing(obstacle, true);
      this.physics.add.collider(this.player, obstacle);
      this.add.text(12, 12, '1800 × 1200 世界座標', { fontSize: '18px', color: '#c8dfea' });
      this.cameras.main.setBounds(0, 0, WORLD.width, WORLD.height);
      this.cameras.main.startFollow(this.player, true, 0.14, 0.14);
      this.cursors = this.input.keyboard.createCursorKeys();
      this.keys = this.input.keyboard.addKeys('W,A,S,D');
      this.input.keyboard.on('keydown-SPACE', () => this.attack());
      activeScene = this;
      this.events.once('shutdown', () => { if (activeScene === this) activeScene = null; });
    }
    attack() {
      if (this.time.now - this.lastAttack < 250) return;
      this.lastAttack = this.time.now;
      this.attacks += 1;
      const distance = Phaser.Math.Distance.Between(this.player.x, this.player.y, this.target.x, this.target.y);
      if (this.targetHP > 0 && distance <= ATTACK_RANGE) {
        this.targetHP -= 1;
        this.target.setAlpha(this.targetHP ? 1 : 0.2);
      }
      const effect = this.add.circle(this.player.x, this.player.y, ATTACK_RANGE, 0xaaffd9, 0.16);
      this.tweens.add({ targets: effect, alpha: 0, duration: 160, onComplete: () => effect.destroy() });
    }
    update() {
      const dx = Number(this.cursors.right.isDown || this.keys.D.isDown || directions.has('right')) -
        Number(this.cursors.left.isDown || this.keys.A.isDown || directions.has('left'));
      const dy = Number(this.cursors.down.isDown || this.keys.S.isDown || directions.has('down')) -
        Number(this.cursors.up.isDown || this.keys.W.isDown || directions.has('up'));
      const velocity = new Phaser.Math.Vector2(dx, dy);
      if (velocity.lengthSq()) velocity.normalize().scale(SPEED);
      this.player.body.setVelocity(velocity.x, velocity.y);
      const info = state();
      const statusText = `Phaser ${info.version} ｜玩家 (${info.x}, ${info.y}) ｜目標 HP ${info.targetHP} / 3 ｜鏡頭 X ${info.cameraX}`;
      if (status.textContent !== statusText) status.textContent = statusText;
    }
  }

  function release(pointerId) {
    const dir = pointers.get(pointerId);
    if (!dir) return;
    pointers.delete(pointerId);
    if (![...pointers.values()].includes(dir)) directions.delete(dir);
  }
  document.querySelectorAll('[data-dir]').forEach(button => {
    button.addEventListener('pointerdown', event => {
      event.preventDefault();
      const direction = button.dataset.dir;
      pointers.set(event.pointerId, direction);
      directions.add(direction);
      button.setPointerCapture(event.pointerId);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(type, event => release(event.pointerId));
    }
  });
  window.addEventListener('blur', () => { pointers.clear(); directions.clear(); });
  document.getElementById('attack').addEventListener('click', () => activeScene?.attack());
  document.getElementById('reset').addEventListener('click', () => {
    pointers.clear();
    directions.clear();
    activeScene?.scene.restart();
  });
  // Read-only state endpoint for automated browser smoke tests.
  Object.defineProperty(window, '__phaserVerification', { value: state, writable: false });
  new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: 800,
    height: 450,
    backgroundColor: '#20394a',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    physics: { default: 'arcade', arcade: { debug: false } },
    scene: VerificationScene
  });
})();
