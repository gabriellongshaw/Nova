import { World } from './world.js';
import { Particles } from './particles.js';
import { fitStage } from './stage.js';
import { drawShip, drawLaser } from './ship.js';
import { FOES, makeRock, drawFoe, drawPickup } from './foes.js';
import { readPalette } from '../core/theme.js';
import { paletteFor } from '../core/cosmetics.js';
import { currentLook } from './look.js';
import { clamp, rand } from '../core/utils.js';
import { audio } from '../core/audio.js';

const SHIP_R = 10;
const SHIP_SPEED = 300;
const FIRE_GAP = 0.27;
const RAPID_GAP = 0.13;
const BULLET_SPEED = 560;
const FOE_SHOT_SPEED = 190;
const START_LIVES = 3;
const MAX_LIVES = 5;
const POWER_TIME = 9;
const INVULN = 1.6;
const POINTS_CAP = 5;

export const MAX_POINTS = POINTS_CAP;

const hit = (a, b, r) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < r * r;

export class Game {
  constructor(canvas, hooks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.hooks = hooks;
    this.best = hooks.best || 0;
    this.look = currentLook();
    this.world = new World(this.look.world);
    this.world.bindSky(mode => {
      document.documentElement.dataset.sky = mode;
    });
    this.basePalette = readPalette();
    this.palette = paletteFor(this.basePalette, this.look);
    this.particles = new Particles();
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.held = { left: false, right: false, up: false, down: false };
    this.time = 0;
    this.last = 0;
    this.state = 'ready';
    this.frame = this.frame.bind(this);
    this.resize();
    this.reset();
    requestAnimationFrame(t => {
      this.last = t;
      this.frame(t);
    });
  }

  resize() {
    this.view = fitStage(this.canvas);
    this.world.resize(this.view.viewW, this.view.viewH);
    if (this.ship) this.clampShip();
  }

  setLook() {
    this.look = currentLook();
    this.world.setTheme(this.look.world);
    this.setPalette();
  }

  setPalette() {
    this.basePalette = readPalette();
    this.palette = paletteFor(this.basePalette, this.look);
  }

  reset() {
    const v = this.view;
    this.score = -1;
    this.kills = 0;
    this.pickups = 0;
    this.lives = START_LIVES;
    this.ship = { x: v.viewW / 2, y: v.viewH - 120, tilt: 0 };
    this.bullets = [];
    this.foes = [];
    this.shots = [];
    this.drops = [];
    this.power = { spread: 0, rapid: 0 };
    this.shield = false;
    this.inv = 0;
    this.fire = 0.2;
    this.elapsed = 0;
    this.spawn = 0.9;
    this.shake = 0;
    this.flash = 0;
    this.seed = 1;
    this.particles.clear();
    this.state = 'ready';
    this.emitScore(0);
    this.hooks.onLives?.(this.lives);
  }

  start() {
    this.reset();
    this.state = 'playing';
  }

  pause() {
    if (this.state !== 'playing') return false;
    this.state = 'paused';
    this.held = { left: false, right: false, up: false, down: false };
    return true;
  }

  resume() {
    if (this.state === 'paused') this.state = 'playing';
  }

  hold(name, down) {
    if (name in this.held) this.held[name] = down;
  }

  toLogical(x, y) {
    return { x: x / this.view.scale, y: y / this.view.scale };
  }

  drag(dx, dy) {
    if (this.state !== 'playing') return;
    this.ship.x += dx / this.view.scale;
    this.ship.y += dy / this.view.scale;
    this.clampShip();
  }

  follow(x, y) {
    if (this.state !== 'playing') return;
    const p = this.toLogical(x, y);
    this.target = { x: p.x, y: p.y - 64 };
  }

  release() {
    this.target = null;
  }

  clampShip() {
    const v = this.view;
    this.ship.x = clamp(this.ship.x, v.fieldX0 + 16, v.fieldX1 - 16);
    this.ship.y = clamp(this.ship.y, v.viewH * 0.3, v.viewH - 34);
  }

  emitScore(value) {
    if (value === this.score) return;
    this.score = value;
    this.hooks.onScore(value);
  }

