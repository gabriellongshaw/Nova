import { World } from '../components/world.js';
import { drawShip, drawLaser } from '../components/ship.js';
import { fitStage } from '../components/stage.js';
import { mountSound } from '../components/sound.js';
import { mountVersion } from '../components/version.js';
import { readPalette, onThemeChange, detectTouch } from '../core/theme.js';
import { initGraphics } from '../core/graphics.js';
import { initPageFadeIn, navigateTo } from '../core/transition.js';
import { initAudio } from '../core/audio.js';
import { paletteFor } from '../core/cosmetics.js';
import { profile } from '../core/profile.js';
import { mountAccount } from '../components/account.js';
import { mountGameMenu } from '../components/game-menu.js';
import { currentLook } from '../components/look.js';
import { initGamepadNav } from '../core/controls.js';

document.addEventListener('DOMContentLoaded', () => {
  detectTouch();
  initGraphics();
  initPageFadeIn();
  initGamepadNav();
  initAudio(1);
  profile.init();
  mountAccount(document.getElementById('account'), './');
  mountGameMenu(document.querySelector('.home-nav'));
  mountSound(document.querySelector('.home-tools'), { first: true });
  mountVersion(document.querySelector('.credits-container'), { href: 'announcements/', inline: true });

  const bestEl = document.getElementById('home-best');
  const showStats = () => {
    const best = profile.bestScore;
    const { coins } = profile.state;
    bestEl.textContent = best > 0 || coins > 0 ? `Best ${best} · ${coins} coins` : '';
  };
  const badge = document.getElementById('quests-badge');
  const showBadge = () => {
    const ready = profile.readyQuests();
    badge.textContent = ready;
    badge.classList.toggle('hidden', ready === 0);
  };
  const friendsBadge = document.getElementById('friends-badge');
  let socialFetched = false;
  const showFriendsBadge = async () => {
    const { status, syncing } = profile.session;
    if (status !== 'in') {
      socialFetched = false;
      friendsBadge.classList.add('hidden');
      return;
    }
    if (syncing || socialFetched || !profile.social) return;
    socialFetched = true;
    try {
      const out = await profile.api('social');
      const waiting = out.incoming.length + out.gifts.length;
      friendsBadge.textContent = waiting;
      friendsBadge.classList.toggle('hidden', waiting === 0);
    } catch {
      socialFetched = false;
    }
  };
  profile.subscribe(showFriendsBadge);
  profile.subscribe(showStats);
  profile.subscribe(showBadge);
  profile.refreshQuests();
  showStats();
  showBadge();

  const canvas = document.getElementById('home-canvas');
  const ctx = canvas.getContext('2d');
  let look = currentLook();
  const world = new World(look.world);
  world.bindSky(mode => {
    document.documentElement.dataset.sky = mode;
  });
  let basePalette = readPalette();
  let palette = paletteFor(basePalette, look);
  let view;
  let time = 0;
  let last = performance.now();
  let fireIn = 0;
  let bolts = [];

  const resize = () => {
    view = fitStage(canvas);
    world.resize(view.viewW, view.viewH);
  };

  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    time += dt;
    world.update(dt, 1);
    const x = view.viewW / 2 + Math.sin(time * 0.8) * Math.min(view.viewW * 0.3, 90);
    const y = Math.max(view.viewH * 0.66, view.viewH - 170) + Math.sin(time * 2) * 5;
    fireIn -= dt;
    if (fireIn <= 0) {
      fireIn = 0.32;
      bolts.push({ x, y: y - 24 });
    }
    for (const b of bolts) b.y -= 520 * dt;
    bolts = bolts.filter(b => b.y > -30);
    const p = look.skin.rainbow || look.trail.rainbow || look.laser.rainbow ? paletteFor(basePalette, look, time) : palette;
    ctx.setTransform(view.pxScale, 0, 0, view.pxScale, 0, 0);
    world.draw(ctx);
    for (const b of bolts) drawLaser(ctx, b.x, b.y, p);
    drawShip(ctx, p, { x, y, time, tilt: Math.cos(time * 0.8) * 0.5 });
    requestAnimationFrame(frame);
  }

  resize();
  window.addEventListener('resize', resize);
  profile.subscribe(() => {
    const next = currentLook();
    if (JSON.stringify(next) === JSON.stringify(look)) return;
    look = next;
    world.setTheme(look.world);
    basePalette = readPalette();
    palette = paletteFor(basePalette, look);
  });
  onThemeChange(() => {
    basePalette = readPalette();
    palette = paletteFor(basePalette, look);
  });
  requestAnimationFrame(frame);

  for (const link of document.querySelectorAll('#play-btn, #shop-btn, #quests-btn, #board-btn, #friends-btn, #polls-btn, #announcements-btn')) {
    link.addEventListener('click', e => {
      e.preventDefault();
      navigateTo(link.getAttribute('href'));
    });
    link.addEventListener('touchstart', () => link.classList.add('hover'), { passive: true });
    link.addEventListener('touchend', () => link.classList.remove('hover'), { passive: true });
    link.addEventListener('touchcancel', () => link.classList.remove('hover'), { passive: true });
  }
});