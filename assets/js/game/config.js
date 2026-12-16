export const GAME = {
  id: 'nova',
  name: 'Nova',
  author: 'Gabriel Longshaw',

  title: 'Nova | Space Shooter Game',
  description: 'A fast space shooter. Fly your ship, blast asteroids and aliens, grab power-ups, earn coins, unlock ships, trails, lasers and worlds, and climb the leaderboard.',
  manifestDescription: 'A fast space shooter. Blast asteroids and aliens, earn coins, shop for ships, trails, lasers and worlds, and climb the leaderboard.',
  keywords: 'Nova, space shooter, shoot em up, spaceship game, web game, browser game, Gabriel Longshaw',
  tagline: "Fly. Shoot. Survive.",
  siteUrl: 'https://www.gabriellongshaw.co.uk/projects/Nova/',
  preview: { width: 1200, height: 630, alt: 'Nova: a silver spaceship firing lasers at asteroids with a Play button' },
  orientation: null,

  playPath: 'play/',
  guide: false,

  theme: { light: '#f5f3ff', dark: '#0d0b1f', accent: '#6366f1' },
  toast: {
    light: '--bg:#ffffff;--fg:#1e1b4b;--meta:rgba(30,27,75,.7);--line:#ddd6fe;--soft:#ede9fe;--soft-hover:#ddd6fe;--accent:#4338ca;--on-accent:#ffffff;--shadow:0 10px 30px rgba(99,102,241,.22),0 2px 8px rgba(30,27,75,.08)',
    dark: '--bg:#1c1840;--fg:#e0e7ff;--meta:rgba(224,231,255,.6);--line:#2f2a63;--soft:#201c4a;--soft-hover:#2b2660;--accent:#818cf8;--on-accent:#0d0b1f;--shadow:0 10px 30px rgba(0,0,0,.45),0 2px 8px rgba(0,0,0,.3)'
  },

  firestore: false,
  apiUrl: 'https://nova-weld-three.vercel.app/api/game',
  origins: ['https://nova-weld-three.vercel.app'],

  csp: { play: null },

  release: { repo: 'gabriellongshaw/Nova', tagPrefix: 'v' },

  copy: {
    players: 'players',
    lookDesc: 'Your ship colour, trail, lasers and world',
    lookAria: 'Ship look',
    shopDescription: 'Customise your Nova ship with colours, trails, lasers and worlds.'
  },
  messages: {
    saveError: {
      anon: 'Guest saves are not enabled yet. Sign in to save your coins.',
      server: 'The server could not load your save. Try again soon.',
      offline: 'Could not reach the server. Check your connection.'
    }
  },

  overrides: []
};