  spawnFoe(type, x, y) {
    const spec = FOES[type];
    const foe = { type, kind: spec.kind, r: spec.r, hp: spec.hp, points: spec.points, x, y, vx: 0, vy: 0, age: 0, hit: 0, angle: 0, spin: 0, baseX: x, phase: rand(0, 6.28), shot: rand(0.8, 1.4), stay: 0 };
    if (spec.kind === 'rock') {
      foe.shape = makeRock(this.seed++);
      foe.spin = rand(-1.4, 1.4);
    }
    this.foes.push(foe);
    return foe;
  }

  director(dt) {
    this.elapsed += dt;
    this.spawn -= dt;
    if (this.spawn > 0) return;
    const t = this.elapsed;
    const v = this.view;
    this.spawn = Math.max(0.2, 1.05 - t * 0.0085) * rand(0.8, 1.2);
    const speed = 1 + Math.min(t / 80, 2.2);
    const margin = 34;
    const x = rand(v.fieldX0 + margin, v.fieldX1 - margin);
    const scoutW = t > 10 ? Math.min(0.4, (t - 10) / 80) : 0;
    const gunCap = t > 120 ? 3 : 2;
    const gunW = t > 30 && this.foes.filter(f => f.type === 'gunship').length < gunCap ? Math.min(0.25, (t - 30) / 150) : 0;
    const roll = Math.random();
    if (roll < gunW) {
      const f = this.spawnFoe('gunship', x, -30);
      f.vy = 90;
      f.stay = rand(7, 10);
      return;
    }
    if (roll < gunW + scoutW) {
      const f = this.spawnFoe('scout', x, -24);
      f.vy = 95 * speed;
      return;
    }
    const big = Math.min(0.35, 0.12 + t / 300);
    const r = Math.random();
    const type = r < big ? 'rockL' : r < big + 0.38 ? 'rockM' : 'rockS';
    const f = this.spawnFoe(type, x, -40);
    const factor = type === 'rockS' ? 1.2 : type === 'rockM' ? 1 : 0.8;
    f.vy = rand(70, 120) * speed * factor;
    f.vx = rand(-35, 35);
  }

  fireShots(dt) {
    this.fire -= dt;
    if (this.fire > 0) return;
    this.fire = this.power.rapid > 0 ? RAPID_GAP : FIRE_GAP;
    const { x, y } = this.ship;
    const angles = this.power.spread > 0 ? [-0.2, 0, 0.2] : [0];
    for (const a of angles) {
      this.bullets.push({ x: x + Math.sin(a) * 6, y: y - 22, vx: Math.sin(a) * BULLET_SPEED, vy: -Math.cos(a) * BULLET_SPEED, a });
    }
    audio.sfx('shoot');
  }

  killFoe(f) {
    this.kills++;
    this.emitScore(this.score + f.points);
    audio.sfx('boom');
    const colors = f.kind === 'rock' ? ['#7c7a99', '#4b4a66', '#c4c2e0'] : f.kind === 'scout' ? ['#ef4444', '#fde68a', '#991b1b'] : ['#a855f7', '#fde047', '#581c87'];
    for (const color of colors) {
      this.particles.emit(f.x, f.y, Math.ceil(f.r / 4), { s0: 50, s1: 220, l0: 0.3, l1: 0.7, z0: 1.5, z1: 3.5, color });
    }
    const chance = f.type === 'gunship' ? 0.5 : f.type === 'rockL' ? 0.12 : f.type === 'scout' ? 0.08 : f.type === 'rockM' ? 0.07 : 0.03;
    if (Math.random() < chance) {
      const types = this.lives < MAX_LIVES ? ['spread', 'spread', 'spread', 'rapid', 'rapid', 'rapid', 'shield', 'shield', 'heart', 'heart'] : ['spread', 'rapid', 'shield'];
      this.drops.push({ x: f.x, y: f.y, type: types[Math.floor(Math.random() * types.length)] });
    }
  }

  hurt() {
    if (this.inv > 0) return;
    if (this.shield) {
      this.shield = false;
      this.inv = 0.8;
      audio.sfx('shield');
      this.particles.emit(this.ship.x, this.ship.y, 10, { s0: 60, s1: 180, l0: 0.3, l1: 0.5, z0: 2, z1: 3, color: '#a78bfa' });
      return;
    }
    this.lives--;
    this.hooks.onLives?.(this.lives);
    this.inv = INVULN;
    this.shake = this.reducedMotion ? 0 : 0.8;
    this.flash = this.reducedMotion ? 0 : 0.7;
    audio.sfx('hurt');
    try {
      navigator.vibrate?.(30);
    } catch {}
    if (this.lives <= 0) this.die();
  }

  die() {
    this.state = 'over';
    const { x, y } = this.ship;
    audio.sfx('hit');
    for (const color of [this.palette.runner, this.palette.runnerDark, '#fde68a', '#f97316']) {
      this.particles.emit(x, y, 14, { s0: 60, s1: 320, l0: 0.5, l1: 1.1, z0: 2, z1: 5, color });
    }
    this.shake = this.reducedMotion ? 0 : 1;
    const isBest = this.score > this.best;
    if (isBest) this.best = this.score;
    this.hooks.onOver({ score: this.score, best: this.best, isBest, kills: this.kills, pickups: this.pickups });
  }

  collect(p) {
    this.pickups++;
    audio.sfx('pickup');
    if (p.type === 'heart') {
      this.lives = Math.min(MAX_LIVES, this.lives + 1);
      this.hooks.onLives?.(this.lives);
    } else if (p.type === 'shield') this.shield = true;
    else this.power[p.type] = POWER_TIME;
    this.particles.emit(p.x, p.y, 8, { s0: 40, s1: 140, l0: 0.3, l1: 0.5, z0: 1.5, z1: 3, color: '#ffffff' });
  }

  update(dt) {
    const v = this.view;
    const s = this.ship;
    const ax = (this.held.right ? 1 : 0) - (this.held.left ? 1 : 0);
    const ay = (this.held.down ? 1 : 0) - (this.held.up ? 1 : 0);
    const px = s.x;
    if (ax || ay) {
      const len = Math.hypot(ax, ay);
      s.x += (ax / len) * SHIP_SPEED * dt;
      s.y += (ay / len) * SHIP_SPEED * dt;
    }
    if (this.target) {
      const k = Math.min(1, dt * 14);
      s.x += (this.target.x - s.x) * k;
      s.y += (this.target.y - s.y) * k;
    }
    this.clampShip();
    s.tilt += (clamp((s.x - px) / Math.max(dt, 0.001) / SHIP_SPEED, -1, 1) - s.tilt) * Math.min(1, dt * 10);
    this.inv = Math.max(0, this.inv - dt);
    this.power.spread = Math.max(0, this.power.spread - dt);
    this.power.rapid = Math.max(0, this.power.rapid - dt);
    this.director(dt);
    this.fireShots(dt);

    for (const b of this.bullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    this.bullets = this.bullets.filter(b => b.y > -30 && b.x > -30 && b.x < v.viewW + 30);

    for (const f of this.foes) {
      f.age += dt;
      f.hit = Math.max(0, f.hit - dt);
      f.angle += f.spin * dt;
      if (f.kind === 'scout') {
        f.x = f.baseX + Math.sin(f.age * 2.2 + f.phase) * 55;
        f.y += f.vy * dt;
      } else if (f.kind === 'gunship') {
        if (f.age < f.stay) {
          f.y += Math.max(0, 110 - f.y) > 1 ? f.vy * dt : 0;
          f.x = clamp(f.baseX + Math.sin(f.age * 0.9 + f.phase) * 90, v.fieldX0 + 30, v.fieldX1 - 30);
          f.shot -= dt;
          if (f.shot <= 0) {
            f.shot = Math.max(0.6, 1.7 - this.elapsed * 0.006);
            const dx = s.x - f.x;
            const dy = s.y - f.y;
            const len = Math.hypot(dx, dy) || 1;
            const shotSpeed = FOE_SHOT_SPEED + Math.min(this.elapsed, 150);
            this.shots.push({ x: f.x, y: f.y + 14, vx: (dx / len) * shotSpeed, vy: (dy / len) * shotSpeed });
          }
        } else {
          f.y -= 140 * dt;
        }
      } else {
        f.x += f.vx * dt;
        f.y += f.vy * dt;
      }
    }

    for (const b of this.bullets) {
      for (const f of this.foes) {
        if (f.hp <= 0 || !hit(b, f, f.r + 4)) continue;
        f.hp--;
        f.hit = 0.1;
        b.y = -100;
        if (f.hp <= 0) this.killFoe(f);
        else audio.sfx('tick');
        break;
      }
    }
    this.foes = this.foes.filter(f => f.hp > 0 && f.y < v.viewH + 60 && f.y > -80 && f.x > v.fieldX0 - 60 && f.x < v.fieldX1 + 60);

    for (const f of this.foes) {
      if (this.state === 'playing' && hit(f, s, f.r * 0.85 + SHIP_R)) {
        if (f.type !== 'gunship') f.hp = 0;
        this.particles.emit(f.x, f.y, 8, { s0: 50, s1: 200, l0: 0.3, l1: 0.6, z0: 1.5, z1: 3, color: '#fde68a' });
        this.hurt();
      }
    }

    for (const e of this.shots) {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (this.state === 'playing' && hit(e, s, SHIP_R + 4)) {
        e.y = v.viewH + 100;
        this.hurt();
      }
    }
    this.shots = this.shots.filter(e => e.y > -30 && e.y < v.viewH + 30 && e.x > -30 && e.x < v.viewW + 30);

    for (const p of this.drops) {
      p.y += 70 * dt;
      if (hit(p, s, 26)) {
        p.y = v.viewH + 100;
        this.collect(p);
      }
    }
    this.drops = this.drops.filter(p => p.y < v.viewH + 30);

    const flameY = s.y + 22;
    if (Math.random() < dt * 40) this.particles.emit(s.x, flameY, 1, { a0: Math.PI * 0.4, a1: Math.PI * 0.6, s0: 60, s1: 120, l0: 0.15, l1: 0.3, z0: 1, z1: 2, color: this.palette.trailOuter });
  }

  frame(now) {
    const dt = Math.min((now - this.last) / 1000, 0.05);
    this.last = now;
    if (this.state !== 'paused') {
      this.time += dt;
      this.world.update(dt, this.state === 'playing' ? 1 + Math.min(this.elapsed / 120, 1) : 0.6);
      if (this.state === 'playing') this.update(dt);
      else if (this.state === 'ready') this.ship.y = this.view.viewH - 120 + Math.sin(this.time * 2.4) * 4;
      this.particles.update(dt);
      this.shake = Math.max(0, this.shake - dt * 2.5);
      this.flash = Math.max(0, this.flash - dt * 3.5);
    }
    this.draw();
    requestAnimationFrame(this.frame);
  }

  draw() {
    const ctx = this.ctx;
    const v = this.view;
    ctx.setTransform(v.pxScale, 0, 0, v.pxScale, 0, 0);
    if (this.shake > 0) ctx.translate((Math.random() - 0.5) * this.shake * 8, (Math.random() - 0.5) * this.shake * 8);
    this.world.draw(ctx);
    if (v.fieldX0 > 1) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(-40, -40, v.fieldX0 + 40, v.viewH + 80);
      ctx.fillRect(v.fieldX1, -40, v.viewW - v.fieldX1 + 40, v.viewH + 80);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(v.fieldX0 - 1, 0, 1, v.viewH);
      ctx.fillRect(v.fieldX1, 0, 1, v.viewH);
    }
    const palette = this.look.skin.rainbow || this.look.trail.rainbow || this.look.laser.rainbow ? paletteFor(this.basePalette, this.look, this.time) : this.palette;
    for (const p of this.drops) drawPickup(ctx, p, this.time);
    for (const f of this.foes) drawFoe(ctx, f);
    for (const e of this.shots) {
      ctx.fillStyle = '#ff5d5d';
      ctx.beginPath();
      ctx.arc(e.x, e.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe1e1';
      ctx.beginPath();
      ctx.arc(e.x, e.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const b of this.bullets) drawLaser(ctx, b.x, b.y, palette, b.a);
    this.particles.draw(ctx);
    if (this.state !== 'over') {
      const blink = this.inv > 0 && Math.floor(this.time * 14) % 2 === 0;
      drawShip(ctx, palette, { x: this.ship.x, y: this.ship.y, tilt: this.ship.tilt, time: this.time, alpha: blink ? 0.35 : 1 });
      if (this.shield) {
        ctx.strokeStyle = '#a78bfa';
        ctx.lineWidth = 2.5;
        ctx.globalAlpha = 0.6 + Math.sin(this.time * 8) * 0.25;
        ctx.beginPath();
        ctx.arc(this.ship.x, this.ship.y, 28, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
    if (this.flash > 0) {
      ctx.globalAlpha = this.flash * 0.35;
      ctx.fillStyle = '#ff4d4d';
      ctx.fillRect(-30, -30, v.viewW + 60, v.viewH + 60);
      ctx.globalAlpha = 1;
    }
  }
}