// ============================================================
// AfterBots — Generative Trait Engine v2 "Riso Chalk"
// Chalk-line bot + optional companion. v2 keeps the hand-drawn chalk line but
// adds colour and depth: a bodyColor trait (riso-style offset fills with
// halftone shading, rare gold/obsidian finishes), pastel and midnight
// backgrounds with a soft halo, chunkier proportions, outlined tube limbs,
// filled hands/feet, drop + ground shadows, blush and glowing coloured eyes.
// Usage:
//   Node:    const { generatePiece, generateBatch } = require('./generator.js');
//   Browser: inlined into index.html by build.js -> window.AfterBotsGen
// ============================================================

// ---------- live head movement (same eight moves in every generator) ----------
// One of: sway, nod, bobble(head), look_around, double_take, hop, tick_tock, shake, each with its own
// speed, size and timing from r (a separate seeded stream, so still art never changes). Every move is
// eased (spline) and unhurried: no snapping, no fast jitter.
// k scales distances, s scales angles (head-only compositions swing less). Returns { open, close };
// the same pair can wrap several layers (e.g. hair behind the body) and they move in step.
var LIVE_HEAD_MOVES = ['sway', 'nod', 'bobble', 'look_around', 'double_take', 'hop', 'tick_tock', 'shake'];
function liveHeadMove(r, px, py, k, s) {
  k = k || 1; s = s || 1;
  var kind = LIVE_HEAD_MOVES[Math.floor(r() * LIVE_HEAD_MOVES.length)], a = (2.5 + r() * 3.5) * s, ph = (r() * 3).toFixed(2);
  var fx = function (v) { return (+v).toFixed(2); };
  var sp = function (lo, hi) { return fx(lo + r() * (hi - lo)); };
  var even = function (n) { var t = []; for (var i = 0; i < n; i++) t.push(fx(i / (n - 1))); return t.join(';'); };
  var ease = function (n) { var t = []; for (var i = 0; i < n - 1; i++) t.push('0.45 0 0.55 1'); return t.join(';'); };
  var anim = function (type, list, dur, keys) {
    return '<animateTransform attributeName="transform" type="' + type + '" values="' + list.join(';') + '" keyTimes="' + (keys || even(list.length)) +
      '" calcMode="spline" keySplines="' + ease(list.length) + '" dur="' + dur + 's" begin="-' + ph + 's" repeatCount="indefinite"/>';
  };
  var rot = function (vals, dur, keys) { return anim('rotate', vals.map(function (v) { return fx(v) + ' ' + fx(px) + ' ' + fx(py); }), dur, keys); };
  var mov = function (vals, dur, keys) { return anim('translate', vals.map(function (v) { return fx(v[0] * k) + ' ' + fx(v[1] * k); }), dur, keys); };
  var ro = '', tr = '', d, kt;
  switch (kind) {
    case 'sway': ro = rot([-a, a, -a], sp(4.5, 7)); break;
    case 'nod': d = sp(3, 4.5); kt = '0;.2;.4;.55;.7;1'; ro = rot([0, a * 0.8, 0, a * 0.5, 0, 0], d, kt); tr = mov([[0, 0], [0, 2.5], [0, 0], [0, 1.5], [0, 0], [0, 0]], d, kt); break;
    case 'bobble': ro = rot([0, a * 1.4, -a, a * 0.6, -a * 0.3, 0, 0], sp(4, 5.5), '0;.12;.26;.4;.54;.68;1'); break;
    case 'look_around': d = sp(6, 9); kt = '0;.12;.38;.5;.76;.88;1'; ro = rot([0, -a * 1.2, -a * 1.2, a * 1.2, a * 1.2, 0, 0], d, kt); tr = mov([[0, 0], [-3, 0], [-3, 0], [3, 0], [3, 0], [0, 0], [0, 0]], d, kt); break;
    case 'double_take': ro = rot([0, 0, a * 0.8, 0, a * 1.8, a * 1.8, 0], sp(5, 7), '0;.3;.4;.5;.62;.82;1'); break;
    case 'hop': d = sp(2.4, 3.4); kt = '0;.25;.5;.6;.7;1'; tr = mov([[0, 0], [0, -6], [0, 0], [0, 1], [0, 0], [0, 0]], d, kt); ro = rot([0, -a * 0.35, 0, 0, 0, 0], d, kt); break;
    case 'tick_tock': ro = rot([-a, -a, a, a, -a], sp(3.5, 5), '0;.35;.5;.85;1'); break; // tilt, hold, tilt the other way, hold
    case 'shake': ro = rot([0, 0, -a * 0.8, a * 0.8, -a * 0.5, 0, 0], sp(4.5, 6), '0;.4;.5;.6;.7;.8;1'); break;
  }
  return { kind: kind, open: '<g data-move="' + kind + '">' + ro + '<g>' + tr, close: '</g></g>' };
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function weightedPick(rng, pool) {
  const total = pool.reduce((s, p) => s + p.weight, 0);
  let r = rng() * total;
  for (const p of pool) { if (r < p.weight) return p; r -= p.weight; }
  return pool[pool.length - 1];
}

// ---------- trait pools ----------
const TRAITS = {
  // Friendly or scary: scary bots draw from the darker half of the pools
  // (values tagged vibe:'friendly' are skipped, vibe:'scary' ones unlock) and
  // get haunted render passes. Rolled on its own RNG stream, so friendly bots
  // are exactly what they were before the vibe existed.
  vibe: [
    { id: 'friendly', weight: 65, rarity: 'common' },
    { id: 'scary',    weight: 35, rarity: 'common' }
  ],
  background: [
    { id: 'cream', hex: '#F4D6A8', weight: 42, rarity: 'common', vibe: 'friendly' },
    { id: 'white', hex: '#FFFFFF', weight: 38, rarity: 'common', vibe: 'friendly' },
    { id: 'black', hex: '#141414', weight: 12, rarity: 'rare', retired: true }, // retired: grey-black read washed out
    { id: 'deep_black', hex: '#000000', weight: 8, rarity: 'rare', retired: true }, // retired
    { id: 'midnight', hex: '#1B1F3B', weight: 8,  rarity: 'rare', retired: true }, // retired: navy read washed out
    { id: 'blood_night', hex: '#2e060b', weight: 10, rarity: 'rare', vibe: 'scary', retired: true }, // retired
    { id: 'concrete', hex: '#CFC3AD', weight: 34, rarity: 'common',   vibe: 'friendly' },
    { id: 'ash',      hex: '#A9B7C6', weight: 30, rarity: 'common',   vibe: 'friendly' },
    { id: 'sand',     hex: '#DEBC7E', weight: 28, rarity: 'common',   vibe: 'friendly' },
    { id: 'smog',     hex: '#9AAE93', weight: 24, rarity: 'uncommon', vibe: 'friendly' },
    { id: 'rust_haze',hex: '#D49564', weight: 20, rarity: 'uncommon', vibe: 'friendly' }
  ],
  bodyColor: [
    { id: 'classic',   weight: 6, rarity: 'common' },               // unfilled: the v1 look
    // warm, saturated palette (a few strong cool tones for contrast)
    { id: 'cobalt',    hex: '#2458FF', weight: 6, rarity: 'common' },
    { id: 'cherry',    hex: '#C8001E', weight: 4, rarity: 'uncommon' },
    { id: 'burgundy',  hex: '#8C0F2E', weight: 4, rarity: 'uncommon', retired: true }, // retired
    { id: 'espresso',  hex: '#5A2E1E', weight: 4, rarity: 'uncommon' },
    { id: 'matte_black', hex: '#111113', weight: 4, rarity: 'uncommon', matte: true }, // replaced forest green (same roll slot)
    { id: 'teal',      hex: '#009683', weight: 4, rarity: 'uncommon', retired: true }, // retired like plum (roll slot kept for seed stability)
    { id: 'petrol',    hex: '#00709E', weight: 4, rarity: 'uncommon', retired: true }, // retired
    { id: 'navy',      hex: '#172F9E', weight: 4, rarity: 'uncommon' },
    // plum is retired: kept only as a roll slot so other robots' colours stay seed-stable; a robot
    // that rolls it re-rolls to another colour (hidden from the trait panel)
    { id: 'plum',      hex: '#851C7E', weight: 4, rarity: 'uncommon', retired: true },
    { id: 'bitcoin_orange', hex: '#F07A0C', weight: 6, rarity: 'common' }, // replaced blue steel (same roll slot)
    { id: 'gunmetal',  hex: '#3B5068', weight: 6, rarity: 'common' },
    { id: 'black',     hex: '#1E1E24', weight: 5, rarity: 'common' },
    { id: 'gold',      hex: '#EBA000', weight: 1.5, rarity: 'rare' },
    { id: 'purple',    hex: '#6526E0', weight: 1.2, rarity: 'rare', retired: true }, // retired (roll slot kept for seed stability)
    { id: 'obsidian',  hex: '#2B2640', weight: 1,   rarity: 'rare' }
  ],
  companionColor: [
    { id: 'none',   weight: 0,  rarity: 'common' },                 // only when there is no companion
    { id: 'snow',   hex: '#F3F0E8', weight: 24, rarity: 'common' },
    { id: 'ginger', hex: '#F07A22', weight: 22, rarity: 'common' },
    { id: 'gray',   hex: '#7C8695', weight: 18, rarity: 'common' },
    { id: 'cream',  hex: '#E8C384', weight: 16, rarity: 'common' },
    { id: 'cocoa',  hex: '#87512C', weight: 12, rarity: 'uncommon' },
    { id: 'ink',    hex: '#34343C', weight: 10, rarity: 'uncommon' },
    { id: 'golden', hex: '#F4AF1C', weight: 4,  rarity: 'rare' },
    { id: 'rust',    hex: '#B4532A', weight: 8,  rarity: 'uncommon' },
    { id: 'teal',    hex: '#178F96', weight: 8,  rarity: 'uncommon' },
    { id: 'crimson', hex: '#B3122E', weight: 5,  rarity: 'rare' }
  ],
  hair: [
    { id: 'antenna',  weight: 30, rarity: 'common' },
    { id: 'twin_antenna',   weight: 25, rarity: 'common' },
    { id: 'cables',   weight: 20, rarity: 'uncommon' },
    { id: 'fin', weight: 15, rarity: 'uncommon' },
    { id: 'none',         weight: 10, rarity: 'rare' }
  ],
  ears: [
    { id: 'round_oval',     weight: 34, rarity: 'common' },
    { id: 'pointed',        weight: 26, rarity: 'common' },
    { id: 'antenna_dish',   weight: 16, rarity: 'uncommon' },
    { id: 'none',           weight: 10, rarity: 'uncommon' },
    { id: 'large_round',    weight: 8,  rarity: 'rare' },
    { id: 'jagged_broken',  weight: 6,  rarity: 'rare' }
  ],
  eyes: [
    { id: 'ring_plain',  weight: 30, rarity: 'common', vibe: 'friendly' },
    { id: 'spiral',      weight: 28, rarity: 'common' },
    { id: 'ring_double', weight: 18, rarity: 'uncommon', vibe: 'friendly' },
    { id: 'asymmetric',  weight: 14, rarity: 'uncommon' },
    { id: 'void',        weight: 10, rarity: 'rare' },
    { id: 'glare',       weight: 30, rarity: 'common',   vibe: 'scary' },
    { id: 'cracked',     weight: 16, rarity: 'uncommon', vibe: 'scary' }
  ],
  eyeColor: [
    { id: 'default', weight: 60, rarity: 'common', vibe: 'friendly' },
    { id: 'blue',    hex: '#1a6dff', weight: 16, rarity: 'uncommon', vibe: 'friendly' },
    { id: 'red',     hex: '#ff1a2a', weight: 14, rarity: 'uncommon' },
    { id: 'orange',  hex: '#ff7400', weight: 10, rarity: 'rare' },
    { id: 'toxic',   hex: '#3de016', weight: 10, rarity: 'rare', vibe: 'scary' }
  ],
  mouth: [
    { id: 'grille',   weight: 32, rarity: 'common', vibe: 'friendly' },
    { id: 'vent', weight: 26, rarity: 'common' },
    { id: 'zipper',          weight: 18, rarity: 'uncommon' },
    { id: 'led_bar',     weight: 14, rarity: 'uncommon', vibe: 'friendly' },
    { id: 'fang_grille',    weight: 10, rarity: 'rare' },
    { id: 'jaws',            weight: 24, rarity: 'common', vibe: 'scary' }
  ],
  // what the open service hatch in the body shows
  internals: [
    { id: 'circuit',    weight: 30, rarity: 'common' },
    { id: 'hydraulics', weight: 24, rarity: 'common' },
    { id: 'gearbox',    weight: 20, rarity: 'uncommon' },
    { id: 'coolant',    weight: 16, rarity: 'uncommon' },
    { id: 'reactor',    weight: 10, rarity: 'rare' }
  ],
  hands: [
    { id: 'claw',        weight: 28, rarity: 'uncommon' },
    { id: 'broken_stub', weight: 10, rarity: 'rare' },
    { id: 'pincer',       weight: 22, rarity: 'uncommon' },
    { id: 'three_finger', weight: 18, rarity: 'uncommon' },
    { id: 'hook',         weight: 7,  rarity: 'rare' },
    { id: 'magnet',       weight: 7,  rarity: 'rare' },
    { id: 'plug',         weight: 6,  rarity: 'rare' }
  ],
  headShape: [
    { id: 'box',     weight: 30, rarity: 'common' },
    { id: 'round',   weight: 24, rarity: 'common' },
    { id: 'tv',      weight: 14, rarity: 'uncommon' },
    { id: 'dome',    weight: 12, rarity: 'uncommon' },
    { id: 'capsule', weight: 10, rarity: 'uncommon' },
    { id: 'hex',     weight: 6,  rarity: 'rare' },
    { id: 'octagon', weight: 5,  rarity: 'rare' }
  ],
  bodyShape: [
    { id: 'box',       weight: 30, rarity: 'common' },
    { id: 'round',     weight: 22, rarity: 'common' },
    { id: 'barrel',    weight: 16, rarity: 'uncommon' },
    { id: 'trapezoid', weight: 12, rarity: 'uncommon' },
    { id: 'bell',      weight: 8,  rarity: 'uncommon' },
    { id: 'octagon',   weight: 6,  rarity: 'rare' },
    { id: 'capsule',   weight: 6,  rarity: 'rare' }
  ],
  arms: [
    { id: 'tube',     weight: 36, rarity: 'common' },
    { id: 'jointed',  weight: 22, rarity: 'common' },
    { id: 'spring',   weight: 14, rarity: 'uncommon' },
    { id: 'telescopic', weight: 12, rarity: 'uncommon' },
    { id: 'floating',   weight: 6,  rarity: 'rare' },       // always paired with pincer hands
    { id: 'on_floor', weight: 8,  rarity: 'rare' },
    { id: 'broken',   weight: 8,  rarity: 'rare' }
  ],
  feet: [
    { id: 'pointed_shoes',weight: 24, rarity: 'common' },
    { id: 'robot_blocks', weight: 12, rarity: 'uncommon' },
    { id: 'claw_feet',    weight: 6,  rarity: 'rare' },
    { id: 'peg_legs',     weight: 4,  rarity: 'rare' }
  ],
  sky: [
    { id: 'none',  weight: 50, rarity: 'common' },
    { id: 'star',  weight: 35, rarity: 'uncommon', vibe: 'friendly' },
    { id: 'comet', weight: 15, rarity: 'rare', vibe: 'friendly' },
    { id: 'blood_moon', weight: 40, rarity: 'uncommon', vibe: 'scary' }
  ],
  ground: [
    { id: 'light_scribble',  weight: 40, rarity: 'common' },
    { id: 'medium_scribble', weight: 35, rarity: 'common' },
    { id: 'heavy_scribble',  weight: 20, rarity: 'uncommon' },
    { id: 'scorched',        weight: 5,  rarity: 'rare' }
  ],
  grassColor: [
    // living grass only: every option is a green (the old ink-coloured / white grass read as dead)
    { id: 'meadow',  hex: '#34c25a', weight: 60, rarity: 'common' },
    { id: 'lush',    hex: '#5ee27c', weight: 26, rarity: 'uncommon' },
    { id: 'moss',    hex: '#27a046', weight: 14, rarity: 'rare' }
  ],
  companion: [
    { id: 'none',      weight: 60, rarity: 'common' },
    { id: 'cat',       weight: 15, rarity: 'uncommon', vibe: 'friendly' },
    { id: 'dog',       weight: 13, rarity: 'uncommon', vibe: 'friendly' },
    { id: 'bird',      weight: 7,  rarity: 'uncommon', vibe: 'friendly' },
    { id: 'cat_ghost', weight: 3,  rarity: 'rare' },
    { id: 'bunny',     weight: 2,  rarity: 'rare', vibe: 'friendly' },
    { id: 'robo_dog',  weight: 5,  rarity: 'uncommon' }
  ]
};

// Two-tone bots: headColor is either 'matching' (head uses the body colour) or its own colour
// from the body palette. Built from bodyColor so the two lists never drift apart.
TRAITS.headColor = [{ id: 'matching', weight: 36, rarity: 'common' }].concat(
  TRAITS.bodyColor.filter((c) => c.id !== 'classic').map((c) => ({ id: c.id, hex: c.hex, weight: c.rarity === 'rare' ? 0.5 : c.rarity === 'uncommon' ? 1.6 : 3, rarity: c.rarity, retired: c.retired }))
);

// Legs (with feet) and hands can also take their own colour. Solid hexes are used for these parts
// (limb strokes are too thin for the gradient finishes to read), so finishes fall back to their base hex.
TRAITS.legColor = [{ id: 'matching', weight: 40, rarity: 'common' }].concat(TRAITS.headColor.slice(1).map((c) => Object.assign({}, c)));
TRAITS.handColor = [{ id: 'matching', weight: 40, rarity: 'common' }].concat(TRAITS.headColor.slice(1).map((c) => Object.assign({}, c)));

// Values a bot of this vibe may use (untagged = both vibes).
function vibePool(pool, vibe) { return vibe ? pool.filter((t) => !t.vibe || t.vibe === vibe) : pool; }
function vibeRng(seed, index) { return mulberry32((seed ?? 0) * 7907 + index * 53 + 3); }

const TIER_FALLBACK = {
  common:   ['common', 'uncommon', 'rare'],
  uncommon: ['uncommon', 'rare', 'common'],
  rare:     ['rare', 'uncommon', 'common']
};
function pickByRarity(rng, pool, tier) {
  if (!tier || tier === 'any') return weightedPick(rng, pool);
  const order = TIER_FALLBACK[tier] || ['common', 'uncommon', 'rare'];
  for (const t of order) {
    const sub = pool.filter((p) => p.rarity === t);
    if (sub.length) return weightedPick(rng, sub);
  }
  return weightedPick(rng, pool);
}

function shadeColor(hex, percent) {
  const num = parseInt(hex.replace('#', ''), 16);
  let r = (num >> 16) & 0xff, g = (num >> 8) & 0xff, b = num & 0xff;
  const t = percent < 0 ? 0 : 255, p = Math.abs(percent) / 100;
  r = Math.round((t - r) * p) + r; g = Math.round((t - g) * p) + g; b = Math.round((t - b) * p) + b;
  return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
}

const CHAIN_THEMES = { bitcoin: '#fe8b00', ethereum: '#3860fd', robinhood: '#00ba05' };

// ---------- drawing helpers ----------
// Chalk strokes need three things clean vector lines don't have: waviness
// ALONG the line (not just at the corners), inconsistent pressure (opacity
// and width vary pass to pass), and chalk dust grain.
function rj(rng, v = 2) { return (rng() - 0.5) * v * 2; }
function jitterPt(pt, rng, amt) { return [pt[0] + rj(rng, amt / 2), pt[1] + rj(rng, amt / 2)]; }
// Insert intermediate points along each segment so jitter can wobble the
// MIDDLE of a line, not just its endpoints — a 2-point line jittered only at
// its ends still renders as a dead-straight segment.
function subdivide(points, segLen = 16) {
  const out = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1], [x1, y1] = points[i];
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(1, Math.round(dist / segLen));
    for (let s = 1; s <= n; s++) {
      const t = s / n;
      out.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]);
    }
  }
  return out;
}
function chalkLine(points, rng, amt = 3) { return subdivide(points).map((p) => jitterPt(p, rng, amt)); }
function pathD(points) { return 'M ' + points.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L '); }
// Chalk sticks are fat and leave a thick, uneven mark — the reference is
// nowhere near thin single-pixel linework.
const BASE_WIDTH = { stroke: 4.2, strokeThick: 6, strokeThin: 2.2, strokeGhost: 3, strokeMid: 3 };
// 4 overlapping passes per line, each independently jittered with a WIDE
// divergence and its own opacity/width — the reference shows a stick
// re-dragged over roughly (not exactly) the same path several times, with
// the individual passes visibly splitting apart rather than staying tight.
function doubleStroke(points, rng, amt, cls, colorOverride) {
  const base = BASE_WIDTH[cls] || 2.2;
  let out = '';
  const colorCss = colorOverride ? ('stroke:' + colorOverride + ';') : '';
  // Solid anchor pass, close to the true path — this is the sharp, controlled
  // line. Heavy overall jitter (even with an opaque core) still reads as
  // visual fuzz at a glance, especially at small sizes where the eye can't
  // resolve individual wobbles and just perceives an aggregate haze. Keeping
  // the anchor tight to the path is what actually reads as "sharp."
  const anchor = chalkLine(points, rng, amt * 0.16);
  out += '<path d="' + pathD(anchor) + '" class="' + cls + '" fill="none" style="' + colorCss + 'opacity:1;stroke-width:' + base.toFixed(2) + 'px"/>';
  // One light, slightly-offset accent pass for a touch of hand-drawn
  // character, kept subtle enough that it never competes with the anchor.
  const pts = chalkLine(points, rng, amt * 0.3);
  const op = (0.16 + rng() * 0.12).toFixed(2);
  const w = (base * 0.5).toFixed(2);
  // (accent pass no longer drawn: a faint doubled line reads as fuzz; rng draws above are kept
  // so every shape still lands exactly where it did)
  void pts; void op; void w;
  return out;
}
// Scattered chalk-dust grain along a path — tiny low-opacity dots, the
// texture that separates a chalk line from a clean vector stroke.
function chalkGrain(points, rng, ink, density = 0.4) {
  const pts = subdivide(points, 6);
  let out = '';
  for (const p of pts) {
    if (rng() > density) continue;
    const [x, y] = jitterPt(p, rng, 4);
    rng(); rng(); void x; void y; // grain dots dropped for sharpness; rng draws kept
  }
  return out;
}
const DARK_BGS = ['black', 'deep_black', 'midnight', 'blood_night'];
function isDarkBg(bgId) { return DARK_BGS.includes(bgId); }
function inkFor(bgId) { return isDarkBg(bgId) ? '#ffffff' : '#1c1c1c'; }
// Every black-background piece (the rare tier) gets a proper starry
// backdrop, not just whatever the independent `sky` trait happened to roll —
// scattered small sparkle-stars across the scene, chalk-drawn like everything
// else, all in the same white ink.
function renderStarfield(W, H, rng, wrap) {
  const n = 34;
  let out = '';
  for (let i = 0; i < n; i++) {
    const x = rng() * W;
    const y = rng() * H * 0.72;
    const s = 2.5 + rng() * 4;
    const st = doubleStroke([[x - s, y], [x + s, y]], rng, 1, 'strokeThin') + doubleStroke([[x, y - s], [x, y + s]], rng, 1, 'strokeThin');
    out += wrap ? wrap(st, i) : st;
  }
  return out;
}

function renderHair(cx, top, style, rng, topAt) {
  // robot toppers (the category was hair): antenna, twin antennae, loose cables or a crest fin
  if (style === 'none') return '';
  const t = (x) => (topAt ? topAt(x) : top);
  const rod = (x0, y0, x1, y1, w) => '<path d="M ' + x0.toFixed(1) + ' ' + y0.toFixed(1) + ' L ' + x1.toFixed(1) + ' ' + y1.toFixed(1) + '" class="stroke" style="stroke-width:' + (w + 4.5) + 'px;stroke-linecap:round"/>' +
    '<path d="M ' + x0.toFixed(1) + ' ' + y0.toFixed(1) + ' L ' + x1.toFixed(1) + ' ' + y1.toFixed(1) + '" stroke="#9aa3ad" stroke-width="' + w + '" stroke-linecap="round"/>';
  const bulb = (x, y, r, c) => '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (r + 4) + '" fill="' + c + '" opacity=".22"/>' +
    '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r + '" fill="' + c + '" class="stroke" style="stroke-width:3px"/>' +
    '<circle cx="' + (x - r * 0.35).toFixed(1) + '" cy="' + (y - r * 0.35).toFixed(1) + '" r="' + (r * 0.3).toFixed(1) + '" fill="#ffffff" opacity=".8"/>';
  const base = (x, y) => '<rect x="' + (x - 9).toFixed(1) + '" y="' + (y - 5).toFixed(1) + '" width="18" height="8" rx="2" fill="#6b737d" class="stroke" style="stroke-width:3px"/>';
  const led = ['#ff3b3b', '#ffb020', '#5fe1ff', '#7dff3a'][Math.floor(rng() * 4)];
  let out = '';
  if (style === 'antenna') {
    rj(rng, 10); // draw kept for seed stability; the single antenna always sits dead-centre on the head
    const x = cx, y0 = t(x), len = 34 + rng() * 10;
    out += rod(x, y0, x, y0 - len, 4) + base(x, y0 + 1) + bulb(x, y0 - len - 4, 6, led);
  } else if (style === 'twin_antenna') {
    for (const sd of [-1, 1]) {
      const x = cx + sd * 26, y0 = t(x), len = 30 + rng() * 10, x1 = x + sd * 12;
      out += rod(x, y0, x1, y0 - len, 3.5) + base(x, y0 + 1) + bulb(x1, y0 - len - 3, 5, led);
    }
  } else if (style === 'cables') {
    // loose wires sprouting from a port, frayed copper ends
    const cols = ['#c8302a', '#2a6fd6', '#e8c020', '#3a3a3a', '#2e9e4f'];
    const n = 4 + Math.floor(rng() * 2);
    for (let k = 0; k < n; k++) {
      const x = cx - 26 + k * (52 / (n - 1)) + rj(rng, 3), y0 = t(x);
      const ex = x + rj(rng, 26), ey = y0 - 26 - rng() * 22, mx = x + rj(rng, 22), my = y0 - 18;
      const d = 'M ' + x.toFixed(1) + ' ' + y0.toFixed(1) + ' Q ' + mx.toFixed(1) + ' ' + my.toFixed(1) + ' ' + ex.toFixed(1) + ' ' + ey.toFixed(1);
      out += '<path d="' + d + '" class="stroke" fill="none" style="stroke-width:7px;stroke-linecap:round"/><path d="' + d + '" fill="none" stroke="' + cols[k % cols.length] + '" stroke-width="3.2" stroke-linecap="round"/>';
      out += '<path d="M ' + ex.toFixed(1) + ' ' + ey.toFixed(1) + ' l -3 -5 M ' + ex.toFixed(1) + ' ' + ey.toFixed(1) + ' l 0 -6 M ' + ex.toFixed(1) + ' ' + ey.toFixed(1) + ' l 3 -5" stroke="#d98a3a" stroke-width="1.6" stroke-linecap="round"/>';
    }
    out += '<rect x="' + (cx - 32) + '" y="' + (t(cx) - 4) + '" width="64" height="9" rx="3" fill="#4a5059" class="stroke" style="stroke-width:3px"/>';
  } else if (style === 'fin') {
    // riveted crest plate along the crown
    const y0 = t(cx), pts = [[cx - 36, t(cx - 36) + 2], [cx - 22, y0 - 30], [cx + 20, y0 - 38], [cx + 36, t(cx + 36) + 2]];
    out += '<path d="M ' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L ') + ' Z" class="stroke" style="fill:#8a929c;stroke-width:4px;stroke-linejoin:round"/>';
    out += '<path d="M ' + (cx - 20) + ' ' + (y0 - 22) + ' L ' + (cx + 18) + ' ' + (y0 - 29) + '" stroke="#c9d0d8" stroke-width="2.5" stroke-linecap="round"/>';
    for (const k of [-0.6, 0, 0.6]) out += '<circle cx="' + (cx + k * 26).toFixed(1) + '" cy="' + (y0 - 9 - k * 2).toFixed(1) + '" r="2.6" fill="#3a3f46"/>';
  }
  return out;
}

// v3 eyes: real eyeballs — white sclera, coloured iris, pupil and specular
// highlights, with a small seeded gaze offset so each bot looks somewhere.
function renderEyes(cx, cy, style, rng, ink, eyeColor, uid, dark) {
  const spacing = 30;
  const lx = cx - spacing, rx = cx + spacing;
  const iris = eyeColor || '#5fe1ff'; // LED optics: cyan when no eye colour is set
  const gx = rj(rng, 3.2), gy = rj(rng, 2.4); // shared gaze direction
  const pupil = '#0d0d0d';
  const R = 16;
  // camera-lens housing: steel bezel with four screws around a dark glass lens
  const sclera = (x, y) =>
    '<circle cx="' + x + '" cy="' + y + '" r="' + (R + 3) + '" fill="#59616b"/>' +
    doubleStroke(ellipsePtsAt(x, y, R + 3, R + 3, 18), rng, 0.8, 'stroke') +
    '<circle cx="' + x + '" cy="' + y + '" r="' + (R - 2) + '" fill="#0b0d12"/>' +
    [45, 135, 225, 315].map((a) => '<circle cx="' + (x + Math.cos(a * Math.PI / 180) * (R + 0.5)).toFixed(1) + '" cy="' + (y + Math.sin(a * Math.PI / 180) * (R + 0.5)).toFixed(1) + '" r="1.3" fill="#c9d0d8"/>').join('');
  const shine = (x, y, s) =>
    '<circle cx="' + (x - 4.5 * s).toFixed(1) + '" cy="' + (y - 4.5 * s).toFixed(1) + '" r="' + (3.4 * s).toFixed(1) + '" fill="#ffffff"/>' +
    '<circle cx="' + (x + 3.2 * s).toFixed(1) + '" cy="' + (y + 3.4 * s).toFixed(1) + '" r="' + (1.5 * s).toFixed(1) + '" fill="#ffffff" opacity=".85"/>';
  const ringEye = (x, y, dbl) => {
    const ix = x + gx, iy = y + gy;
    let o = sclera(x, y);
    // glowing iris ring + aperture pupil inside the lens
    o += '<circle cx="' + ix.toFixed(1) + '" cy="' + iy.toFixed(1) + '" r="9" fill="' + iris + '" opacity=".25"/>';
    o += '<circle cx="' + ix.toFixed(1) + '" cy="' + iy.toFixed(1) + '" r="7.5" fill="none" stroke="' + iris + '" stroke-width="2.6"/>';
    if (dbl) o += '<circle cx="' + ix.toFixed(1) + '" cy="' + iy.toFixed(1) + '" r="4.6" fill="none" stroke="' + iris + '" stroke-width="1.6"/>';
    o += '<circle cx="' + ix.toFixed(1) + '" cy="' + iy.toFixed(1) + '" r="' + (dbl ? 2.2 : 3.2) + '" fill="' + iris + '"/>';
    return o + '<circle cx="' + (ix - 5).toFixed(1) + '" cy="' + (iy - 6).toFixed(1) + '" r="2" fill="#ffffff" opacity=".85"/>';
  };
  const spiralEye = (x, y) => {
    let o = sclera(x, y);
    const pts = [];
    for (let i = 0; i <= 26; i++) {
      const a = (i / 26) * Math.PI * 4.2;
      const rr = 1 + (i / 26) * 11;
      pts.push([x + gx * 0.5 + Math.cos(a) * rr, y + gy * 0.5 + Math.sin(a) * rr]);
    }
    o += '<path d="' + pathD(pts.map((p) => [x + (p[0] - x) * 0.8, y + (p[1] - y) * 0.8])) + '" fill="none" stroke="' + iris + '" stroke-width="2.4" stroke-linecap="round"/>';
    return o + '<circle cx="' + (x - 5).toFixed(1) + '" cy="' + (y - 6).toFixed(1) + '" r="2" fill="#ffffff" opacity=".85"/>';
  };
  const voidEye = (x, y) => {
    const col = eyeColor || '#15151c';
    return '<circle cx="' + x + '" cy="' + y + '" r="' + (R + 1) + '" fill="url(#vg' + uid + ')"/>' +
      doubleStroke(ellipsePtsAt(x, y, R + 1, R + 1, 18), rng, 0.8, 'stroke') +
      '<ellipse cx="' + (x - 5) + '" cy="' + (y - 7) + '" rx="4" ry="2.4" fill="#ffffff" opacity=".85" transform="rotate(-30 ' + (x - 5) + ' ' + (y - 7) + ')"/>' +
      '<circle cx="' + (x + 6) + '" cy="' + (y + 6) + '" r="1.4" fill="#ffffff" opacity=".6"/>';
  };
  // scary: an angry, lidded black socket with a small burning iris
  const glareEye = (x, y, side) => {
    const col = eyeColor || '#ff3b3b';
    const inner = side > 0 ? -1 : 1; // lid slopes down toward the nose
    const pts = [[x - R, y - 2 - inner * 5], [x + R, y - 2 + inner * 5]];
    for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; pts.push([x + Math.cos(a) * R, y + Math.sin(a) * (R - 2)]); }
    const d = pathD(pts) + ' Z';
    return '<path d="' + d + '" fill="#0d0d0d"/>' + doubleStroke(pts.concat([pts[0]]), rng, 0.6, 'stroke') +
      '<circle cx="' + (x + gx * 0.4).toFixed(1) + '" cy="' + (y + 5).toFixed(1) + '" r="6.5" fill="' + col + '"/>' +
      '<circle cx="' + (x + gx * 0.4).toFixed(1) + '" cy="' + (y + 5).toFixed(1) + '" r="2.4" fill="#fff4e0"/>';
  };
  // scary: ring eye with a shattered lens
  const crackedEye = (x, y, flip) => {
    let o = ringEye(x, y, false);
    const f = flip ? -1 : 1;
    o += '<path d="M ' + (x - 3 * f) + ' ' + (y - R + 1) + ' L ' + (x + 2 * f) + ' ' + (y - 5) + ' L ' + (x - 4 * f) + ' ' + (y + 1) + ' L ' + (x + 5 * f) + ' ' + (y + 8) + ' L ' + (x + 1 * f) + ' ' + (y + R - 1) +
      ' M ' + (x + 2 * f) + ' ' + (y - 5) + ' L ' + (x + 11 * f) + ' ' + (y - 9) + ' M ' + (x - 4 * f) + ' ' + (y + 1) + ' L ' + (x - 13 * f) + ' ' + (y + 5) + '" fill="none" stroke="#d8dee6" stroke-width="1.8" stroke-linejoin="round"/>';
    return o;
  };
  let out = '';
  if (style === 'glare') out += glareEye(lx, cy, -1) + glareEye(rx, cy, 1);
  else if (style === 'cracked') out += crackedEye(lx, cy, false) + crackedEye(rx, cy, true);
  else if (style === 'void') {
    const col = eyeColor || '#15151c';
    out += '<defs><radialGradient id="vg' + uid + '" cx="0.4" cy="0.35" r="0.7"><stop offset="0" stop-color="' + shadeColor(col, 12) + '"/><stop offset="0.5" stop-color="' + col + '"/><stop offset="1" stop-color="' + shadeColor(col, -62) + '"/></radialGradient></defs>';
    out += voidEye(lx, cy) + voidEye(rx, cy);
  } else if (style === 'spiral') out += spiralEye(lx, cy) + spiralEye(rx, cy);
  else if (style === 'ring_double') out += ringEye(lx, cy, true) + ringEye(rx, cy, true);
  else if (style === 'asymmetric') out += ringEye(lx, cy, false) + spiralEye(rx, cy);
  else out += ringEye(lx, cy, false) + ringEye(rx, cy, false); // ring_plain
  return out;
}

function renderMouth(cx, cy, style, rng, led, mr) {
  // mr (animate only): the mouth's own seeded stream, so the still art and every other trait stay exactly the same.
  // Mouths "talk" in bursts with a rest between, each bot at its own pace
  let out = '';
  const n2 = (v) => (+v).toFixed(2);
  const talkDur = mr ? n2(2.2 + mr() * 1.6) : 0, talkAt = mr ? n2(mr() * 3) : 0;
  // talk(rest, bursts): keyed values that move during the first ~65% and sit at rest for the remainder
  const talkVals = (rest, pick) => { const v = [rest]; for (let i = 0; i < 6; i++) v.push(pick(i)); v.push(rest, rest); return v; };
  const talkKeys = '0;0.09;0.18;0.27;0.36;0.45;0.54;0.65;1';
  const talkAnim = (attr, vals, extra) => '<animate attributeName="' + attr + '" values="' + vals.join(';') + '" keyTimes="' + talkKeys + '" dur="' + talkDur + 's" begin="-' + talkAt + 's" repeatCount="indefinite"' + (extra || '') + '/>';
  const plate = (w, h) => '<rect x="' + (cx - w / 2) + '" y="' + (cy - h / 2) + '" width="' + w + '" height="' + h + '" rx="4" fill="#1a1c20" class="stroke" style="stroke-width:3.5px"/>';
  if (style === 'grille' || style === 'fang_grille') {
    // speaker grille: vertical slats in a dark plate
    out += plate(52, 20);
    for (let k = 0; k < 6; k++) {
      const x = cx - 17.5 + k * 7, d = (h) => 'M ' + x + ' ' + +(cy - h).toFixed(2) + ' L ' + x + ' ' + +(cy + h).toFixed(2);
      out += mr ? '<path d="' + d(5.5) + '" stroke="#e3e8ee" stroke-width="3.2" stroke-linecap="round">' + talkAnim('d', talkVals(d(5.5), () => d(1.5 + mr() * 6.5))) + '</path>'
        : '<path d="' + d(5.5) + '" stroke="#e3e8ee" stroke-width="3.2" stroke-linecap="round"/>';
    }
    if (style === 'fang_grille') for (const sd of [-1, 1]) out += '<path d="M ' + (cx + sd * 14) + ' ' + (cy + 8) + ' L ' + (cx + sd * 10) + ' ' + (cy + 20) + ' L ' + (cx + sd * 6) + ' ' + (cy + 8) + ' Z" fill="#f4efe2" class="stroke" style="stroke-width:2.5px;stroke-linejoin:round"/>';
    rng(); rng();
  } else if (style === 'vent') {
    // horizontal vent slots
    out += plate(52, 24);
    for (let k = -1; k <= 1; k++) {
      const ln = '<path d="M ' + (cx - 17) + ' ' + (cy + k * 6.5) + ' L ' + (cx + 17) + ' ' + (cy + k * 6.5) + '" stroke="#e3e8ee" stroke-width="3.4" stroke-linecap="round"/>';
      out += mr && k ? '<g>' + ln + '<animateTransform attributeName="transform" type="translate" values="0 0;0 ' + (k * 2.2) + ';0 0" keyTimes="0;0.5;1" calcMode="spline" keySplines="0.45 0 0.55 1;0.45 0 0.55 1" dur="' + n2(2.6 + mr() * 1.2) + 's" begin="-' + talkAt + 's" repeatCount="indefinite"/></g>' : ln;
    }
    rng(); rng();
  } else if (style === 'zipper') {
    // a closed zipper: dark tape, light metal teeth interlocking along the seam, a slider and pull tab at one end.
    // (It used to be a dark line with slanted ink ticks, which vanished into dark heads and read as a smear.)
    const w = 46;
    // same random draws as the old drawing, so nothing else on the bot moves
    doubleStroke([[cx - w / 2, cy], [cx + w / 2, cy]], rng, 1.5, 'stroke');
    for (let i = 0; i < 9; i++) chalkLine([[0, 0], [1, 1]], rng, 1);
    out += plate(w + 8, 16);
    const n = 9, step = (w - 8) / (n - 1);
    for (let i = 0; i < n; i++) {
      const x = cx - w / 2 + 2 + i * step, up = i % 2 === 0;
      out += '<rect x="' + (x - 2).toFixed(1) + '" y="' + (up ? cy - 5 : cy - 1) + '" width="4" height="6" rx="1" fill="#c9d0d8"/>';
    }
    // slider + pull tab on the right end
    const sx = cx + w / 2 - 1;
    const tab = '<rect x="' + (sx - 2.5) + '" y="' + (cy + 4) + '" width="6" height="12" rx="3" fill="#c9d0d8" class="stroke" style="stroke-width:2px"/>' +
      '<circle cx="' + (sx + 0.5) + '" cy="' + (cy + 12) + '" r="1.4" fill="#1a1c20"/>';
    const slider = '<rect x="' + (sx - 4) + '" y="' + (cy - 6) + '" width="9" height="12" rx="2" fill="#c9d0d8" class="stroke" style="stroke-width:2px"/>';
    if (mr) {
      const zd = n2(5 + mr() * 3), sp = '0.45 0 0.55 1', run = -(w - 10);
      out += '<g><animateTransform attributeName="transform" type="translate" values="0 0;0 0;' + run + ' 0;' + run + ' 0;0 0" keyTimes="0;0.15;0.5;0.65;1" calcMode="spline" keySplines="' + [sp, sp, sp, sp].join(';') + '" dur="' + zd + 's" begin="-' + talkAt + 's" repeatCount="indefinite"/>' +
        '<g>' + tab + '<animateTransform attributeName="transform" type="rotate" values="0 ' + (sx + 0.5) + ' ' + (cy + 5) + ';14 ' + (sx + 0.5) + ' ' + (cy + 5) + ';-10 ' + (sx + 0.5) + ' ' + (cy + 5) + ';0 ' + (sx + 0.5) + ' ' + (cy + 5) + '" keyTimes="0;0.3;0.7;1" calcMode="spline" keySplines="' + [sp, sp, sp].join(';') + '" dur="' + n2(+zd / 3) + 's" repeatCount="indefinite"/></g>' + slider + '</g>';
    } else out += slider + tab;
  } else if (style === 'led_bar') {
    // a single glowing LED strip
    const bar = (x0, y0, bw, bh, r, op) => {
      const rest = (fx) => 'x="' + n2(cx - bw * fx / 2) + '" width="' + n2(bw * fx) + '"';
      if (!mr) return '<rect x="' + x0 + '" y="' + y0 + '" width="' + bw + '" height="' + bh + '" rx="' + r + '" fill="' + (led || '#5fe1ff') + '"' + (op ? ' opacity="' + op + '"' : '') + '/>';
      const fs = talkVals(1, () => 0.25 + mr() * 0.75);
      return '<rect ' + rest(1) + ' y="' + y0 + '" height="' + bh + '" rx="' + r + '" fill="' + (led || '#5fe1ff') + '"' + (op ? ' opacity="' + op + '"' : '') + '>' +
        talkAnim('width', fs.map((f) => n2(bw * f))) + talkAnim('x', fs.map((f) => n2(cx - bw * f / 2))) + '</rect>';
    };
    out += plate(48, 14) + bar(cx - 18, cy - 2.5, 36, 5, 2.5) + bar(cx - 21, cy - 5, 42, 10, 5, '.25');
  } else if (style === 'jaws') {
    // jagged steel-trap teeth in a dark maw
    const w = 58, top = cy - 9, bot = cy + 11;
    const maw = [[cx - w / 2, cy - 2], [cx + w / 2, cy - 2], [cx + w / 2 - 6, bot], [cx - w / 2 + 6, bot]];
    out += fillPath(closeLoop(maw), '#120606');
    const up = [[cx - w / 2, top + 4]], dn = [[cx - w / 2 + 6, bot]];
    for (let i = 0; i < 7; i++) { const x0 = cx - w / 2 + (i + 0.5) * (w / 7); up.push([x0, cy + 5], [cx - w / 2 + (i + 1) * (w / 7), top + 4]); }
    for (let i = 0; i < 6; i++) { const x0 = cx - w / 2 + 6 + (i + 0.5) * ((w - 12) / 6); dn.push([x0, cy + 1], [cx - w / 2 + 6 + (i + 1) * ((w - 12) / 6), bot]); }
    // animated: both rows of teeth snap together in bites (upper row down, lower row up), each bite its own depth
    if (mr) {
      const bites = talkVals(0, (i) => i % 2 ? 0 : 1.8 + mr() * 1.6);
      const move = (inner, dir) => '<g>' + inner + '<animateTransform attributeName="transform" type="translate" values="' + bites.map((v) => '0 ' + (dir * v).toFixed(2)).join(';') + '" keyTimes="' + talkKeys + '" dur="' + talkDur + 's" begin="-' + talkAt + 's" repeatCount="indefinite"/></g>';
      out += move(fillPath(up.concat([[cx + w / 2, top + 4]]), '#f4efe2'), 1) + move(fillPath(dn, '#f4efe2'), -1);
    } else out += fillPath(up.concat([[cx + w / 2, top + 4]]), '#f4efe2') + fillPath(dn, '#f4efe2');
    out += doubleStroke(closeLoop([[cx - w / 2, top + 4], [cx + w / 2, top + 4], [cx + w / 2 - 6, bot], [cx - w / 2 + 6, bot]]), rng, 1, 'stroke');

  }
  return out;
}

function renderChest(cx, cy, size, style, rng, ink, outline) {
  // non-box bodies draw their own outline and fit the chest mark inside it
  const half = outline ? size / 2 * 0.64 : size / 2;
  const boxOutline = outline || [[cx - half, cy - half], [cx + half, cy - half], [cx + half, cy + half], [cx - half, cy + half], [cx - half, cy - half]];
  let out = doubleStroke(boxOutline, rng, 2, 'stroke') + chalkGrain(boxOutline, rng, ink, 0.1);
  const emojiEntry = null; // chest marks removed; renderChest only draws the body outline now
  if (emojiEntry) {
    // Real emoji glyph, not a vector drawing — browsers render these in their
    // own native color regardless of the chalk ink color, which is the point:
    // a genuine splash of color against an otherwise monochrome chalk figure.
    out += '<text x="' + cx + '" y="' + (cy + 23) + '" font-size="76" text-anchor="middle" style="font-family:\'Apple Color Emoji\',\'Segoe UI Emoji\',\'Noto Color Emoji\',sans-serif;">' + emojiEntry.emoji + '</text>';
    return out;
  }
  if (style === 'x_cross') {
    out += doubleStroke([[cx - half + 6, cy - half + 6], [cx + half - 6, cy + half - 6]], rng, 3, 'strokeThick');
    out += doubleStroke([[cx + half - 6, cy - half + 6], [cx - half + 6, cy + half - 6]], rng, 3, 'strokeThick');
  } else if (style === 'slash') {
    out += doubleStroke([[cx - half + 6, cy - half + 6], [cx + half - 6, cy + half - 6]], rng, 3, 'strokeThick');
  } else if (style === 'circle_target') {
    out += '<circle cx="' + cx + '" cy="' + cy + '" r="' + (half - 10) + '" class="stroke" fill="none"/>';
    out += '<circle cx="' + cx + '" cy="' + cy + '" r="' + (half - 22) + '" class="stroke" fill="none"/>';
  } else if (style === 'vent') {
    // cooling grille: five rounded slots
    const w = half * 0.62;
    for (let k = -2; k <= 2; k++) out += doubleStroke([[cx - w, cy + k * 15], [cx + w, cy + k * 15]], rng, 0.8, 'strokeThick');
  } else if (style === 'hazard') {
    // warning triangle with an exclamation mark
    const t = [[cx, cy - 36], [cx + 40, cy + 30], [cx - 40, cy + 30], [cx, cy - 36]];
    out += doubleStroke(t, rng, 1.2, 'strokeThick');
    out += doubleStroke([[cx, cy - 14], [cx, cy + 9]], rng, 0.6, 'strokeThick');
    out += '<circle cx="' + cx + '" cy="' + (cy + 19) + '" r="3.6" fill="' + ink + '"/>';
  } else if (style === 'barcode') {
    // serial-number barcode plate
    const widths = [3, 1.5, 1.5, 4, 1.5, 3, 1.5, 1.5, 4, 3, 1.5, 3, 1.5, 4];
    let x = cx - 40;
    widths.forEach((bw, k) => { if (k % 2 === 0) out += '<rect x="' + x.toFixed(1) + '" y="' + (cy - 24) + '" width="' + bw + '" height="40" fill="' + ink + '"/>'; x += bw + 3.2; });
    out += '<rect x="' + (cx - 44) + '" y="' + (cy - 28) + '" width="88" height="56" fill="none" stroke="' + ink + '" stroke-width="2" rx="3"/>';
    for (let k = 0; k < 8; k++) out += '<rect x="' + (cx - 38 + k * 10) + '" y="' + (cy + 20) + '" width="5" height="3" fill="' + ink + '" opacity=".75"/>';
  } else if (style === 'skull_small') {
    out += '<circle cx="' + cx + '" cy="' + (cy - 6) + '" r="14" class="stroke" fill="none"/>';
    out += '<circle cx="' + (cx - 5) + '" cy="' + (cy - 8) + '" r="3" fill="' + ink + '"/>';
    out += '<circle cx="' + (cx + 5) + '" cy="' + (cy - 8) + '" r="3" fill="' + ink + '"/>';
  }
  return out;
}

// Ears are drawn per-side (x = ear's x position, flip mirrors shapes that
// aren't symmetric like the pointed-ear triangle).
// v5 ears: connector to the head, filled shell, inner recessed shadow, highlight and a rivet / bulb
function renderEars(x, y, style, rng, flip, fill, shade, ink) {
  const f = flip ? -1 : 1, toHead = -f;
  if (style === 'none') return '';
  const k = ink || '#1c1c1c', sh = shade || '#000';
  const under = (pts) => fill ? fillPath(pts, fill) : '';
  const recess = (pts) => fillPath(pts, sh, 0.38);
  const hi = (cx, cy, rx, ry) => '<ellipse cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" rx="' + rx + '" ry="' + ry + '" fill="#ffffff" opacity=".55"/>';
  const rivet = (cx, cy) => '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="2.8" fill="' + (fill && !/^url/.test(fill) ? fill : '#c9ced6') + '" stroke="' + k + '" stroke-width="1.6"/>' +
    '<path d="M ' + (cx - 1.6).toFixed(1) + ' ' + cy.toFixed(1) + ' L ' + (cx + 1.6).toFixed(1) + ' ' + cy.toFixed(1) + '" stroke="' + k + '" stroke-width="1.1"/>';
  // stubby connector joining the ear to the head
  let out = tubeP([[x + toHead * 6, y], [x + toHead * 26, y]], 9, k) + tubeP([[x + toHead * 6, y], [x + toHead * 26, y]], 4.2, fill && !/^url/.test(fill) ? fill : '#b9c0ca');
  if (style === 'pointed') {
    const pts = [[x - 8 * f, y + 12], [x + 14 * f, y - 2], [x - 6 * f, y - 14], [x - 8 * f, y + 12]];
    const inner = [[x - 5 * f, y + 7], [x + 7 * f, y - 1], [x - 3 * f, y - 8]];
    return out + under(pts) + recess(inner) + doubleStroke(pts, rng, 1.4, 'stroke') + rivet(x - 4 * f, y + 1);
  } else if (style === 'antenna_dish') {
    out += under(ellipsePtsAt(x, y, 10, 10)) + fillPath(ellipsePtsAt(x + 1.5 * f, y + 1.5, 6.5, 6.5), sh, 0.4) + doubleStroke(ellipsePtsAt(x, y, 10, 10), rng, 1.2, 'stroke');
    out += doubleStroke(ellipsePtsAt(x, y, 3.5, 3.5), rng, 1, 'stroke');
    out += doubleStroke([[x, y - 10], [x, y - 20]], rng, 1, 'stroke');
    out += '<circle cx="' + x + '" cy="' + (y - 23) + '" r="4" fill="#ff5a5a" stroke="' + k + '" stroke-width="1.6"/><circle cx="' + (x - 1.2) + '" cy="' + (y - 24.2) + '" r="1.3" fill="#fff" opacity=".8"/>';
    return out;
  } else if (style === 'large_round') {
    return out + under(ellipsePtsAt(x, y, 14, 22)) + recess(ellipsePtsAt(x + 2 * f, y + 2, 8, 14)) + hi(x - 5 * f, y - 10, 3.5, 5) +
      doubleStroke(ellipsePtsAt(x, y, 14, 22), rng, 1.6, 'stroke') + rivet(x + 2 * f, y + 2);
  } else if (style === 'jagged_broken') {
    const pts = [[x - 9 * f, y - 16], [x + 6 * f, y - 10], [x - 4 * f, y - 2], [x + 8 * f, y + 6], [x - 8 * f, y + 15], [x - 9 * f, y - 16]];
    return out + under(pts) + recess([[x - 7 * f, y - 10], [x + 1 * f, y - 6], [x - 5 * f, y + 1], [x + 2 * f, y + 7], [x - 6 * f, y + 10]]) +
      doubleStroke(pts, rng, 1.6, 'stroke') + '<path d="M ' + (x - 6 * f) + ' ' + (y - 4) + ' L ' + (x - 2 * f) + ' ' + y + ' L ' + (x - 5 * f) + ' ' + (y + 4) + '" stroke="' + k + '" stroke-width="1.4" fill="none"/>';
  }
  // round_oval (default)
  return out + under(ellipsePtsAt(x, y, 10, 16)) + recess(ellipsePtsAt(x + 1.5 * f, y + 1.5, 5.5, 10)) + hi(x - 3.5 * f, y - 7, 2.5, 4) +
    doubleStroke(ellipsePtsAt(x, y, 10, 16), rng, 1.5, 'stroke') + rivet(x + 1.5 * f, y + 1.5);
}

function renderHand(x, y, style, rng, flip, fill, ink) {
  const f = flip ? -1 : 1;
  const fl = ' style="fill:' + (fill || 'none') + '"';
  const col = fill || 'none', k = ink || '#1c1c1c';
  const shape = (pts) => fillPath(pts, col) + doubleStroke(pts.concat([pts[0]]), rng, 0.6, 'strokeMid');
  const knuckle = (r) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + col + '" stroke="' + k + '" stroke-width="3"/>';
  if (style === 'pincer') {
    let o = '';
    for (const s of [-1, 1]) o += shape([[x + 2 * s, y + 2], [x + 13 * s, y + 9], [x + 12 * s, y + 21], [x + 6 * s, y + 18], [x + 7 * s, y + 11], [x + 1 * s, y + 8]]);
    return o + knuckle(7);
  } else if (style === 'three_finger') {
    let o = '';
    for (const [dx, dy] of [[-8, 16], [0, 19], [8, 16]]) o += tubeP([[x, y + 4], [x + dx, y + dy]], 7.5, k) + tubeP([[x, y + 4], [x + dx, y + dy]], 3.6, col);
    return o + knuckle(9);
  } else if (style === 'hook') {
    const pts = [[x, y], [x, y + 11], [x - 1 * f, y + 17], [x - 6 * f, y + 21], [x - 12 * f, y + 18], [x - 13 * f, y + 13]];
    return tubeP(pts, 8, k) + tubeP(pts, 3.8, '#C4CAD3') + knuckle(6);
  } else if (style === 'magnet') {
    const pts = [[x - 9, y + 5], [x - 9, y + 13], [x - 4, y + 20], [x + 4, y + 20], [x + 9, y + 13], [x + 9, y + 5]];
    return tubeP(pts, 11, k) + tubeP(pts, 6, '#E8434F') + tubeP([[x - 9, y + 3], [x - 9, y + 7]], 6, '#D9DEE5') + tubeP([[x + 9, y + 3], [x + 9, y + 7]], 6, '#D9DEE5') + knuckle(5);
  } else if (style === 'plug') {
    return tubeP([[x - 4, y + 13], [x - 4, y + 21]], 3.4, k) + tubeP([[x + 4, y + 13], [x + 4, y + 21]], 3.4, k) +
      shape([[x - 9, y - 1], [x + 9, y - 1], [x + 8, y + 14], [x - 8, y + 14]]);
  }
  if (style === 'mitten_bow') {
    return '<circle cx="' + (x + 6 * f) + '" cy="' + y + '" r="9" class="stroke"' + fl + '/>' +
      '<circle cx="' + (x - 6 * f) + '" cy="' + (y + 4) + '" r="7" class="stroke"' + fl + '/>';
  } else if (style === 'claw') {
    let out = '';
    for (let i = -1; i <= 1; i++) out += '<path d="' + pathD(chalkLine([[x, y + 3], [x + i * 9, y + 15]], rng, 1)) + '" class="stroke"/>';
    return out + knuckle(8);
  } else if (style === 'broken_stub') {
    // cracked-off robot hand: palm with a jagged break, a crack, and two dangling wires
    const palm = [[x - 11, y - 6], [x + 11, y - 6], [x + 12, y + 6], [x + 7, y + 10], [x + 3, y + 5], [x - 2, y + 11], [x - 6, y + 6], [x - 12, y + 9]];
    return tubeP([[x - 3, y + 8], [x - 5, y + 15], [x - 2, y + 20]], 2.6, '#E8434F') +
      tubeP([[x + 4, y + 7], [x + 6, y + 14], [x + 3, y + 18]], 2.6, '#FFC93C') +
      '<circle cx="' + (x - 2) + '" cy="' + (y + 21) + '" r="2.4" fill="#FFE27A"/>' +
      shape(palm) +
      '<path d="M ' + (x - 3) + ' ' + (y - 6) + ' L ' + (x + 1) + ' ' + (y - 1) + ' L ' + (x - 2) + ' ' + (y + 3) + '" stroke="' + k + '" stroke-width="1.8" fill="none"/>';
  }
  return '<circle cx="' + x + '" cy="' + y + '" r="10" class="stroke"' + fl + '/>';
}

// Feet are drawn per-leg (x = leg's x position, footY = where the foot sits,
// legBottomY = where the leg line should stop above the foot — peg_legs
// skips the separate foot shape entirely and just tapers the leg to a point).
function ellipsePtsAt(x, y, rx, ry, n = 14) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push([x + Math.cos(a) * rx, y + Math.sin(a) * ry]);
  }
  return pts;
}
function renderFoot(x, footY, style, rng, flip, fill) {
  const f = flip ? -1 : 1;
  const under = (pts) => fill ? fillPath(pts, fill) : '';
  if (style === 'pointed_shoes') {
    const pts = [[x - 6 * f, footY - 6], [x + 20 * f, footY + 2], [x - 8 * f, footY + 8], [x - 6 * f, footY - 6]];
    return under(pts) + doubleStroke(pts, rng, 1.4, 'stroke');
  } else if (style === 'round_stubs') {
    return under(ellipsePtsAt(x, footY, 12, 9)) + doubleStroke(ellipsePtsAt(x, footY, 12, 9), rng, 1.2, 'stroke');
  } else if (style === 'robot_blocks') {
    const pts = [[x - 17, footY - 9], [x + 17, footY - 9], [x + 17, footY + 8], [x - 17, footY + 8], [x - 17, footY - 9]];
    return under(pts) + doubleStroke(pts, rng, 1.3, 'stroke');
  } else if (style === 'claw_feet') {
    let out = '';
    for (let i = -1; i <= 1; i++) out += doubleStroke([[x, footY - 4], [x + i * 10, footY + 9]], rng, 1, 'stroke');
    return out;
  } else if (style === 'peg_legs') {
    return ''; // no separate foot — the leg itself tapers to a point, handled at the call site
  }
  return under(ellipsePtsAt(x, footY, 21, 11)) + doubleStroke(ellipsePtsAt(x, footY, 21, 11), rng, 1.5, 'stroke'); // oval_shoes (default)
}

function renderSky(cx, y, style, rng) {
  if (style === 'star') {
    const cxp = cx + 200, cyp = 62; // the top-right corner: it used to be cut off by the top edge
    const pts = [];
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * 4 * Math.PI) / 5;
      pts.push([cxp + Math.cos(a) * 22, cyp + Math.sin(a) * 22]);
    }
    pts.push(pts[0]);
    return doubleStroke(pts, rng, 1.8, 'stroke');
  } else if (style === 'blood_moon') {
    // tucked into the top-left corner with the same 24px gap to the left and top edges of the
    // artwork (the canvas starts at x = -36), well clear of the head and toppers
    const mx = cx - 230, my = 56;
    return '<circle cx="' + mx + '" cy="' + my + '" r="58" fill="#ff2a2a" opacity=".08"/><circle cx="' + mx + '" cy="' + my + '" r="44" fill="#ff2a2a" opacity=".14"/>' +
      '<circle cx="' + mx + '" cy="' + my + '" r="32" fill="#c8141e"/>' +
      '<circle cx="' + (mx - 9) + '" cy="' + (my - 7) + '" r="7" fill="#8e0a12"/><circle cx="' + (mx + 11) + '" cy="' + (my + 9) + '" r="5" fill="#8e0a12"/><circle cx="' + (mx + 6) + '" cy="' + (my - 14) + '" r="3" fill="#8e0a12"/>' +
      doubleStroke(ellipsePtsAt(mx, my, 32, 32, 20).concat([ellipsePtsAt(mx, my, 32, 32, 20)[0]]), rng, 0.8, 'strokeMid');
  } else if (style === 'comet') {
    // No connecting line at all now — just a small scattered dot trail,
    // tucked into a top corner well clear of the head/hair area entirely.
    // The stroked line (even short/repositioned) kept reading as a stray
    // mark drawn across the character.
    const side = cx; // anchor near center-top, but dots stay compact and high
    let out = '';
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      const x = (side - 130) + t * 90 + rj(rng, 6);
      const yy = 26 + t * 14 + rj(rng, 4);
      out += '<circle cx="' + x.toFixed(1) + '" cy="' + yy.toFixed(1) + '" r="' + (1.6 + rng() * 2.2).toFixed(1) + '" class="dotFill"/>';
    }
    return out;
  }
  return '';
}

function renderGround(w, y, style, rng, grassColor, extra) {
  const counts = { light_scribble: 18, medium_scribble: 30, heavy_scribble: 46, scorched: 26 };
  const n = counts[style] || 18;
  let out = '';
  // fuller floor: clumps of 2-4 fanned blades in light/mid/dark greens, drawn from their own
  // rng stream (extra) so the original blades and everything after them stay seed-stable
  if (extra && grassColor) {
    const tufts = { light_scribble: 56, medium_scribble: 74, heavy_scribble: 96, scorched: 34 }[style] || 56;
    const M = 14; // keep every blade inside the frame
    const tones = [shadeColor(grassColor, 22), grassColor, shadeColor(grassColor, -22)];
    for (let t = 0; t < tufts; t++) {
      const tx = M + extra() * (w - 2 * M), blades = 2 + Math.floor(extra() * 3), tall = 7 + extra() * 13;
      const col = tones[Math.floor(extra() * 3)];
      for (let k = 0; k < blades; k++) {
        let lean = (k - (blades - 1) / 2) * (3 + extra() * 3) + (extra() - 0.5) * 3;
        const h = tall * (0.65 + extra() * 0.45);
        const bx = tx + (k - (blades - 1) / 2) * 2.2;
        if (bx + lean < M) lean = M - bx; else if (bx + lean > w - M) lean = w - M - bx; // lean inward at the edges
        out += '<path d="M ' + bx.toFixed(1) + ' ' + y + ' Q ' + (bx + lean * 0.3).toFixed(1) + ' ' + (y - h * 0.6).toFixed(1) + ' ' + (bx + lean).toFixed(1) + ' ' + (y - h).toFixed(1) + '" fill="none" stroke="' + col + '" stroke-width="' + (1.6 + extra() * 0.9).toFixed(1) + '" stroke-linecap="round"/>';
      }
    }
  }
  const colorCss = grassColor ? ('stroke:' + grassColor + ';') : '';
  for (let i = 0; i < n; i++) {
    const x = 14 + rng() * (w - 28); // inside the frame (same rng draws as before)
    const h = 6 + rng() * 16;
    out += '<path d="' + pathD(chalkLine([[x, y], [x + rj(rng, 6), y - h]], rng, 1)) + '" class="strokeThin" style="' + colorCss + '"/>';
  }
  out += doubleStroke([[0, y], [w, y]], rng, 1.5, 'strokeThin'); // ground line stays ink; only the blades are green
  return out;
}

// v3 companions: filled, coloured little creatures with shiny eyes, blush and
// details. (x, y) is the point on the ground the companion stands on.
function renderCompanion(x, y, style, rng, col, ink, dark) {
  const ghost = style === 'cat_ghost';
  const fill = ghost ? '#EDE7FF' : (col || '#FAFAF7');
  const shade = shadeColor(ghost ? '#C9BCFF' : fill, -22);
  const cls = 'strokeMid';
  const blob = (cx, cy, rx, ry, f, n) => fillPath(ellipsePtsAt(cx, cy, rx, ry, n || 18), f || fill) + doubleStroke(ellipsePtsAt(cx, cy, rx, ry, n || 18), rng, 0.9, cls);
  const poly = (pts, f) => fillPath(pts, f || fill) + doubleStroke(pts.concat([pts[0]]), rng, 0.8, cls);
  const eye = (ex, ey, r) =>
    '<circle cx="' + ex + '" cy="' + ey + '" r="' + r + '" fill="#161616"/>' +
    '<circle cx="' + (ex - r * 0.35).toFixed(1) + '" cy="' + (ey - r * 0.4).toFixed(1) + '" r="' + (r * 0.42).toFixed(1) + '" fill="#ffffff"/>';
  const cheek = (bx, by) => '<ellipse cx="' + bx + '" cy="' + by + '" rx="4.5" ry="2.6" fill="#ff6f91" opacity=".55"/>';
  const leg = (lx, top, len) => '<path d="' + pathD(chalkLine([[lx, top], [lx, top + len]], rng, 0.6)) + '" stroke="' + ink + '" stroke-width="9" stroke-linecap="round" fill="none"/>' +
    '<path d="' + pathD([[lx, top], [lx, top + len]]) + '" stroke="' + fill + '" stroke-width="4.5" stroke-linecap="round" fill="none"/>';
  let o = '<g transform="translate(' + x + ',' + y + ') scale(1.3)">';
  o += '<ellipse cx="4" cy="1" rx="' + (style === 'bird' ? 20 : 38) + '" ry="5" fill="#000" opacity="' + (dark ? 0.45 : 0.12) + '"/>';

  if (style === 'cat' || style === 'cat_ghost') {
    if (ghost) o += '<ellipse cx="6" cy="-26" rx="46" ry="34" fill="#C9BCFF" opacity=".25"/>';
    // tail
    o += '<path d="' + pathD(chalkLine([[-26, -18], [-40, -30], [-38, -50], [-28, -56]], rng, 1)) + '" stroke="' + ink + '" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" fill="none"/>';
    o += '<path d="' + pathD([[-26, -18], [-40, -30], [-38, -50], [-28, -56]]) + '" stroke="' + fill + '" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>';
    if (!ghost) for (const lx of [-16, -4, 10, 22]) o += leg(lx, -15, 10);
    o += ghost ? poly([[-30, -12], [-24, -34], [26, -36], [32, -12], [24, -4], [14, -12], [4, -3], [-6, -12], [-16, -4]])
               : blob(0, -22, 30, 15);
    o += blob(30, -44, 20, 17);
    o += poly([[15, -54], [16, -74], [28, -58]]) + poly([[33, -58], [44, -74], [46, -52]]);
    o += '<path d="M 18.5 -58 L 18.5 -68 L 24 -59 Z" fill="#ff9fb8" opacity=".8"/><path d="M 37 -58 L 43 -68 L 43.5 -56 Z" fill="#ff9fb8" opacity=".8"/>';
    o += eye(23, -46, 4) + eye(38, -46, 4) + cheek(18, -38) + cheek(43, -38);
    o += '<path d="M 29 -40 L 32 -40 L 30.5 -38 Z" fill="#ff7a9c"/><path d="M 30.5 -38 Q 28 -35 26 -37 M 30.5 -38 Q 33 -35 35 -37" stroke="' + ink + '" stroke-width="1.4" fill="none"/>';
    o += '<path d="M 12 -40 L 2 -42 M 12 -37 L 2 -35 M 48 -40 L 58 -42 M 48 -37 L 58 -35" stroke="' + ink + '" stroke-width="1.2" opacity=".7"/>';
    if (!ghost) o += '<path d="M -8 -30 Q -4 -22 -8 -14 M 2 -32 Q 6 -24 2 -16" stroke="' + shade + '" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>';
  } else if (style === 'dog') {
    o += '<path d="' + pathD(chalkLine([[-28, -24], [-40, -36], [-44, -46]], rng, 1)) + '" stroke="' + ink + '" stroke-width="10" stroke-linecap="round" fill="none"/><path d="' + pathD([[-28, -24], [-40, -36], [-44, -46]]) + '" stroke="' + fill + '" stroke-width="5" stroke-linecap="round" fill="none"/>';
    for (const lx of [-18, -5, 10, 22]) o += leg(lx, -15, 10);
    o += blob(0, -24, 32, 16);
    o += '<ellipse cx="-6" cy="-26" rx="10" ry="7" fill="' + shade + '" opacity=".75"/>';
    o += blob(32, -46, 19, 17);
    o += blob(46, -38, 11, 8, shadeColor(fill, 12));
    o += '<ellipse cx="54" cy="-41" rx="4" ry="3" fill="#161616"/>';
    o += '<path d="M 44 -31 Q 46 -24 50 -30 Z" fill="#ff6f91" stroke="' + ink + '" stroke-width="1.2"/>';
    o += poly([[18, -58], [10, -40], [20, -36], [24, -54]], shade) + poly([[38, -60], [48, -54], [44, -38]], shade);
    o += eye(28, -50, 3.8) + eye(39, -50, 3.8) + cheek(24, -41);
  } else if (style === 'bird') {
    o += leg(-5, -13, 8) + leg(6, -13, 8);
    o += blob(0, -28, 20, 18);
    o += '<ellipse cx="2" cy="-22" rx="11" ry="9" fill="#ffffff" opacity=".45"/>';
    o += poly([[-8, -32], [-24, -24], [-10, -18]], shade);
    o += poly([[17, -34], [30, -30], [17, -26]], '#FFB23E');
    o += '<path d="M -2 -45 Q 2 -54 6 -46 Q 8 -54 12 -45" stroke="' + ink + '" stroke-width="2" fill="none" stroke-linecap="round"/>';
    o += eye(9, -34, 3.4) + cheek(8, -26);
  } else if (style === 'robo_dog') {
    // mechanical quadruped: riveted torso, jointed legs, visor head, antenna tail
    const rect = (x0, y0, w, h, f) => poly([[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]], f);
    const metal = '#6b737d';
    o += '<path d="M -28 -34 L -40 -48" stroke="' + ink + '" stroke-width="6" stroke-linecap="round"/><path d="M -28 -34 L -40 -48" stroke="' + metal + '" stroke-width="2.6" stroke-linecap="round"/>';
    o += '<circle cx="-41" cy="-50" r="3.4" fill="#ff3b3b" stroke="' + ink + '" stroke-width="1.4"/>';
    // legs end above the ground line so the foot pads rest ON it (they used to sink below it)
    for (const lx of [-20, -8, 10, 22]) {
      o += '<path d="M ' + lx + ' -22 L ' + (lx - 3) + ' -13 L ' + lx + ' -6" stroke="' + ink + '" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>';
      o += '<path d="M ' + lx + ' -22 L ' + (lx - 3) + ' -13 L ' + lx + ' -6" stroke="' + metal + '" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>';
      o += '<circle cx="' + (lx - 3) + '" cy="-13" r="2.6" fill="' + shade + '" stroke="' + ink + '" stroke-width="1.2"/>';
      o += rect(lx - 4, -7, 9, 4, '#3a3f46');
    }
    o += rect(-28, -38, 56, 18);
    o += '<path d="M -18 -29 L 14 -29" stroke="' + shade + '" stroke-width="2.4" stroke-linecap="round"/>';
    for (const rx of [-23, 23]) o += '<circle cx="' + rx + '" cy="-33" r="1.8" fill="#c9d0d8" stroke="' + ink + '" stroke-width="1"/>';
    o += '<path d="M 22 -38 L 26 -46" stroke="' + ink + '" stroke-width="7" stroke-linecap="round"/><path d="M 22 -38 L 26 -46" stroke="' + metal + '" stroke-width="3" stroke-linecap="round"/>';
    o += rect(20, -64, 30, 20);
    o += rect(32, -56, 22, 10, shadeColor(fill, -18));
    o += '<rect x="25" y="-60" width="18" height="5" rx="2.5" fill="#0b0d12"/><rect x="27" y="-59" width="14" height="3" rx="1.5" fill="#5fe1ff"/>';
    o += poly([[22, -64], [24, -74], [30, -64]], shade) + poly([[36, -64], [40, -74], [44, -64]], shade);
    o += '<path d="M 44 -47 L 50 -47" stroke="' + ink + '" stroke-width="1.6" stroke-linecap="round"/>';
  } else if (style === 'bunny') {
    o += blob(-26, -24, 8, 8, '#ffffff');
    for (const lx of [-12, 12]) o += blob(lx, -7, 9, 5);
    o += blob(0, -24, 24, 18);
    o += poly([[10, -56], [12, -92], [22, -58]]) + poly([[26, -58], [36, -90], [36, -54]]);
    o += '<path d="M 14 -60 L 15 -84 L 19 -60 Z" fill="#ff9fb8" opacity=".85"/><path d="M 29 -60 L 34 -82 L 33 -58 Z" fill="#ff9fb8" opacity=".85"/>';
    o += blob(24, -46, 17, 15);
    o += eye(18, -48, 3.6) + eye(30, -48, 3.6) + cheek(14, -40) + cheek(34, -40);
    o += '<path d="M 23 -42 L 26 -42 L 24.5 -40 Z" fill="#ff7a9c"/><path d="M 24.5 -40 L 24.5 -37" stroke="' + ink + '" stroke-width="1.3"/>';
  }
  return o + '</g>';
}

// Solid fill under a chalk outline (no stroke) — the colour layer of the riso look.
function fillPath(points, fill, opacity) {
  return '<path d="' + pathD(points) + ' Z" fill="' + fill + '" stroke="none"' + (opacity != null ? ' opacity="' + opacity + '"' : '') + '/>';
}
// Slightly wobbly rectangle outline (misregistered print plate feel).
function wobblyRect(x0, y0, x1, y1, rng, amt) {
  return chalkLine([[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]], rng, amt);
}

// Paint for the body: flat colour, or a gradient for the rare metallic / sunset finishes.
function bodyPaint(bodyColor, bg, uid, dark, suffix) {
  const id = bodyColor ? bodyColor.id : 'classic';
  if (id === 'classic') {
    const f = dark ? '#262626' : shadeColor(bg.hex, -26);
    return { fill: f, shade: dark ? '#000000' : shadeColor(bg.hex, -44), shoe: dark ? '#3a3a3a' : shadeColor(bg.hex, -36), defs: '', glow: '#ffffff', classic: true };
  }
  const gid = 'bf' + (suffix || '') + uid;
  const grad = (stops) => '<linearGradient id="' + gid + '" x1="0" y1="0" x2="1" y2="1">' +
    stops.map((c, i) => '<stop offset="' + (i / (stops.length - 1)).toFixed(2) + '" stop-color="' + c + '"/>').join('') + '</linearGradient>';
  // rich bitcoin orange: deep amber shadows to bright orange highlights (no pale washed tones)
  if (id === 'bitcoin_orange') return { fill: 'url(#' + gid + ')', shade: '#5c2800', shoe: '#a85200', glow: '#f7931a', defs: grad(['#ff8a1c', '#cf5800', '#f47a0c', '#8f3600', '#e86c06']) };
  if (id === 'gunmetal') return { fill: 'url(#' + gid + ')', shade: '#141d28', shoe: '#2a3a4c', glow: '#7f9bb8', defs: grad(['#6584aa', '#24374d', '#4f6e94', '#182537', '#45638c']) };
  if (id === 'gold') return { fill: 'url(#' + gid + ')', shade: '#5e3500', shoe: '#a86800', glow: '#ffae00', defs: grad(['#ffbf14', '#c98000', '#f5aa00', '#985a00', '#e89800']) };
  if (id === 'obsidian') return { fill: 'url(#' + gid + ')', shade: '#07060c', shoe: '#1a1726', glow: '#8b6cff', defs: grad(['#3d3560', '#16131f', '#2b2640', '#0d0b14', '#4a3f78']) };
  return { fill: bodyColor.hex, shade: shadeColor(bodyColor.hex, -34), shoe: shadeColor(bodyColor.hex, -22), glow: bodyColor.hex, defs: '' };
}

// ---------- v4 shape system: head/body outlines, arm styles ----------
function tubeP(pts, w, col) {
  return '<path d="' + pathD(pts) + '" fill="none" stroke="' + col + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>';
}
function rrPts(cx, cy, hw, hh, r, n) {
  n = n || 5;
  const pts = [];
  const corners = [[cx + hw - r, cy - hh + r, -Math.PI / 2], [cx + hw - r, cy + hh - r, 0], [cx - hw + r, cy + hh - r, Math.PI / 2], [cx - hw + r, cy - hh + r, Math.PI]];
  for (const [x, y, a0] of corners) for (let i = 0; i <= n; i++) {
    const a = a0 + (i / n) * (Math.PI / 2);
    pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
  }
  return pts;
}
function octPts(cx, cy, hw, hh, c) {
  return [[cx - hw + c, cy - hh], [cx + hw - c, cy - hh], [cx + hw, cy - hh + c], [cx + hw, cy + hh - c], [cx + hw - c, cy + hh], [cx - hw + c, cy + hh], [cx - hw, cy + hh - c], [cx - hw, cy - hh + c]];
}
function capsulePts(cx, cy, hw, hh) {
  const pts = [];
  for (let i = 0; i <= 10; i++) { const a = Math.PI + (i / 10) * Math.PI; pts.push([cx + Math.cos(a) * hw, cy - hh + hw + Math.sin(a) * hw]); }
  for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; pts.push([cx + Math.cos(a) * hw, cy + hh - hw + Math.sin(a) * hw]); }
  return pts;
}
// Closed outline (no repeated first point) for a head or body shape of half-size s.
function shapePts(kind, cx, cy, s) {
  switch (kind) {
    case 'round': return ellipsePtsAt(cx, cy, s * 1.03, s * 1.03, 28).slice(0, -1);
    case 'tv': return rrPts(cx, cy, s * 1.2, s * 0.84, 22);
    case 'dome': {
      const pts = [];
      for (let i = 0; i <= 14; i++) { const a = Math.PI + (i / 14) * Math.PI; pts.push([cx + Math.cos(a) * s, cy + s * 0.05 + Math.sin(a) * s]); }
      pts.push([cx + s, cy + s], [cx - s, cy + s]);
      return pts;
    }
    case 'capsule': return capsulePts(cx, cy, s * 0.82, s);
    case 'hex': return [[cx - s * 0.52, cy - s], [cx + s * 0.52, cy - s], [cx + s * 1.06, cy], [cx + s * 0.52, cy + s], [cx - s * 0.52, cy + s], [cx - s * 1.06, cy]];
    case 'octagon': return octPts(cx, cy, s, s, s * 0.38);
    case 'barrel': return rrPts(cx, cy, s * 1.02, s, s * 0.48);
    case 'trapezoid': return [[cx - s * 1.12, cy - s], [cx + s * 1.12, cy - s], [cx + s * 0.74, cy + s], [cx - s * 0.74, cy + s]];
    case 'bell': return [[cx - s * 0.7, cy - s], [cx + s * 0.7, cy - s], [cx + s * 1.1, cy + s], [cx - s * 1.1, cy + s]];
    default: return [[cx - s, cy - s], [cx + s, cy - s], [cx + s, cy + s], [cx - s, cy + s]]; // box
  }
}
const closeLoop = (pts) => pts.concat([pts[0]]);
// Horizontal half-width of a closed outline at height y (widest crossing).
function halfWidthAt(pts, cx, y) {
  let best = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
    if ((y0 - y) * (y1 - y) > 0 || y0 === y1) continue;
    const x = x0 + (x1 - x0) * (y - y0) / (y1 - y0);
    best = Math.max(best, Math.abs(x - cx));
  }
  return best;
}
// Topmost y of a closed outline at column x (where hair roots sit).
function bottomYAt(pts, x) {
  let best = -Infinity;
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
    if ((x0 - x) * (x1 - x) > 0 || x0 === x1) continue;
    best = Math.max(best, y0 + (y1 - y0) * (x - x0) / (x1 - x0));
  }
  return best;
}
// metal socket / bolt plate used where limbs join the body
function socketAt(x, y, r, ink) {
  return '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r + '" fill="#59616b" stroke="' + ink + '" stroke-width="2.6"/>' +
    '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (r * 0.45).toFixed(1) + '" fill="#3a3f46"/>' +
    '<circle cx="' + (x - r * 0.15).toFixed(1) + '" cy="' + (y - r * 0.15).toFixed(1) + '" r="' + (r * 0.18).toFixed(1) + '" fill="#c9d0d8"/>';
}
function topYAt(pts, x) {
  let best = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
    if ((x0 - x) * (x1 - x) > 0 || x0 === x1) continue;
    best = Math.min(best, y0 + (y1 - y0) * (x - x0) / (x1 - x0));
  }
  return best;
}
// Zig-zag spring along a polyline.
function coilPts(path, amp, step) {
  const out = [];
  let k = 0;
  for (let i = 1; i < path.length; i++) {
    const [x0, y0] = path[i - 1], [x1, y1] = path[i];
    const len = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
    const n = Math.max(2, Math.round(len / step));
    for (let j = (i === 1 ? 0 : 1); j <= n; j++, k++) {
      const t = j / n, o = (j === 0 && i === 1) || (i === path.length - 1 && j === n) ? 0 : (k % 2 ? amp : -amp);
      out.push([x0 + (x1 - x0) * t + nx * o, y0 + (y1 - y0) * t + ny * o]);
    }
  }
  return out;
}
// How far below the wrist point each hand shape reaches (for hands resting on the floor).
const HAND_REACH = { claw: 12, broken_stub: 10, pincer: 21, three_finger: 20, hook: 21, magnet: 21, plug: 21 };

// four rivets just inside a plate's outline, on the diagonals (works for any head/body shape)
function rivets(pts, cx, cy, ink) {
  let out = '';
  for (const a of [-135, -45, 45, 135]) {
    const dx = Math.cos(a * Math.PI / 180), dy = Math.sin(a * Math.PI / 180);
    let best = pts[0], bd = -Infinity;
    for (const p of pts) { const d = (p[0] - cx) * dx + (p[1] - cy) * dy; if (d > bd) { bd = d; best = p; } }
    const x = cx + (best[0] - cx) * 0.82, y = cy + (best[1] - cy) * 0.82;
    out += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="3.4" fill="#c9d0d8" stroke="' + ink + '" stroke-width="1.8"/>';
  }
  return out;
}


// crisp spark crackle (animate only): discrete on/off bursts like a lightning strobe, never a smooth fade
function sparkFlash(inner, d, b, lo) {
  const v = `${lo};${lo};1;0.1;1;0.3;1;0.15;${lo};${lo}`;
  return `<g opacity="${lo}"><animate attributeName="opacity" values="${v}" keyTimes="0;0.5;0.53;0.56;0.6;0.63;0.67;0.7;0.76;1" dur="${d.toFixed(2)}s" begin="-${b.toFixed(2)}s" calcMode="discrete" repeatCount="indefinite"/>${inner}</g>`;
}

// ---------- living background (animate on) ----------
// Added only to the animated variant, so the still art is byte-identical. Small dots / stars twinkle,
// soft clouds and haze drift, and an ambient layer (a slow drifting light and a few rising motes)
// sits behind the character. Timing comes from its own seeded stream, so no trait ever moves.
// ---------- eyelid blink (animate on) ----------
// Same blink as Generator 3: a lid comes down (half, shut, half) on exact 12 fps frames of the 6 s loop. The eye never
// squashes, and each pose is switched by opacity, so no clip ever moves. at: 0..1, where in the loop the blink falls.
function lidPose(cover, at, inner) {
  const a = 6 + Math.round(Math.max(0, Math.min(1, at)) * 54), on = [0, 0.5, 1, 0.5, 0].map((c) => (c === cover ? 1 : 0));
  return `<g opacity="${on[0]}"><animate attributeName="opacity" values="${on.join(';')}" keyTimes="0;${[a, a + 1, a + 3, a + 4].map((k) => (k / 72).toFixed(4)).join(';')}" calcMode="discrete" dur="6s" repeatCount="indefinite"/>${inner}</g>`;
}
// steel shutters over the camera lenses: half down, then shut with a soft closed line. The bezel never moves.
function lensLids(cx, cy, style, at) {
  const R = 16, n = (v) => (+v).toFixed(1), steel = '#828b96', edge = '#23272d';
  const one = (x, side, c) => {
    if (style === 'glare') { // follows the angry eye's own slanted shape
      const k = side > 0 ? -5 : 5, pts = [[x - R, cy - 2 + k], [x + R, cy - 2 - k]], cut = Math.asin(5 / (R - 2));
      const arc = []; for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; if (c < 1 && a > cut && a < Math.PI - cut) continue; arc.push([x + Math.cos(a) * R, cy + Math.sin(a) * (R - 2)]); }
      if (c < 1) arc.splice(arc.findIndex((q) => q[0] < x), 0, [x + Math.cos(cut) * R, cy + 5], [x - Math.cos(cut) * R, cy + 5]);
      return '<path d="' + pathD(pts.concat(arc)) + ' Z" fill="' + steel + '" stroke="' + edge + '" stroke-width="2" stroke-linejoin="round"/>' + (c < 1 ? '' : '<path d="M ' + n(x - 9) + ' ' + n(cy + 3) + ' Q ' + x + ' ' + n(cy + 9) + ' ' + n(x + 9) + ' ' + n(cy + 3) + '" fill="none" stroke="' + edge + '" stroke-width="2.6" stroke-linecap="round"/>');
    }
    const r = style === 'void' ? R + 1 : R - 1;
    if (c < 1) return '<path d="M ' + n(x - r) + ' ' + n(cy + 1) + ' A ' + r + ' ' + r + ' 0 0 1 ' + n(x + r) + ' ' + n(cy + 1) + ' Q ' + x + ' ' + n(cy - 3) + ' ' + n(x - r) + ' ' + n(cy + 1) + ' Z" fill="' + steel + '" stroke="' + edge + '" stroke-width="1.6" stroke-linejoin="round"/>';
    return '<circle cx="' + x + '" cy="' + cy + '" r="' + r + '" fill="' + steel + '" stroke="' + edge + '" stroke-width="1.6"/><path d="M ' + n(x - r * 0.72) + ' ' + n(cy + 1) + ' Q ' + x + ' ' + n(cy + r * 0.6) + ' ' + n(x + r * 0.72) + ' ' + n(cy + 1) + '" fill="none" stroke="' + edge + '" stroke-width="2.6" stroke-linecap="round"/>';
  };
  return [0.5, 1].map((c) => lidPose(c, at, one(cx - 30, -1, c) + one(cx + 30, 1, c))).join('');
}
function liveBg(m, seed, index, hints) {
  hints = hints || {};
  const r = mulberry32((((seed ?? 0) * 7717) + (index | 0) * 313 + 9) >>> 0);
  let tw = 0, dr = 0, fl = 0, rn = 0;
  const num = (a, k) => { const x = new RegExp('\\b' + k + '="(-?[\\d.]+)"').exec(a); return x ? +x[1] : NaN; };
  const op = (a) => { const o = num(a, 'opacity'); return isNaN(o) ? 1 : o; };
  const lum = (h) => { const n = parseInt(h.slice(1), 16); return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255); };
  const t = (v) => v.toFixed(2);
  // dots / stars twinkle (or drift down as snow); moons, suns and halos breathe
  m = m.replace(/<circle\b([^>]*?)\/>/g, (all, a) => {
    const rad = num(a, 'r'), o = op(a);
    if (isNaN(rad)) return all;
    if (rad <= 4.5 && !hints.noTwinkle) {
      if (tw >= 80) return all;
      tw++;
      const d = 1.8 + r() * 3, b = r() * 6;
      if (hints.fall) {
        const fd = 5 + r() * 5, fx = (r() - 0.5) * 30;
        return `<circle${a}><animateTransform attributeName="transform" type="translate" values="0 -60;${t(fx)} 60" dur="${t(fd)}s" begin="-${t(b)}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;${o};${o};0" keyTimes="0;0.15;0.85;1" dur="${t(fd)}s" begin="-${t(b)}s" repeatCount="indefinite"/></circle>`;
      }
      return `<circle${a}><animate attributeName="opacity" values="${o};${t(o * 0.2)};${o}" dur="${t(d)}s" begin="-${t(b)}s" repeatCount="indefinite"/></circle>`;
    }
    if (rad >= 12 && rad <= 80) {
      return `<circle${a}><animate attributeName="r" values="${rad};${t(rad * 1.06)};${rad}" dur="${t(3.5 + r() * 2.5)}s" begin="-${t(r() * 3)}s" repeatCount="indefinite"/></circle>`;
    }
    return all;
  });
  // soft clouds / haze / fog drift
  m = m.replace(/<ellipse\b([^>]*?)\/>/g, (all, a) => {
    if (op(a) > 0.6 || dr >= 20) return all;
    dr++;
    const dx = Math.round((10 + r() * 22) * (r() < 0.5 ? -1 : 1));
    return `<ellipse${a}><animateTransform attributeName="transform" type="translate" values="0 0;${dx} 0;0 0" dur="${t(12 + r() * 14)}s" begin="-${t(r() * 10)}s" repeatCount="indefinite"/></ellipse>`;
  });
  // small lit windows flicker now and then
  m = m.replace(/<rect\b([^>]*?)\/>/g, (all, a) => {
    const w = num(a, 'width'), h = num(a, 'height'), f = /\bfill="(#[0-9a-fA-F]{6})"/.exec(a);
    if (!(w <= 26 && h <= 26) || !f || lum(f[1]) < 140 || fl >= 30) return all;
    fl++;
    const o = op(a), k = 0.3 + r() * 0.5;
    return `<rect${a}><animate attributeName="opacity" values="${o};${o};${t(o * 0.2)};${o};${t(o * 0.35)};${o};${o}" keyTimes="0;${t(k)};${t(k + 0.03)};${t(k + 0.06)};${t(k + 0.09)};${t(k + 0.12)};1" dur="${t(4 + r() * 6)}s" repeatCount="indefinite"/></rect>`;
  });
  // rain streaks fall
  m = m.replace(/<line\b([^>]*?)\/>/g, (all, a) => {
    if (rn >= 60) return all;
    rn++;
    const o = op(a), d = 0.7 + r() * 0.5, b = r() * 2;
    return `<line${a}><animateTransform attributeName="transform" type="translate" values="9 -40;-9 40" dur="${t(d)}s" begin="-${t(b)}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;${o};${o};0" keyTimes="0;0.2;0.8;1" dur="${t(d)}s" begin="-${t(b)}s" repeatCount="indefinite"/></line>`;
  });
  // rolling waves (smooth T-curves) sway sideways
  m = m.replace(/<path\b([^>]*?\bd="[^"]*\bT [^"]*"[^>]*?)\/>/g, (all, a) =>
    `<path${a}><animateTransform attributeName="transform" type="translate" values="0 0;-28 2;0 0" dur="${t(4.5 + r() * 3)}s" begin="-${t(r() * 4)}s" repeatCount="indefinite"/></path>`);
  // lightning: the bolt strikes, flickers and fades
  if (hints.flash) m = `<g opacity="0.08"><animate attributeName="opacity" values="0.08;0.08;1;0.25;1;0.08;0.08" keyTimes="0;0.55;0.57;0.6;0.63;0.72;1" dur="${t(4 + r() * 3)}s" repeatCount="indefinite"/>${m}</g>`;
  return m;
}
// scene motion helpers (animate on): kinds can be combined, e.g. 'drift sweep'
function sceneWrap(m, kinds, seed, index, W, H, X, Y) {
  W = W || 600; H = H || 600; X = X || 0; Y = Y || 0;
  const r = mulberry32((((seed ?? 0) * 4093) + (index | 0) * 151 + 29) >>> 0), t = (v) => v.toFixed(2);
  const has = (k) => (' ' + kinds + ' ').indexOf(' ' + k + ' ') >= 0;
  let out = m;
  if (has('drift')) out = `<g><animateTransform attributeName="transform" type="translate" values="0 0;${t(W * 0.014)} ${t(-H * 0.008)};${t(-W * 0.01)} ${t(H * 0.006)};0 0" dur="${t(16 + r() * 8)}s" begin="-${t(r() * 10)}s" repeatCount="indefinite"/>${out}</g>`;
  if (has('breathe')) out = `<g opacity="1"><animate attributeName="opacity" values="1;0.72;1" dur="${t(3.5 + r() * 2.5)}s" begin="-${t(r() * 3)}s" repeatCount="indefinite"/>${out}</g>`;
  if (has('jitter')) out = `<g><animateTransform attributeName="transform" type="translate" values="0 0;${t(W * 0.005)} ${t(-H * 0.003)};${t(-W * 0.004)} ${t(H * 0.002)};${t(W * 0.002)} ${t(H * 0.005)};0 0" dur="0.7s" calcMode="discrete" repeatCount="indefinite"/>${out}</g>`;
  if (has('sweep')) out += `<rect x="${X}" y="${Y}" width="${W}" height="${t(H * 0.06)}" fill="#ffffff" opacity="0.07"><animateTransform attributeName="transform" type="translate" values="0 ${t(-H * 0.08)};0 ${t(H * 1.02)}" dur="${t(4 + r() * 3)}s" begin="-${t(r() * 4)}s" repeatCount="indefinite"/></rect>`;
  if (has('rise')) for (let i = 0; i < 6; i++) { const x = X + r() * W, d = 5 + r() * 5, b = r() * 8; out += `<circle cx="${t(x)}" cy="${t(Y + H * 0.92)}" r="${t(W * (0.004 + r() * 0.006))}" fill="none" stroke="#e8f0ec" stroke-width="${t(W * 0.0025)}" opacity="0"><animate attributeName="opacity" values="0;0.6;0" dur="${t(d)}s" begin="-${t(b)}s" repeatCount="indefinite"/><animateTransform attributeName="transform" type="translate" values="0 0;${t((r() - 0.5) * W * 0.04)} ${t(-H * 0.35)}" dur="${t(d)}s" begin="-${t(b)}s" repeatCount="indefinite"/></circle>`; }
  return out;
}
function ambientBg(x, y, w, h, uid, seed, index) {
  const r = mulberry32((((seed ?? 0) * 9907) + (index | 0) * 211 + 3) >>> 0);
  const id = 'amb' + String(uid).replace(/\W/g, '');
  // (the drifting soft light was removed: on dark scenes it read as a white glow around the head)
  let s = ''; r();
  for (let i = 0; i < 9; i++) {
    const cx = x + r() * w, cy = y + h * (0.55 + r() * 0.45), rise = h * (0.45 + r() * 0.4), d = (7 + r() * 7).toFixed(1), b = (r() * 12).toFixed(1);
    s += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(w * (0.003 + r() * 0.003)).toFixed(2)}" fill="#ffffff" opacity="0">`
      + `<animate attributeName="opacity" values="0;0.45;0" dur="${d}s" begin="-${b}s" repeatCount="indefinite"/>`
      + `<animateTransform attributeName="transform" type="translate" values="0 0;${(r() * 30 - 15).toFixed(1)} ${(-rise).toFixed(1)}" dur="${d}s" begin="-${b}s" repeatCount="indefinite"/></circle>`;
  }
  return s;
}

function renderFromTraits(picks, index, seed, opts) {
  const isOneOfOne = !!(opts && opts.isOneOfOne);
  const scary = !!(picks.vibe && picks.vibe.id === 'scary');
  // haunted passes use their own RNG so they never shift the shared stream
  const fear = mulberry32((seed ?? 0) * 60013 + index * 29 + 17);
  const rng = mulberry32((seed ?? 0) * 100003 + index);
  const deco = mulberry32((seed ?? 0) * 100003 + index + 7777); // background texture only
  const W = 500, H = 572;
  // Square canvas (NFT-standard 1:1): the figure is laid out on the 500-wide stage and
  // centred; the backdrop (bg, stars, ground) extends across the full square width.
  const SW = H, OX = (SW - W) / 2;
  const bg = TRAITS.background.find((o) => o.id === picks.background.id);
  const dark = isDarkBg(bg.id);
  const ink = inkFor(bg.id);
  const cx = W / 2;
  const uid = (seed ?? 0) + '_' + index;
  const bodyColor = picks.bodyColor ? TRAITS.bodyColor.find((o) => o.id === picks.bodyColor.id) : null;
  const paint = bodyPaint(bodyColor, bg, uid, dark);
  const headColor = picks.headColor && picks.headColor.id !== 'matching' ? TRAITS.headColor.find((o) => o.id === picks.headColor.id) : null;
  const headPaint = headColor ? bodyPaint(headColor, bg, uid, dark, 'h') : paint;
  const legC = picks.legColor && picks.legColor.id !== 'matching' ? TRAITS.legColor.find((o) => o.id === picks.legColor.id) : null;
  const handC = picks.handColor && picks.handColor.id !== 'matching' ? TRAITS.handColor.find((o) => o.id === picks.handColor.id) : null;
  // gradient finishes (gold, obsidian) don't render on thin straight limbs (zero-width bounding box),
  // so limbs, neck and hands use the finish's solid colour instead
  const solidFill = paint.fill.startsWith('url(') ? ((bodyColor && bodyColor.hex) || paint.glow) : paint.fill;
  const legFill = legC ? legC.hex : solidFill, legShoe = legC ? shadeColor(legC.hex, -22) : paint.shoe;
  const handFill = handC ? handC.hex : solidFill;

  // ---- proportions: chunkier than v1 (bigger head + chest, shorter legs) ----
  const headSize = 164, headTop = 98, headCx = cx, headCy = headTop + headSize / 2;
  const neckLen = 20, chestSize = 168;
  const neckTop = headTop + headSize;
  const chestCy = neckTop + neckLen + chestSize / 2;
  const hipY = neckTop + neckLen + chestSize;
  const groundY = hipY + 92;
  const hh = headSize / 2, ch = chestSize / 2;
  const headKind = picks.headShape ? picks.headShape.id : 'box';
  const bodyKind = picks.bodyShape ? picks.bodyShape.id : 'box';
  const armStyle = picks.arms ? picks.arms.id : 'tube';
  const headPts = shapePts(headKind, headCx, headCy, hh);
  const bodyPts = shapePts(bodyKind, headCx, chestCy, ch);
  const shoulderY = chestCy - ch + 16;
  let bodyW = 0; for (const p of bodyPts) bodyW = Math.max(bodyW, Math.abs(p[0] - headCx));
  const shoulderX = Math.max(8, halfWidthAt(bodyPts, headCx, shoulderY) - 10); // starts inside the body; hidden under it
  const armPath = (side) => [[headCx + side * shoulderX, shoulderY], [headCx + side * (bodyW + 40), shoulderY + 58], [headCx + side * (bodyW + 50), shoulderY + 106]];
  const floorArm = (side) => [[headCx + side * shoulderX, shoulderY], [headCx + side * (bodyW + 30), shoulderY + 84], [headCx + side * (bodyW + 38), groundY - (HAND_REACH[picks.hands.id] || 12) - 2]];
  const legX = 38, peg = picks.feet.id === 'peg_legs';
  const legEnd = peg ? groundY - 12 : groundY - 18;
  const legTop = chestCy + ch * 0.55; // tucked under the body so no shape leaves a gap above the legs
  const legL = [[headCx - legX, legTop], [headCx - legX, legEnd]];
  const legR = [[headCx + legX, legTop], [headCx + legX, legEnd]];

  // arms: which polylines are drawn as limbs, and where the hands go
  const arms = [];   // { pts, kind: 'tube' | 'jointed' | 'spring' | 'stub' }
  const hands = [];  // { x, y, flip, rot }
  let sparks = null;
  if (armStyle === 'floating') {
    for (const side of [-1, 1]) hands.push({ x: headCx + side * (bodyW + 46), y: shoulderY + 92, flip: side < 0, float: true, key: side < 0 ? 'L' : 'R' });
  } else if (armStyle === 'on_floor') {
    for (const side of [-1, 1]) { const p = floorArm(side), key = side < 0 ? 'L' : 'R'; arms.push({ pts: p, kind: 'tube', key }); hands.push({ x: p[2][0], y: p[2][1] + 2, flip: side < 0, key }); }
  } else if (armStyle === 'broken') {
    const L = armPath(-1), R = armPath(1);
    const mid = [L[0][0] + (L[1][0] - L[0][0]) * 0.9 - 4, L[0][1] + (L[1][1] - L[0][1]) * 0.9];
    arms.push({ pts: [L[0], mid], kind: 'stub', key: 'stub' });
    sparks = mid;
    arms.push({ pts: R, kind: 'tube', key: 'R' });
    hands.push({ x: R[2][0], y: R[2][1] + 8, flip: false, key: 'R' });
    // the snapped-off forearm lying on the ground to the left
    const gy = groundY - 8;
    arms.push({ pts: [[headCx - 196, gy + 1], [headCx - 156, gy - 2], [headCx - 116, gy - 4]], kind: 'tube', key: 'floor' });
    hands.push({ x: headCx - 204, y: gy - 4, flip: true, rot: 90, key: 'floor' });
  } else {
    for (const side of [-1, 1]) { const p = armPath(side), key = side < 0 ? 'L' : 'R'; arms.push({ pts: p, kind: armStyle === 'jointed' || armStyle === 'spring' || armStyle === 'telescopic' ? armStyle : 'tube', key }); hands.push({ x: p[2][0], y: p[2][1] + 8, flip: side < 0, key }); }
  }

  let defs = paint.defs, bodyRivets = '';
  let back = '';
  // ---- backdrop: soft halo behind the head + paper grain ----
  // (scary bots no longer get a blood-red halo disc: same soft halo as everyone else)
  const haloFill = dark ? (paint.classic ? '#ffffff' : paint.glow) : (bg.id === 'white' ? '#e9e6df' : '#ffffff');
  // a light touch only: a strong pale disc behind the bot washed the whole centre out
  const haloOp = dark ? 0.06 : (bg.id === 'white' ? 0.7 : 0.16);
  back += '<circle cx="' + cx + '" cy="' + (headCy + 40) + '" r="196" fill="' + haloFill + '" opacity="' + haloOp + '"/>';
  back += '<circle cx="' + cx + '" cy="' + (headCy + 40) + '" r="228" fill="' + haloFill + '" opacity="' + (haloOp * 0.35).toFixed(2) + '"/>';
  let grain = '';
  for (let i = 0; i < 0; i++) { // paper grain removed for sharpness
    grain += '<circle cx="' + (deco() * SW - OX).toFixed(1) + '" cy="' + (deco() * H).toFixed(1) + '" r="' + (0.5 + deco() * 1.1).toFixed(1) + '" fill="' + ink + '" opacity="' + (0.03 + deco() * 0.04).toFixed(2) + '"/>';
  }
  back += grain;

  let body = '';
  // animate: the scene comes alive too (stars twinkle, the sky object floats and glows, grass sways,
  // the companion hops). Timing is on its own seeded stream; the still art is unchanged.
  const liveOn = !!(opts && opts.animate), lr = mulberry32((seed ?? 0) * 52711 + index * 61 + 7);
  const ls = (v) => v.toFixed(2);
  if (dark) { const sf = renderStarfield(SW, H, rng, liveOn && ((st, i) => i % 3 ? st : sparkFlash(st, 1.8 + lr() * 2.4, lr() * 4, 0.5))); body += '<g transform="translate(' + -OX + ' 0)">' + (liveOn ? liveBg(sf, seed, index) : sf) + '</g>'; }
  { const sky = renderSky(cx, 24, picks.sky.id, rng);
    body += liveOn && sky ? '<g><animateTransform attributeName="transform" type="translate" values="0 0;' + (picks.sky.id === 'comet' ? '10 4' : '0 -4') + ';0 0" dur="' + ls(4 + lr() * 2) + 's" repeatCount="indefinite"/><animate attributeName="opacity" values="1;0.65;1" dur="' + ls(2.5 + lr() * 2) + 's" repeatCount="indefinite"/>' + sky + '</g>' : sky; }

  const grassColorHex = picks.grassColor.hex || '#34c25a';
  const sceneFrom = body.length; // ground, grass and shadows: still scenery (see opts.parts)
  { const gnd = renderGround(SW, groundY, picks.ground.id, rng, grassColorHex, deco);
    // grass sways from the ground line (skew pivots at groundY, so the ground itself stays put)
    // gallery tiles (opts.tile) keep the grass still: its ~250 blades swaying on every tile at once is what made the
    // live gallery stutter. The viewer and exports keep the sway. (The timing draw is made either way.)
    const gDur = ls(3.5 + lr() * 2), gLive = liveOn && !(opts && opts.tile);
    body += '<g transform="translate(' + -OX + ' 0)">' + (gLive ? '<g transform="translate(0 ' + groundY + ')"><g><animateTransform attributeName="transform" type="skewX" values="0;3;0;-3;0" dur="' + gDur + 's" repeatCount="indefinite"/><g transform="translate(0 ' + -groundY + ')">' + gnd + '</g></g></g>' : gnd) + '</g>'; }

  // ---- shadows: soft ground shadow + offset drop shadow of the silhouette ----
  const shadowCol = dark ? '#000000' : '#1c1c1c';
  body += '<ellipse cx="' + cx + '" cy="' + (groundY + 1) + '" rx="128" ry="11" fill="' + shadowCol + '" opacity="' + (dark ? 0.55 : 0.13) + '"/>';
  const sdx = 9, sdy = 7, sOp = dark ? 0.45 : 0.12;
  const tube = (pts, w, col, extra) => '<path d="' + pathD(pts) + '" fill="none" stroke="' + col + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"' + (extra || '') + '/>';
  let sil = '<path d="' + pathD(headPts) + ' Z"/><path d="' + pathD(bodyPts) + ' Z"/>';
  for (const a of arms) if (a.pts[0][1] < groundY - 20) sil += tube(a.pts, 20, shadowCol);
  sil += tube(legL, 20, shadowCol) + tube(legR, 20, shadowCol);
  body += '<g transform="translate(' + sdx + ' ' + sdy + ')" fill="' + shadowCol + '" opacity="' + sOp + '">' + sil + '</g>';
  const sceneTo = body.length;

  // ---- limbs, drawn under head/chest ----
  const limb = (pts, jit, thin, col) => {
    const p = chalkLine(pts, rng, jit);
    return tube(p, thin ? 15 : 22, ink) + tube(p, thin ? 8 : 14, col || solidFill);
  };
  const joint = (x, y, r) => '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r + '" fill="' + paint.shoe + '" stroke="' + ink + '" stroke-width="3.2"/>' +
    '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (r * 0.32).toFixed(1) + '" fill="' + ink + '"/>';
  // animate: arms and hands come alive. Each arm swings from its shoulder (hand moving with it), floating
  // hands drift, the broken stub twitches and the snapped-off forearm on the floor jerks now and then.
  // Arm and hand share one timing per key, so they move as one piece.
  const armMove = {};
  if (liveOn) {
    const ar2 = mulberry32((seed ?? 0) * 83003 + index * 59 + 11), f2 = (v) => v.toFixed(2);
    for (const a of arms) {
      const piv = a.key === 'floor' ? a.pts[2] : a.pts[0], px = piv[0].toFixed(1), py = piv[1].toFixed(1);
      const dir = a.key === 'L' ? -1 : 1, d = f2(2.8 + ar2() * 1.6), b = f2(a.key === 'L' ? 0 : 0.9 + ar2());
      let vals, kt = '';
      if (a.key === 'floor') { vals = [0, 0, 7, 0, 4, 0]; kt = ' keyTimes="0;0.6;0.66;0.72;0.78;1"'; }
      else if (a.key === 'stub') { vals = [0, 0, -9, 3, 0]; kt = ' keyTimes="0;0.7;0.75;0.8;1"'; }
      else vals = [0, (armStyle === 'on_floor' ? 3 : 7) * dir, 0];
      armMove[a.key] = '<animateTransform attributeName="transform" type="rotate" values="' + vals.map((v) => v + ' ' + px + ' ' + py).join(';') + '"' + kt + ' dur="' + d + 's" begin="-' + b + 's" repeatCount="indefinite"/>';
    }
    for (const h of hands) if (h.float) armMove[h.key] = '<animateTransform attributeName="transform" type="translate" values="0 0;0 ' + (h.key === 'L' ? -8 : 8) + ';0 0" dur="' + f2(2.4 + ar2()) + 's" repeatCount="indefinite"/>';
  }
  const moving = (key, markup) => armMove[key] ? '<g>' + armMove[key] + markup + '</g>' : markup;
  for (const a of arms) {
    const before = body;
    if (a.kind === 'jointed') {
      body += tube(a.pts, 12, ink) + tube(a.pts, 6.5, solidFill);
      body += joint(a.pts[1][0], a.pts[1][1], 8) + joint(a.pts[2][0], a.pts[2][1], 6);
    } else if (a.kind === 'telescopic') {
      // three nested sleeves, thinner toward the hand, with a metal collar at each join
      const [p0, p1, p2] = a.pts;
      const pm = [p1[0] + (p2[0] - p1[0]) * 0.5, p1[1] + (p2[1] - p1[1]) * 0.5];
      const segs = [[p0, p1, 18], [p1, pm, 14], [pm, p2, 10]];
      for (const [s0, s1, w] of segs) body += tube([s0, s1], w, ink) + tube([s0, s1], w - 6.5, solidFill);
      for (const [c, r] of [[p1, 10], [pm, 8]]) body += '<circle cx="' + c[0].toFixed(1) + '" cy="' + c[1].toFixed(1) + '" r="' + r + '" fill="' + paint.shoe + '" stroke="' + ink + '" stroke-width="3"/>' +
        '<path d="M ' + (c[0] - r * 0.55).toFixed(1) + ' ' + c[1].toFixed(1) + ' L ' + (c[0] + r * 0.55).toFixed(1) + ' ' + c[1].toFixed(1) + '" stroke="' + ink + '" stroke-width="1.6" opacity=".7"/>';
    } else if (a.kind === 'spring') {
      const c = coilPts(a.pts, 7, 6);
      body += tube(c, 6, ink) + tube(c, 2.6, solidFill);
    } else if (a.kind === 'stub') {
      body += limb(a.pts, 1.2);
      const [x, y] = a.pts[1];
      body += fillPath([[x - 9, y - 6], [x + 3, y - 10], [x + 1, y - 2], [x + 8, y + 4], [x - 4, y + 8], [x - 2, y + 1]], paint.fill) +
        doubleStroke([[x - 9, y - 6], [x + 3, y - 10], [x + 1, y - 2], [x + 8, y + 4], [x - 4, y + 8], [x - 2, y + 1], [x - 9, y - 6]], rng, 0.8, 'strokeMid');
    } else {
      body += limb(a.pts, 1.6);
    }
    if (armMove[a.key]) body = before + moving(a.key, body.slice(before.length));
  }
  if (sparks) {
    const sparkStart = body.length;
    const [sx, sy] = sparks;
    for (let i = 0; i < 6; i++) {
      const ang = -2.6 + i * 0.5 + rj(rng, 0.15), l1 = 10 + rng() * 3, l2 = l1 + 8 + rng() * 8;
      body += '<path d="M ' + (sx + Math.cos(ang) * l1).toFixed(1) + ' ' + (sy + Math.sin(ang) * l1).toFixed(1) + ' L ' + (sx + Math.cos(ang) * l2).toFixed(1) + ' ' + (sy + Math.sin(ang) * l2).toFixed(1) + '" stroke="#FFC93C" stroke-width="3" stroke-linecap="round"/>';
    }
    body += '<circle cx="' + sx + '" cy="' + sy + '" r="4" fill="#FFE27A"/>';
    if (liveOn) { const sp = body.slice(sparkStart), d = 0.9 + lr() * 0.6; body = body.slice(0, sparkStart) + sparkFlash(sp, d, 0, 0.35) + sparkFlash('<g transform="rotate(24 ' + sx + ' ' + sy + ')">' + sp + '</g>', d * 1.3, d * 0.4, 0); }
  }
  body += limb(legL, 1.2, peg, legFill) + limb(legR, 1.2, peg, legFill);
  // knee bolts
  for (const lx of [headCx - legX, headCx + legX]) body += joint(lx, (legTop + legEnd) / 2 + 6, peg ? 6 : 8);
  for (const h of hands) {
    let g = renderHand(h.x, h.y, picks.hands.id, rng, h.flip, handFill, ink);
    // hands read at thumbnail size (hands resting on the floor stay 1x so they sit on the ground)
    const hs = h.float ? 1.6 : (h.rot || armStyle === 'on_floor') ? 1 : 1.2;
    if (hs !== 1) g = '<g transform="translate(' + h.x + ' ' + h.y + ') scale(' + hs + ') translate(' + -h.x + ' ' + -h.y + ')">' + g + '</g>';
    if (h.rot) g = '<g transform="rotate(' + h.rot + ' ' + h.x + ' ' + h.y + ')">' + g + '</g>';
    g = moving(h.key, g);
    if (h.float) {
      const d = h.flip ? 1 : -1; // motion marks point back toward the body
      g += '<path d="M ' + (h.x + d * 30) + ' ' + (h.y - 6) + ' q ' + (d * 6) + ' 8 0 16 M ' + (h.x + d * 37) + ' ' + (h.y - 2) + ' q ' + (d * 4) + ' 6 0 10" stroke="' + ink + '" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".6"/>';
      g += '<ellipse cx="' + h.x + '" cy="' + (groundY + 1) + '" rx="12" ry="3" fill="' + shadowCol + '" opacity="' + (dark ? 0.4 : 0.1) + '"/>';
    }
    body += g;
  }

  // ---- halftone shading (dots fading in toward the right/bottom edge), clipped to each shape ----
  defs += '<pattern id="ht' + uid + '" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx="3.5" cy="3.5" r="1.7" fill="' + paint.shade + '"/></pattern>' +
    '<linearGradient id="hg' + uid + '" x1="0" y1="0" x2="1" y2="0.35"><stop offset="0.45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity="1"/></linearGradient>' +
    '<mask id="hm' + uid + '" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#hg' + uid + ')"/></mask>';
  if (headPaint !== paint) defs += headPaint.defs + '<pattern id="hth' + uid + '" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx="3.5" cy="3.5" r="1.7" fill="' + headPaint.shade + '"/></pattern>';
  const block = (pts, key, pp) => {
    pp = pp || paint;
    const pat = pp === paint ? 'ht' : 'hth';
    // colour plate sits exactly under the ink outline so it fills the whole shape (no gaps at the edges);
    // rng draws kept so the rest of the piece renders the same
    rng(); rng();
    const moved = pts;
    chalkLine(closeLoop(moved), rng, 1.2);
    let o = fillPath(closeLoop(moved), pp.fill);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of moved) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const cid = 'sc' + key + uid;
    defs += '<clipPath id="' + cid + '"><path d="' + pathD(moved) + ' Z"/></clipPath>';
    o += '<rect x="' + (x0 + 3).toFixed(1) + '" y="' + (y0 + 3).toFixed(1) + '" width="' + (x1 - x0 - 6).toFixed(1) + '" height="' + (y1 - y0 - 6).toFixed(1) + '" fill="url(#' + pat + uid + ')" mask="url(#hm' + uid + ')" clip-path="url(#' + cid + ')" opacity="' + (pp.classic ? 0.35 : pp.fill.startsWith('url(') ? 0.32 : 0.55) + '"/>';
    return o;
  };

  // ---- head ----
  const headMark = body.length; // live: the whole head section moves on the neck
  body += renderHair(headCx, headTop, picks.hair.id, rng, (x) => { const t = topYAt(headPts, x); return Number.isFinite(t) ? t + 3 : headTop; });
  body += block(headPts, 'h', headPaint);
  const headOutline = closeLoop(headPts);
  body += doubleStroke(headOutline, rng, 2.5, 'strokeThick');
  body += rivets(headPts, headCx, headCy, ink);
  body += chalkGrain(headOutline, rng, ink, 0.12);
  if (headKind === 'tv') {
    // screen bezel + two little dials: reads instantly as a CRT head
    body += doubleStroke(closeLoop(rrPts(headCx - 6, headCy, hh * 1.2 - 22, hh * 0.84 - 13, 14)), rng, 1, 'strokeMid');
    body += joint(headCx + hh * 1.2 - 10, headCy - 18, 5) + joint(headCx + hh * 1.2 - 10, headCy + 6, 5);
  } else if (headKind === 'dome') {
    // (the dome's horizontal seam line read as a stray line across the face: removed, rng draws kept)
    doubleStroke([[headCx - hh + 6, headCy + hh * 0.35], [headCx + hh - 6, headCy + hh * 0.35]], rng, 1, 'strokeMid');
  }
  const earX = halfWidthAt(headPts, headCx, headCy) + 24;
  body += renderEars(headCx - earX, headCy, picks.ears.id, rng, true, headPaint.fill, headPaint.shade, ink);
  body += renderEars(headCx + earX, headCy, picks.ears.id, rng, false, headPaint.fill, headPaint.shade, ink);
  // no cheek blush (robots don't blush); scary bots get cracks and grime
  const bx = Math.min(50, halfWidthAt(headPts, headCx, headCy + 20) - 20);
  if (scary) {
    // dark sockets behind the eyes
    body += '<ellipse cx="' + (headCx - 32) + '" cy="' + (headCy - 8) + '" rx="27" ry="24" fill="#000" opacity=".28"/><ellipse cx="' + (headCx + 32) + '" cy="' + (headCy - 8) + '" rx="27" ry="24" fill="#000" opacity=".28"/>';
    // a crack running in from the top of the head
    const side = fear() < 0.5 ? -1 : 1, x0 = headCx + side * (18 + fear() * 30), y0 = topYAt(headPts, x0);
    const top = Number.isFinite(y0) ? y0 + 2 : headTop + 4;
    const crack = [[x0, top], [x0 + side * 8, top + 16], [x0 - side * 3, top + 26], [x0 + side * 10, top + 44]];
    body += '<path d="' + pathD(crack) + ' M ' + (x0 - side * 3).toFixed(1) + ' ' + (top + 26) + ' L ' + (x0 - side * 16).toFixed(1) + ' ' + (top + 34) + '" fill="none" stroke="' + ink + '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>';
    // rust streaks running down the cheeks
    for (const sx of [-1, 1]) if (fear() < 0.6) {
      const x = headCx + sx * (bx + 4), y = headCy + 8, len = 16 + fear() * 18;
      body += '<path d="M ' + (x - 3) + ' ' + y + ' Q ' + (x - 2) + ' ' + (y + len * 0.7) + ' ' + (x - 3) + ' ' + (y + len) + ' Q ' + x + ' ' + (y + len + 6) + ' ' + (x + 3) + ' ' + (y + len) + ' Q ' + (x + 2) + ' ' + (y + len * 0.7) + ' ' + (x + 3) + ' ' + y + ' Z" fill="#7a2a0e" opacity=".7"/>';
    }
  }
  const eyeColorHex = picks.eyeColor.hex || null;
  if (eyeColorHex) {
    defs += '<radialGradient id="eg' + uid + '"><stop offset="0.5" stop-color="' + eyeColorHex + '" stop-opacity="0.6"/><stop offset="1" stop-color="' + eyeColorHex + '" stop-opacity="0"/></radialGradient>';
    body += '<circle cx="' + (headCx - 32) + '" cy="' + (headCy - 12) + '" r="27" fill="url(#eg' + uid + ')"/>';
    body += '<circle cx="' + (headCx + 32) + '" cy="' + (headCy - 12) + '" r="27" fill="url(#eg' + uid + ')"/>';
  }
  // animate (opts.animate): eyes blink now and then and their glow breathes. Timing comes from its own
  // seeded stream so the still art and every trait stay exactly the same
  const anim = !!(opts && opts.animate), ar = mulberry32((seed ?? 0) * 31337 + index * 101 + 5);
  ar(); const blinkAt = (ar() * 3).toFixed(2), bobDur = (2.6 + ar() * 1.4).toFixed(2);
  const eyesSvg = renderEyes(headCx, headCy - 12, picks.eyes.id, rng, ink, eyeColorHex, uid, dark);
  const ey = headCy - 12;
  body += '<g transform="translate(' + headCx + ' ' + ey + ') scale(1.06) translate(' + -headCx + ' ' + -ey + ')">' +
    eyesSvg + (anim ? lensLids(headCx, ey, picks.eyes.id, +blinkAt / 3) : '') + '</g>';
  if (anim && eyeColorHex) body = body.replace(/(<circle cx="[^"]*" cy="[^"]*" r="27" fill="url\(#eg[^)]*\)")\/>/g, '$1><animate attributeName="opacity" values="0.55;1;0.55" dur="' + (2 + ar() * 1.5).toFixed(2) + 's" repeatCount="indefinite"/></circle>');
  // on a TV head the mouth must sit inside the screen bezel (it used to straddle the bezel line)
  let mouthDy = 44;
  if (headKind === 'tv') {
    const bezelBottom = hh * 0.84 - 13, below = /fang|jaws/.test(picks.mouth.id) ? 22 : 14;
    mouthDy = Math.min(mouthDy, bezelBottom - below - 4);
  }
  body += renderMouth(headCx, headCy + mouthDy, picks.mouth.id, rng, eyeColorHex || '#5fe1ff', anim ? mulberry32(((seed ?? 0) * 9203 + index * 113 + 17) >>> 0) : null);
  if (scary) {
    // heavy brow plates slanting down to the nose: the angry glare
    // plates sit ~6px clear of the camera-lens eyes (bezel r≈20 after the 1.06 eye scale); they used to rest on them
    // the outer end also stays ~6px inside the head outline: narrow heads (capsule, dome, hex) taper up here and
    // full-length plates used to run into the line
    const by = headCy - 12 - 32, browStart = body.length;
    let reach = Math.min(52, Math.min(halfWidthAt(headPts, headCx, by - 11), halfWidthAt(headPts, headCx, by + 1)) - 14);
    // ...and clear of the corner bolts (rivets() puts them at 82% toward the -45/-135 degree extremes)
    let bolt = headPts[0], bd = -Infinity;
    for (const p of headPts) { const d = (p[0] - headCx) - (p[1] - headCy); if (d > bd) { bd = d; bolt = p; } }
    const boltX = (bolt[0] - headCx) * 0.82, boltY = headCy + (bolt[1] - headCy) * 0.82;
    const segDist = (r) => { const x0 = 12, y0 = by + 5, x1 = r, y1 = by - 4.5, t = Math.max(0, Math.min(1, ((boltX - x0) * (x1 - x0) + (boltY - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2))); return Math.hypot(x0 + t * (x1 - x0) - boltX, y0 + t * (y1 - y0) - boltY); };
    while (reach > 34 && segDist(reach) < 12) reach -= 1;
    for (const sd of [-1, 1]) {
      const outer = [headCx + sd * reach, by - 8], inner = [headCx + sd * 12, by + 2];
      body += '<path d="M ' + outer[0] + ' ' + outer[1] + ' L ' + inner[0] + ' ' + inner[1] + ' L ' + inner[0] + ' ' + (inner[1] + 6) + ' L ' + outer[0] + ' ' + (outer[1] + 7) + ' Z" fill="' + ink + '" stroke="' + ink + '" stroke-width="3" stroke-linejoin="round"/>';
      body += '<circle cx="' + (outer[0] - sd * 6) + '" cy="' + (outer[1] + 3.5) + '" r="1.6" fill="' + (dark ? '#1c1c1c' : '#ffffff') + '" opacity=".6"/>';
    }
    if (anim) body = body.slice(0, browStart) + liveBrows(body.slice(browStart), mulberry32((seed ?? 0) * 31337 + index * 101 + 77), 4);
    // oil dripping from a corner of the mouth
    const dx = headCx + (fear() < 0.5 ? -18 : 20), dy = headCy + 47, dl = 14 + fear() * 16;
    body += '<path d="M ' + (dx - 3) + ' ' + dy + ' Q ' + (dx - 2) + ' ' + (dy + dl * 0.7) + ' ' + (dx - 4) + ' ' + (dy + dl) + ' Q ' + dx + ' ' + (dy + dl + 8) + ' ' + (dx + 4) + ' ' + (dy + dl) + ' Q ' + (dx + 2) + ' ' + (dy + dl * 0.7) + ' ' + (dx + 3) + ' ' + dy + ' Z" fill="#141414"/>' +
      '<circle cx="' + (dx - 1) + '" cy="' + (dy + dl + 1) + '" r="1.3" fill="#ffffff" opacity=".5"/>';
  }

  if (opts && opts.animate) { const hb = bottomYAt(headPts, headCx), hm = liveHeadMove(mulberry32(((seed ?? 0) * 7717 + index * 131 + 4019) >>> 0), headCx, Number.isFinite(hb) ? hb : headCy + 80, 1, 0.8); body = body.slice(0, headMark) + hm.open + body.slice(headMark) + hm.close; }
  // ---- neck + chest ----
  const neck = chalkLine([[headCx, neckTop - 2], [headCx, neckTop + neckLen + 2]], rng, 0.8); // rng draw kept
  void neck;
  // mechanical neck: ribbed metal conduit, two wires looping from head to body, bolted collars
  // span the real gap: some head shapes end above neckTop, some bodies start below it
  let headBot = bottomYAt(headPts, headCx), bodyTopY = topYAt(bodyPts, headCx);
  if (!Number.isFinite(headBot)) headBot = neckTop;
  if (!Number.isFinite(bodyTopY)) bodyTopY = neckTop + neckLen;
  const nT = headBot - 3, nB = bodyTopY + 4, nMid = (headBot + bodyTopY) / 2, nH = bodyTopY - headBot;
  body += '<rect x="' + (headCx - 7) + '" y="' + nT + '" width="14" height="' + (nB - nT) + '" rx="3" fill="#3a3f46" stroke="' + ink + '" stroke-width="3"/>';
  for (let y = nT + 4; y < nB - 1; y += 4) body += '<path d="M ' + (headCx - 6) + ' ' + y + ' L ' + (headCx + 6) + ' ' + y + '" stroke="#8a929c" stroke-width="1.6" stroke-linecap="round"/>';
  const collar = (y) => '<rect x="' + (headCx - 16) + '" y="' + (y - 3) + '" width="32" height="6" rx="2" fill="#59616b" stroke="' + ink + '" stroke-width="2.2"/>' +
    '<circle cx="' + (headCx - 11) + '" cy="' + y + '" r="1.4" fill="#c9d0d8"/><circle cx="' + (headCx + 11) + '" cy="' + y + '" r="1.4" fill="#c9d0d8"/>';
  body += collar(headBot + 1);
  body += block(bodyPts, 'b');
  // lower collar sits on the body plate (drawn after it so it stays visible)
  void nMid;
  // internals, seen on the body only, inside an open bolted service hatch. Five types (the
  // 'internals' trait): circuit board, reactor core, hydraulics, gearbox and coolant. Each wires
  // or plumbs the junction box under the neck to the shoulder and hip sockets differently.
  { const sy = shoulderY + 4, hw = halfWidthAt(bodyPts, headCx, sy);
    const hubY = bodyTopY + 15, kind = (picks.internals && picks.internals.id) || 'circuit';
    const shoulderEnds = [], hipEnds = [];
    if (Number.isFinite(hw)) for (const sd of [-1, 1]) shoulderEnds.push([headCx + sd * (hw - 2), sy, 9]);
    for (const lx of [headCx - legX, headCx + legX]) { const by = bottomYAt(bodyPts, lx); if (Number.isFinite(by)) hipEnds.push([lx, by - 3, 10]); }
    const cid = 'iw' + uid;
    defs += '<clipPath id="' + cid + '"><path d="' + pathD(bodyPts) + ' Z"/></clipPath>';
    const f1 = (v) => (+v).toFixed(1);
    const R = (x, y, w, h, rx, fill, sw, extra) => '<rect x="' + f1(x) + '" y="' + f1(y) + '" width="' + f1(w) + '" height="' + f1(h) + '" rx="' + rx + '" fill="' + fill + '"' + (sw ? ' stroke="' + ink + '" stroke-width="' + sw + '"' : '') + (extra || '') + '/>';
    const L = (pts, col, wd, extra) => '<path d="M ' + pts.map((p) => f1(p[0]) + ' ' + f1(p[1])).join(' L ') + '" fill="none" stroke="' + col + '" stroke-width="' + wd + '" stroke-linecap="round" stroke-linejoin="round"' + (extra || '') + '/>';
    const C = (x, y, r, fill, sw, extra) => '<circle cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + f1(r) + '" fill="' + fill + '"' + (sw ? ' stroke="' + ink + '" stroke-width="' + sw + '"' : '') + (extra || '') + '/>';
    const copper = '#d9a441', pad = (x, y) => C(x, y, 2.2, copper, 0, ' stroke="#5a3a10" stroke-width="0.8"');
    const cubD = (P, ox, oy) => 'M ' + P.map((p, i) => (i === 1 ? 'C ' : '') + f1(p[0] + (ox || 0)) + ' ' + f1(p[1] + (oy || 0))).join(' ');
    const cub = (P, t) => { const u = 1 - t; return [0, 1].map((i) => u*u*u*P[0][i] + 3*u*u*t*P[1][i] + 3*u*t*t*P[2][i] + t*t*t*P[3][i]); };
    const strandSets = [['#c8302a', '#1a1a1a', '#e8b020'], ['#2a6fd6', '#e8e8e8', '#c8302a'], ['#e8b020', '#2e9e4f', '#1a1a1a'], ['#2e9e4f', '#2a6fd6', '#e8e8e8']];
    const harness = (P, set, ties) => {
      const len = Math.hypot(P[3][0] - P[0][0], P[3][1] - P[0][1]) || 1, nx = -(P[3][1] - P[0][1]) / len, ny = (P[3][0] - P[0][0]) / len;
      let o = '<path d="' + cubD(P) + '" fill="none" stroke="' + ink + '" stroke-width="10" stroke-linecap="round"/><path d="' + cubD(P) + '" fill="none" stroke="#2a2d33" stroke-width="7.4" stroke-linecap="round"/>';
      set.forEach((c, j) => { const off = (j - 1) * 2.2; o += '<path d="' + cubD(P, nx * off, ny * off) + '" fill="none" stroke="' + c + '" stroke-width="1.8" stroke-linecap="round"/>'; });
      for (const t of ties) {
        const a = cub(P, t), b = cub(P, t + 0.02), tl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, qx = -(b[1] - a[1]) / tl * 6, qy = (b[0] - a[0]) / tl * 6;
        o += L([[a[0] - qx, a[1] - qy], [a[0] + qx, a[1] + qy]], ink, 3.6) + L([[a[0] - qx * 0.8, a[1] - qy * 0.8], [a[0] + qx * 0.8, a[1] + qy * 0.8]], '#e8e8e8', 1.6);
      }
      return o;
    };
    // thick single cable / pipe (armoured power cable, coolant pipe)
    const pipe = (P, col, wd, stripe) => '<path d="' + cubD(P) + '" fill="none" stroke="' + ink + '" stroke-width="' + (wd + 3.5) + '" stroke-linecap="round"/><path d="' + cubD(P) + '" fill="none" stroke="' + col + '" stroke-width="' + wd + '" stroke-linecap="round"/>' +
      (stripe ? '<path d="' + cubD(P) + '" fill="none" stroke="' + stripe + '" stroke-width="' + (wd * 0.3) + '" stroke-linecap="round" stroke-dasharray="4 4"/>' : '');
    const toShoulder = (x0, y0, k) => { const [ex, ey] = shoulderEnds[k]; return [[x0, y0], [x0 + (ex - x0) * 0.3, y0 + (ey - y0) * 0.2], [ex - (ex - x0) * 0.3, ey], [ex, ey]]; };
    const toHip = (x0, y0, k) => { const [ex, ey] = hipEnds[k]; return [[x0, y0], [x0, y0 + 8], [ex, ey - 12], [ex, ey]]; };
    let w = '';
    // --- hatch: recessed cavity inset from the body edge
    const cTop = Math.max(bodyTopY + 30, chestCy - ch * 0.5), cBot = chestCy + ch * 0.72;
    let cw = Infinity;
    for (const yy of [cTop, (cTop + cBot) / 2, cBot]) { const h2 = halfWidthAt(bodyPts, headCx, yy); if (Number.isFinite(h2)) cw = Math.min(cw, h2); }
    cw = Number.isFinite(cw) ? Math.min(cw * 0.78, 64) : 50;
    const cx0 = headCx - cw, cx1 = headCx + cw, cH = cBot - cTop, cMid = (cTop + cBot) / 2;
    w += R(cx0 - 5, cTop - 5, cw * 2 + 10, cH + 10, 7, '#59616b', 3.2);
    w += R(cx0, cTop, cw * 2, cH, 4, '#161a20', 2.2);
    for (let x = cx0 + 6; x < cx1 - 2; x += 8) w += L([[x, cTop + 2], [x, cBot - 2]], '#1f252d', 1);
    for (const [x, y] of [[cx0 - 1, cTop - 1], [cx1 + 1, cTop - 1], [cx0 - 1, cBot + 1], [cx1 + 1, cBot + 1]]) w += C(x, y, 2, '#c9d0d8', 0.9);
    const glowCol = eyeColorHex || '#5fe1ff';
    // live internals (animate only; own timing stream, so the still art and every other draw are unchanged)
    const ir = mulberry32(((seed ?? 0) * 7349 + index * 97 + 11) >>> 0), ip = () => (ir() * 4).toFixed(2), id2 = (a, b) => (a + ir() * (b - a)).toFixed(2);
    const anim = (el, a) => liveOn ? el.replace(/\/>$/, '>' + a + '</' + el.match(/^<(\w+)/)[1] + '>') : el;
    const spin = (inner, x, y, dur, dir) => liveOn ? '<g>' + inner + '<animateTransform attributeName="transform" type="rotate" values="0 ' + f1(x) + ' ' + f1(y) + ';' + (dir * 360) + ' ' + f1(x) + ' ' + f1(y) + '" dur="' + dur + 's" repeatCount="indefinite"/></g>' : inner;
    const swing = (inner, x, y, vals, dur) => liveOn ? '<g>' + inner + '<animateTransform attributeName="transform" type="rotate" values="' + vals.map((v) => v + ' ' + f1(x) + ' ' + f1(y)).join(';') + '" keyTimes="' + vals.map((v, i) => (i / (vals.length - 1)).toFixed(3)).join(';') + '" calcMode="spline" keySplines="' + Array(vals.length - 1).fill('0.45 0 0.55 1').join(';') + '" dur="' + dur + 's" begin="-' + ip() + 's" repeatCount="indefinite"/></g>' : inner;
    const blink = (vals, dur) => '<animate attributeName="opacity" values="' + vals + '" dur="' + dur + 's" begin="-' + ip() + 's" repeatCount="indefinite"/>';

    if (kind === 'circuit') {
      const bw = Math.min(46, cw * 1.1), bh = Math.min(30, cH * 0.36), bx = headCx - bw / 2, byy = cTop + 8;
      w += R(bx, byy, bw, bh, 3, '#262c35', 2.2);
      for (let k = 0; k < 6; k++) w += L([[bx + 5 + k * ((bw - 10) / 5), byy + 3], [bx + 5 + k * ((bw - 10) / 5), byy + bh * 0.42]], '#8a929c', 1.6);
      w += R(headCx - bw * 0.22, byy + bh * 0.5, bw * 0.44, bh * 0.36, 1.5, copper, 1.2) + R(headCx - bw * 0.13, byy + bh * 0.56, bw * 0.26, bh * 0.22, 1, '#1a1d22', 0);
      ['#7dff3a', '#ffb020', '#ff3b3b', '#5fe1ff'].forEach((c, k) => { w += anim(C(bx + bw - 5, byy + 5 + k * ((bh - 10) / 3), 1.5, c, 0), blink(k % 2 ? '1;1;.15;1' : '1;.15;1;1', id2(0.8, 2.2))); });
      for (let k = 0; k < 4; k++) { const py = byy + 6 + k * ((bh - 12) / 3); w += L([[bx, py], [bx - 3, py]], '#c9d0d8', 1.3) + L([[bx + bw, py], [bx + bw + 3, py]], '#c9d0d8', 1.3); }
      w += R(headCx - 8, hubY + 4, 16, byy - hubY - 3, 1, '#1a1a1a', 0);
      ['#c8302a', '#e8b020', '#2e9e4f', '#2a6fd6', '#e8e8e8'].forEach((c, k) => { const x = headCx - 6 + k * 3; w += L([[x, hubY + 5], [x, byy + 1]], c, 1.6); });
      const icY = byy + bh + 10, icW = Math.min(16, cw * 0.42), icH = 11, icL = headCx - cw * 0.55, icR = headCx + cw * 0.55;
      const ic = (x) => { let o = R(x - icW / 2, icY, icW, icH, 1.2, '#1d2026', 1.6) + C(x - icW / 2 + 3, icY + 3, 1, '#8a929c', 0);
        for (let k = 0; k < 3; k++) { const px = x - icW / 2 + 4 + k * ((icW - 8) / 2); o += L([[px, icY], [px, icY - 2.6]], '#c9d0d8', 1.2) + L([[px, icY + icH], [px, icY + icH + 2.6]], '#c9d0d8', 1.2); } return o; };
      const cellW = Math.min(30, cw * 0.9), cellY = cBot - 15;
      w += L([[bx - 3, byy + 6], [icL, byy + 6], [icL, icY - 3]], copper, 1.6) + L([[bx + bw + 3, byy + 6 + (bh - 12) / 3], [icR, byy + 6 + (bh - 12) / 3], [icR, icY - 3]], copper, 1.6);
      w += L([[icL, icY + icH + 3], [icL, cellY + 4], [headCx - cellW / 2, cellY + 4]], copper, 1.6) + L([[icR, icY + icH + 3], [icR, cellY + 4], [headCx + cellW / 2, cellY + 4]], copper, 1.6);
      for (const [x, y] of [[icL, byy + 6], [icR, byy + 6 + (bh - 12) / 3]]) w += pad(x, y);
      w += ic(icL) + ic(icR);
      for (let k = -1; k <= 1; k++) { const x = headCx + k * 7; w += (k === 0 ? anim(R(x - 2.8, icY + 1, 5.6, 10, 1.8, '#2a6fd6', 1.2), '<animate attributeName="fill" values="#2a6fd6;#7fb4ff;#2a6fd6" dur="' + id2(1.2, 2) + 's" repeatCount="indefinite"/>') : R(x - 2.8, icY + 1, 5.6, 10, 1.8, '#1d2026', 1.2)) + R(x - 2.8, icY + 1, 5.6, 2.4, 1, '#c9d0d8', 0); }
      w += R(headCx - cellW / 2, cellY, cellW, 10, 2, '#2b2f36', 1.8) + R(headCx + cellW / 2, cellY + 3, 2.5, 4, 0.8, '#c9d0d8', 0);
      // live: the battery charges bar by bar, then drops back to three
      const chg = id2(3, 4.5);
      for (let k = 0; k < 4; k++) w += anim(R(headCx - cellW / 2 + 3 + k * ((cellW - 6) / 4), cellY + 2.5, (cellW - 6) / 4 - 1.5, 5, 0.8, k < 3 ? '#7dff3a' : '#3a3f46', 0),
        '<animate attributeName="fill" values="' + [3, 1, 2, 3, 4].map((n) => k < n ? '#7dff3a' : '#3a3f46').join(';') + '" keyTimes="0;.2;.4;.6;.8" calcMode="discrete" dur="' + chg + 's" repeatCount="indefinite"/>');
      shoulderEnds.forEach((e, k) => { w += harness(toShoulder(headCx + (k ? 10 : -10), hubY, k), strandSets[k], [0.5]); });
      hipEnds.forEach((e, k) => { w += harness(toHip(headCx + (k ? 1 : -1) * (cellW / 2 - 4), cellY + 10, k), strandSets[k + 2], []); });
    } else if (kind === 'reactor') {
      // glowing power core in a bolted ring, copper coils either side, armoured power cables out
      const rr = Math.min(cw * 0.55, cH * 0.36), cy = cMid - 2;
      for (const sd of [-1, 1]) {
        const x = headCx + sd * (cw * 0.72);
        w += R(x - 6, cy - rr * 0.9, 12, rr * 1.8, 3, '#3a3f46', 1.6);
        for (let k = 0; k < 6; k++) w += L([[x - 6, cy - rr * 0.75 + k * (rr * 1.5 / 5)], [x + 6, cy - rr * 0.75 + k * (rr * 1.5 / 5)]], copper, 2.2);
      }
      shoulderEnds.forEach((e, k) => { w += pipe(toShoulder(headCx + (k ? 6 : -6), hubY, k), '#e8641a', 5.2, '#1a1a1a'); });
      hipEnds.forEach((e, k) => { w += pipe(toHip(headCx + (k ? 1 : -1) * rr * 0.5, cy + rr * 0.8, k), '#e8641a', 5.2, '#1a1a1a'); });
      w += pipe([[headCx, hubY + 4], [headCx, hubY + 10], [headCx, cy - rr - 6], [headCx, cy - rr + 2]], '#e8641a', 5.2, '#1a1a1a');
      w += C(headCx, cy, rr + 4, '#59616b', 2.6) + C(headCx, cy, rr, '#0b0d12', 1.8);
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; w += C(headCx + Math.cos(a) * (rr + 2), cy + Math.sin(a) * (rr + 2), 1.4, '#c9d0d8', 0); }
      const pd = id2(1.6, 2.4);
      w += anim(C(headCx, cy, rr * 0.82, glowCol, 0, ' opacity=".25"'), '<animate attributeName="opacity" values=".25;.6;.25" dur="' + pd + 's" repeatCount="indefinite"/>') + anim(C(headCx, cy, rr * 0.6, glowCol, 0, ' opacity=".55"'), '<animate attributeName="opacity" values=".55;.9;.55" dur="' + pd + 's" repeatCount="indefinite"/>') + C(headCx, cy, rr * 0.38, glowCol, 1.2) + C(headCx, cy, rr * 0.16, '#ffffff', 0);
      let spokes = '';
      for (let k = 0; k < 3; k++) { const a = k * 2 * Math.PI / 3 - Math.PI / 2; spokes += L([[headCx + Math.cos(a) * rr * 0.42, cy + Math.sin(a) * rr * 0.42], [headCx + Math.cos(a) * rr * 0.78, cy + Math.sin(a) * rr * 0.78]], '#0b0d12', 2.2); }
      w += spin(spokes, headCx, cy, id2(5, 8), ir() < 0.5 ? 1 : -1);
    } else if (kind === 'hydraulics') {
      // pump with a pressure gauge; pistons drive each arm and leg; pipes with red valve wheels
      const pw = Math.min(34, cw * 0.9), ph = Math.min(26, cH * 0.32), px0 = headCx - pw / 2, py0 = cMid - ph / 2 - 4;
      const piston = (x0, y0, x1, y1) => {
        const mx = x0 + (x1 - x0) * 0.55, my = y0 + (y1 - y0) * 0.55, a = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(a) * 5, ny = Math.cos(a) * 5;
        const cyl = '<path d="M ' + f1(x0 + nx) + ' ' + f1(y0 + ny) + ' L ' + f1(mx + nx) + ' ' + f1(my + ny) + ' L ' + f1(mx - nx) + ' ' + f1(my - ny) + ' L ' + f1(x0 - nx) + ' ' + f1(y0 - ny) + ' Z" fill="#59616b" stroke="' + ink + '" stroke-width="1.8" stroke-linejoin="round"/>';
        const rod = L([[mx, my], [x1, y1]], ink, 5) + L([[mx, my], [x1, y1]], '#d8dee6', 2.6), collarC = C(mx, my, 2.2, '#3a3f46', 1);
        if (!liveOn) return cyl + rod + collarC;
        // live: the cylinder pumps along its rod (an extra stretch of rod underneath fills the gap it leaves)
        const ux = Math.cos(a), uy = Math.sin(a), k = 4, d = id2(1.1, 1.8);
        const under = L([[mx - ux * (k + 2), my - uy * (k + 2)], [mx, my]], ink, 5) + L([[mx - ux * (k + 2), my - uy * (k + 2)], [mx, my]], '#d8dee6', 2.6);
        return under + '<g>' + cyl + collarC + '<animateTransform attributeName="transform" type="translate" values="0 0;' + f1(-ux * k) + ' ' + f1(-uy * k) + ';0 0" keyTimes="0;.5;1" calcMode="spline" keySplines="0.45 0 0.55 1;0.45 0 0.55 1" dur="' + d + 's" repeatCount="indefinite"/></g>' + rod;
      };
      shoulderEnds.forEach(([ex, ey], k) => { w += piston(headCx + (k ? 1 : -1) * pw * 0.35, py0, ex, ey); });
      hipEnds.forEach(([ex, ey], k) => { w += piston(headCx + (k ? 1 : -1) * pw * 0.35, py0 + ph, ex, ey); });
      // pipes from the neck box into the pump, with valve wheels
      for (const sd of [-1, 1]) {
        const x = headCx + sd * 6, P = [[x, hubY + 4], [x, hubY + 14], [x + sd * 8, py0 - 10], [x + sd * 8, py0]];
        w += pipe(P, '#b8c2cc', 3.4);
        const v = cub(P, 0.55); w += C(v[0], v[1], 4.2, '#c8302a', 1.4) + swing(L([[v[0] - 3, v[1]], [v[0] + 3, v[1]]], '#1a1a1a', 1) + L([[v[0], v[1] - 3], [v[0], v[1] + 3]], '#1a1a1a', 1), v[0], v[1], [0, sd * 90, sd * 90, 0], id2(5, 7));
      }
      w += R(px0, py0, pw, ph, 3, '#3a4250', 2.2);
      for (let k = 0; k < 3; k++) w += L([[px0 + 4, py0 + 5 + k * 5], [px0 + pw * 0.45, py0 + 5 + k * 5]], '#8a929c', 1.4);
      const gx = px0 + pw * 0.72, gy = py0 + ph / 2, gr = Math.min(8, ph * 0.34);
      w += C(gx, gy, gr, '#f2efe6', 1.6) + swing(L([[gx, gy], [gx + gr * 0.6, gy - gr * 0.5]], '#c8302a', 1.4), gx, gy, [0, -35, -20, -45, 0], id2(2.2, 3.2)) + C(gx, gy, 1.2, '#1a1a1a', 0);
      for (let k = 0; k < 5; k++) { const a = Math.PI * (0.8 + k * 0.35); w += L([[gx + Math.cos(a) * gr * 0.75, gy + Math.sin(a) * gr * 0.75], [gx + Math.cos(a) * gr * 0.95, gy + Math.sin(a) * gr * 0.95]], '#1a1a1a', 0.8); }
      w += R(headCx - pw * 0.4, py0 + ph + 3, pw * 0.8, 6, 2, '#2b2f36', 1.4);
    } else if (kind === 'gearbox') {
      // meshing gears and a drive belt, a small motor, wires to the sockets
      const gear = (x, y, r, teeth, col, rot) => {
        let d = '';
        for (let k = 0; k < teeth * 2; k++) {
          const a0 = rot + (k / (teeth * 2)) * Math.PI * 2, a1 = rot + ((k + 1) / (teeth * 2)) * Math.PI * 2, rad = k % 2 ? r * 0.8 : r;
          d += (k ? ' L ' : 'M ') + f1(x + Math.cos(a0) * rad) + ' ' + f1(y + Math.sin(a0) * rad) + ' L ' + f1(x + Math.cos(a1) * rad) + ' ' + f1(y + Math.sin(a1) * rad);
        }
        return '<path d="' + d + ' Z" fill="' + col + '" stroke="' + ink + '" stroke-width="1.8" stroke-linejoin="round"/>' + C(x, y, r * 0.35, '#2b2f36', 1.4) + C(x, y, r * 0.12, '#c9d0d8', 0);
      };
      shoulderEnds.forEach((e, k) => { w += harness(toShoulder(headCx + (k ? 10 : -10), hubY, k), strandSets[k], [0.5]); });
      const gR = Math.min(cw * 0.42, cH * 0.28), g1x = headCx - cw * 0.28, g1y = cMid - 4, g2r = gR * 0.62;
      const g2x = g1x + gR * 0.8 + g2r * 0.8 + 1, g2y = g1y + gR * 0.35, g3r = gR * 0.5, g3x = g1x - 2, g3y = g1y + gR + g3r - 1;
      hipEnds.forEach((e, k) => { w += harness(toHip(k ? g2x : g3x, k ? g2y + g2r : g3y + g3r, k), strandSets[k + 2], []); });
      // drive belt to a motor near the top
      const mx = headCx + cw * 0.55, my = cTop + 12;
      w += L([[g2x, g2y - g2r * 0.5], [mx, my - 4]], '#1a1a1a', 3) + L([[g2x + g2r * 0.5, g2y], [mx + 5, my + 2]], '#1a1a1a', 3);
      // live: the belt runs (moving dashes), the gears turn in mesh (speed by tooth count, neighbours opposite ways)
      const gT = +id2(7, 10), gd = ir() < 0.5 ? 1 : -1;
      if (liveOn) for (const [a1, b1] of [[[g2x, g2y - g2r * 0.5], [mx, my - 4]], [[g2x + g2r * 0.5, g2y], [mx + 5, my + 2]]]) w += anim(L([a1, b1], '#6b7380', 1.2, ' stroke-dasharray="2 4"'), '<animate attributeName="stroke-dashoffset" values="0;' + (gd * 12) + '" dur="' + (gT / 10).toFixed(2) + 's" repeatCount="indefinite"/>');
      w += spin(gear(g1x, g1y, gR, 10, '#c9a227', 0.1), g1x, g1y, gT.toFixed(2), gd) + spin(gear(g2x, g2y, g2r, 8, '#9aa3ad', 0.35), g2x, g2y, (gT * 0.8).toFixed(2), -gd) + spin(gear(g3x, g3y, g3r, 7, '#b4532a', 0.2), g3x, g3y, (gT * 0.7).toFixed(2), -gd);
      w += R(mx - 9, my - 8, 18, 16, 3, '#2a6fd6', 1.8) + spin(C(mx, my, 4, '#c9d0d8', 1.2) + (liveOn ? L([[mx, my - 3.2], [mx, my]], '#1a3f80', 1.2) : ''), mx, my, (gT / 6).toFixed(2), gd) + L([[mx - 6, my - 8], [mx - 6, my + 8]], '#1a3f80', 1.4) + L([[mx + 6, my - 8], [mx + 6, my + 8]], '#1a3f80', 1.4);
    } else if (kind === 'coolant') {
      // two glass coolant tanks with bubbling liquid, a finned radiator, coolant pipes out
      const tw = Math.min(14, cw * 0.36), th = cH * 0.7, ty = cTop + cH * 0.12, liquid = glowCol;
      const pipes = [];
      for (const sd of [-1, 1]) {
        const x = headCx + sd * cw * 0.62;
        pipes.push(pipe(toShoulder(x, ty + 4, sd < 0 ? 0 : 1).map((p, i) => i ? p : [x, ty + 2]), '#2fb7c9', 4));
        if (hipEnds.length) pipes.push(pipe(toHip(x, ty + th - 2, sd < 0 ? 0 : 1), '#2fb7c9', 4));
      }
      w += pipes.join('');
      for (const sd of [-1, 1]) {
        const x = headCx + sd * cw * 0.62;
        w += R(x - tw / 2, ty, tw, th, tw / 2, '#2a3038', 2);
        const lq = ty + th * 0.3, sl = id2(2.6, 3.6);
        w += anim(R(x - tw / 2 + 2, lq, tw - 4, th * 0.7 - 2, (tw - 4) / 2, liquid, 0, ' opacity=".85"'), '<animate attributeName="y" values="' + f1(lq) + ';' + f1(lq - 2.5) + ';' + f1(lq) + '" dur="' + sl + 's" repeatCount="indefinite"/><animate attributeName="height" values="' + f1(th * 0.7 - 2) + ';' + f1(th * 0.7 + 0.5) + ';' + f1(th * 0.7 - 2) + '" dur="' + sl + 's" repeatCount="indefinite"/>');
        // live: bubbles rise from the bottom of the liquid and pop at the top
        for (let k = 0; k < 4; k++) { const by0 = ty + th * (0.45 + k * 0.12), bd = id2(1.8, 3), bb = ip();
          w += anim(C(x + (k % 2 ? 2 : -2), by0, 1.3 + (k % 2) * 0.6, '#ffffff', 0, ' opacity=".7"'), '<animate attributeName="cy" values="' + f1(ty + th - 4) + ';' + f1(lq + 2) + '" dur="' + bd + 's" begin="-' + bb + 's" repeatCount="indefinite"/><animate attributeName="opacity" values="0;.8;.8;0" keyTimes="0;.15;.85;1" dur="' + bd + 's" begin="-' + bb + 's" repeatCount="indefinite"/>'); }
        w += L([[x - tw / 2 + 2.5, ty + 4], [x - tw / 2 + 2.5, ty + th - 4]], '#ffffff', 1.2, ' opacity=".35"');
        w += R(x - tw / 2 - 1.5, ty - 3, tw + 3, 5, 1.5, '#8a929c', 1.3) + R(x - tw / 2 - 1.5, ty + th - 2, tw + 3, 5, 1.5, '#8a929c', 1.3);
      }
      const rw = cw * 0.62, rh = cH * 0.5, rx0 = headCx - rw / 2, ry0 = cMid - rh / 2;
      w += pipe([[headCx, hubY + 4], [headCx, hubY + 12], [headCx, ry0 - 8], [headCx, ry0]], '#2fb7c9', 4);
      w += R(rx0, ry0, rw, rh, 2, '#3a4250', 2);
      for (let x = rx0 + 3; x < rx0 + rw - 2; x += 3.2) w += L([[x, ry0 + 2], [x, ry0 + rh - 2]], '#9aa3ad', 1.1);
      w += C(headCx, ry0 + rh + 7, 4.5, '#1d2026', 1.4) + anim(L([[headCx - 3, ry0 + rh + 7], [headCx + 3, ry0 + rh + 7]], '#7dff3a', 1.4), blink('1;.2;1', id2(1.4, 2.2)));
    }
    body += '<g clip-path="url(#' + cid + ')">' + w + '</g>';
    // junction box the neck conduit feeds into
    body += '<rect x="' + (headCx - 13) + '" y="' + (hubY - 8) + '" width="26" height="14" rx="3" fill="#3a3f46" stroke="' + ink + '" stroke-width="2.4"/>' +
      '<circle cx="' + (headCx - 6) + '" cy="' + (hubY - 1) + '" r="1.8" fill="#7dff3a"/><circle cx="' + (headCx + 1) + '" cy="' + (hubY - 1) + '" r="1.8" fill="#ffb020"/>' +
      '<path d="M ' + (headCx + 6) + ' ' + (hubY - 4) + ' L ' + (headCx + 9) + ' ' + (hubY - 4) + ' M ' + (headCx + 6) + ' ' + (hubY + 1) + ' L ' + (headCx + 9) + ' ' + (hubY + 1) + '" stroke="#c9d0d8" stroke-width="1.4"/>';
    body += '<rect x="' + (headCx - 7) + '" y="' + (bodyTopY - 2) + '" width="14" height="' + (hubY - 8 - bodyTopY + 4) + '" fill="#3a3f46" stroke="' + ink + '" stroke-width="2.4"/>';
    body += collar(bodyTopY + 2);
    for (const [ex, ey, r] of shoulderEnds.concat(hipEnds)) body += socketAt(ex, ey, r, ink);
  }
  bodyRivets = rivets(bodyPts, headCx, chestCy, ink);
  body += renderChest(headCx, chestCy, chestSize, 'blank', rng, ink, bodyKind === 'box' ? null : closeLoop(bodyPts));
  body += bodyRivets;
  if (scary) {
    // three claw scratches across the chest plate
    const sx = headCx + (fear() < 0.5 ? -1 : 1) * (30 + fear() * 14), sy = chestCy - 30;
    for (let k = 0; k < 3; k++) body += '<path d="M ' + (sx - 18 + k * 9) + ' ' + (sy + k * 3) + ' L ' + (sx + 4 + k * 9) + ' ' + (sy + 40 + k * 3) + '" stroke="' + ink + '" stroke-width="2.6" stroke-linecap="round" opacity=".75"/>';
  }
  if (bodyKind === 'barrel' || bodyKind === 'capsule') {
    // riveted belly band
    const by = chestCy + ch * 0.62, bw = halfWidthAt(bodyPts, headCx, by) - 4;
    body += doubleStroke([[headCx - bw, by], [headCx + bw, by]], rng, 0.8, 'strokeMid');
    for (const rx of [-0.6, -0.2, 0.2, 0.6]) body += '<circle cx="' + (headCx + rx * bw).toFixed(1) + '" cy="' + (by + 7) + '" r="2.6" fill="' + ink + '" opacity=".7"/>';
  }

  // ---- feet ----
  if (!peg) {
    body += renderFoot(headCx - legX, groundY - 13, picks.feet.id, rng, true, legShoe);
    body += renderFoot(headCx + legX, groundY - 13, picks.feet.id, rng, false, legShoe);
  } else {
    body += doubleStroke([[headCx - legX - 6, groundY - 15], [headCx - legX + 6, groundY - 15], [headCx - legX, groundY - 3], [headCx - legX - 6, groundY - 15]], rng, 1.3, 'stroke');
    body += doubleStroke([[headCx + legX - 6, groundY - 15], [headCx + legX + 6, groundY - 15], [headCx + legX, groundY - 3], [headCx + legX - 6, groundY - 15]], rng, 1.3, 'stroke');
  }

  if (picks.companion.id !== 'none') {
    const cc = picks.companionColor && picks.companionColor.hex;
    const comp = renderCompanion(headCx + 170, groundY, picks.companion.id, rng, cc, ink, dark);
    // the companion hops every few seconds (a bird flutters)
    body += (opts && opts.animate) ? '<g><animateTransform attributeName="transform" type="translate" values="0 0;0 0;0 -14;0 0;0 -6;0 0" keyTimes="0;0.55;0.65;0.75;0.82;1" calcMode="spline" keySplines="0 0 1 1;0.2 0 0.4 1;0.6 0 0.8 1;0.2 0 0.4 1;0.6 0 0.8 1" dur="' + (2.4 + (((seed ?? 0) * 31 + index * 17) % 11) * 0.18).toFixed(2) + 's" repeatCount="indefinite"/>' + comp + '</g>' : comp;
  }

  // Scoped by #piece{uid} — class styles must not leak between the many inline SVGs on the page.
  const style =
    '<style>' +
    '#piece' + uid + ' .stroke{stroke:' + ink + ';stroke-width:4.2px;fill:none;}' +
    '#piece' + uid + ' .strokeThick{stroke:' + ink + ';stroke-width:6px;fill:none;}' +
    '#piece' + uid + ' .strokeThin{stroke:' + ink + ';stroke-width:2.2px;fill:none;opacity:.85;}' +
    '#piece' + uid + ' .strokeMid{stroke:' + ink + ';stroke-width:3px;fill:none;}' +
    '#piece' + uid + ' .strokeGhost{stroke:' + ink + ';stroke-width:3px;fill:none;opacity:.4;stroke-dasharray:3 3;}' +
    '#piece' + uid + ' .dotFill{fill:' + ink + ';opacity:.5;}' +
    '#piece' + uid + ' .scorchFill{fill:' + ink + ';opacity:.18;}' +
    '</style>';

  // opts.parts (live gallery tiles): split into the still scenery (background, ground, grass, shadows), which the page
  // draws once as an image, and the live layer (sky, robot, companion) with a <!--SCENE--> slot for that image.
  // Redrawing ~350 still shapes on every frame of every tile is what made the gallery stutter.
  if (opts && opts.parts) {
    const open = '<svg id="piece' + uid + '" viewBox="' + -OX + ' 0 ' + SW + ' ' + H + '" width="' + SW + '" height="' + H + '" xmlns="http://www.w3.org/2000/svg"><defs>' + defs + '</defs>';
    return {
      box: { x: -OX, y: 0, w: SW, h: H },
      scene: open + '<rect x="' + -OX + '" y="0" width="' + SW + '" height="' + H + '" fill="' + bg.hex + '"/>' + style + back + '<g>' + body.slice(sceneFrom, sceneTo) + '</g></svg>',
      live: open + '<!--SCENE-->' + style + ((opts && opts.animate) ? ambientBg(-OX, 0, SW, H, uid, seed, index) : '') + '<g>' + body.slice(0, sceneFrom) + body.slice(sceneTo) + '</g></svg>'
    };
  }
  return '<svg id="piece' + uid + '" viewBox="' + -OX + ' 0 ' + SW + ' ' + H + '" width="' + SW + '" height="' + H + '" xmlns="http://www.w3.org/2000/svg">' +
    '<defs>' + defs + '</defs>' +
    '<rect x="' + -OX + '" y="0" width="' + SW + '" height="' + H + '" fill="' + bg.hex + '"/>' + style +
    ((opts && opts.animate) ? liveBg(back, seed, index) + ambientBg(-OX, 0, SW, H, uid, seed, index) : back) + '<g>' + body + '</g></svg>';
}

// ---------- 1/1-exclusive signature combos ----------
const ONE_OF_ONE_SIGNATURE_COMBOS = [
  {
    name: 'condemned',
    background: 'concrete', hair: 'cables', ears: 'jagged_broken', eyes: 'void', eyeColor: 'red', mouth: 'fang_grille',
    internals: 'reactor', hands: 'broken_stub', feet: 'claw_feet', sky: 'comet', ground: 'scorched', grassColor: 'moss', companion: 'cat_ghost', bodyColor: 'obsidian', companionColor: 'ink', headShape: 'octagon', bodyShape: 'box', arms: 'broken', headColor: 'matching', legColor: 'matching', handColor: 'matching'
  }
];
const SIGNATURE_TRAIT_KEYS = ['background', 'hair', 'ears', 'eyes', 'eyeColor', 'mouth', 'internals', 'hands', 'feet', 'sky', 'ground', 'grassColor', 'companion', 'bodyColor', 'companionColor', 'headShape', 'bodyShape', 'arms', 'headColor', 'legColor', 'handColor'];
function resolveSignatureCombo(sig) {
  const out = {};
  SIGNATURE_TRAIT_KEYS.forEach((k) => { out[k] = TRAITS[k].find((t) => t.id === sig[k]); });
  return out;
}
function maybeSignatureCombo(rng, isOneOfOne) {
  if (!isOneOfOne) return null;
  for (const sig of ONE_OF_ONE_SIGNATURE_COMBOS) {
    if (rng() < 0.08) return resolveSignatureCombo(sig); // ~8% chance per signature
  }
  return null;
}
function matchesAnySignature(traitIds) {
  return ONE_OF_ONE_SIGNATURE_COMBOS.some((sig) => SIGNATURE_TRAIT_KEYS.every((k) => traitIds[k] === sig[k]));
}
// Non-1/1 pieces that naturally land on the exact signature mutate `ground`
// (low visual impact) so the exact combo stays 1/1-exclusive.
function breakSignatureMatch(picks, rng, groundLocked) {
  const ids = {}; SIGNATURE_TRAIT_KEYS.forEach((k) => { ids[k] = picks[k].id; });
  if (!matchesAnySignature(ids)) return picks;
  if (groundLocked) return picks;
  const alt = TRAITS.ground.filter((g) => g.id !== picks.ground.id);
  if (alt.length) picks.ground = weightedPick(rng, alt);
  return picks;
}

// ---------- curated 1/1 pickers ----------
// Flattened, hand-weighted spreads per category for 1/1 generation — avoids
// forcing tier:'rare' against pools that only have one rare value (the
// collapse bug hit repeatedly on earlier generators).
const ONE_OF_ONE_WEIGHTS = {
  background: [{ id: 'midnight', weight: 14 }, { id: 'black', weight: 12 }, { id: 'deep_black', weight: 10 }, { id: 'cream', weight: 9 }, { id: 'white', weight: 8 }, { id: 'blood_night', weight: 14 }, { id: 'concrete', weight: 8 }, { id: 'ash', weight: 8 }, { id: 'sand', weight: 8 }, { id: 'smog', weight: 8 }, { id: 'rust_haze', weight: 8 }],
  bodyColor: [{ id: 'bitcoin_orange', weight: 4 }, { id: 'gunmetal', weight: 4 }, { id: 'black', weight: 4 }, { id: 'gold', weight: 7 }, { id: 'purple', weight: 6 }, { id: 'obsidian', weight: 6 }, { id: 'cherry', weight: 4 }, { id: 'cobalt', weight: 4 }, { id: 'teal', weight: 4 }, { id: 'navy', weight: 4 }, { id: 'matte_black', weight: 4 }, { id: 'petrol', weight: 4 }, { id: 'espresso', weight: 4 }, { id: 'plum', weight: 4 }, { id: 'burgundy', weight: 3 }, { id: 'classic', weight: 3 }],
  companionColor: [{ id: 'golden', weight: 30 }, { id: 'ink', weight: 20 }, { id: 'rust', weight: 18 }, { id: 'teal', weight: 18 }, { id: 'crimson', weight: 18 }],
  hair: [{ id: 'cables', weight: 30 }, { id: 'fin', weight: 26 }, { id: 'none', weight: 24 }, { id: 'twin_antenna', weight: 20 }],
  ears: [{ id: 'jagged_broken', weight: 34 }, { id: 'large_round', weight: 30 }, { id: 'antenna_dish', weight: 18 }, { id: 'none', weight: 10 }, { id: 'pointed', weight: 8 }],
  eyes: [{ id: 'void', weight: 32 }, { id: 'asymmetric', weight: 26 }, { id: 'ring_double', weight: 24 }, { id: 'spiral', weight: 18 }, { id: 'glare', weight: 24 }, { id: 'cracked', weight: 18 }],
  eyeColor: [{ id: 'orange', weight: 34 }, { id: 'red', weight: 30 }, { id: 'blue', weight: 26 }, { id: 'default', weight: 10 }, { id: 'toxic', weight: 26 }],
  mouth: [{ id: 'fang_grille', weight: 30 }, { id: 'zipper', weight: 26 }, { id: 'led_bar', weight: 24 }, { id: 'vent', weight: 20 }, { id: 'jaws', weight: 28 }],
  internals: [{ id: 'reactor', weight: 30 }, { id: 'coolant', weight: 24 }, { id: 'gearbox', weight: 22 }, { id: 'hydraulics', weight: 14 }, { id: 'circuit', weight: 10 }],
  hands: [{ id: 'magnet', weight: 16 }, { id: 'hook', weight: 16 }, { id: 'plug', weight: 14 }, { id: 'pincer', weight: 14 }, { id: 'broken_stub', weight: 12 }, { id: 'claw', weight: 12 }, { id: 'three_finger', weight: 8 }],
  headShape: [{ id: 'hex', weight: 20 }, { id: 'octagon', weight: 20 }, { id: 'tv', weight: 18 }, { id: 'dome', weight: 14 }, { id: 'capsule', weight: 12 }, { id: 'round', weight: 10 }, { id: 'box', weight: 6 }],
  bodyShape: [{ id: 'octagon', weight: 20 }, { id: 'capsule', weight: 20 }, { id: 'bell', weight: 16 }, { id: 'trapezoid', weight: 16 }, { id: 'barrel', weight: 12 }, { id: 'round', weight: 10 }, { id: 'box', weight: 6 }],
  headColor: [{ id: 'matching', weight: 26 }, { id: 'bitcoin_orange', weight: 4 }, { id: 'gunmetal', weight: 4 }, { id: 'black', weight: 4 }, { id: 'gold', weight: 7 }, { id: 'obsidian', weight: 5 }, { id: 'purple', weight: 5 }, { id: 'petrol', weight: 4 }, { id: 'espresso', weight: 4 }, { id: 'navy', weight: 4 }],
  legColor: [{ id: 'matching', weight: 34 }, { id: 'bitcoin_orange', weight: 5 }, { id: 'gunmetal', weight: 5 }, { id: 'black', weight: 5 }, { id: 'gold', weight: 8 }, { id: 'espresso', weight: 6 }, { id: 'petrol', weight: 6 }, { id: 'navy', weight: 5 }],
  handColor: [{ id: 'matching', weight: 34 }, { id: 'bitcoin_orange', weight: 5 }, { id: 'gunmetal', weight: 5 }, { id: 'black', weight: 5 }, { id: 'gold', weight: 8 }, { id: 'espresso', weight: 6 }, { id: 'petrol', weight: 6 }, { id: 'cherry', weight: 5 }, { id: 'cobalt', weight: 5 }],
  arms: [{ id: 'broken', weight: 24 }, { id: 'telescopic', weight: 16 }, { id: 'floating', weight: 16 }, { id: 'on_floor', weight: 20 }, { id: 'spring', weight: 16 }, { id: 'jointed', weight: 14 }, { id: 'tube', weight: 4 }],
  feet: [{ id: 'claw_feet', weight: 32 }, { id: 'peg_legs', weight: 26 }, { id: 'robot_blocks', weight: 22 }, { id: 'pointed_shoes', weight: 12 }],
  sky: [{ id: 'comet', weight: 45 }, { id: 'star', weight: 35 }, { id: 'none', weight: 20 }, { id: 'blood_moon', weight: 60 }],
  ground: [{ id: 'scorched', weight: 34 }, { id: 'heavy_scribble', weight: 30 }, { id: 'medium_scribble', weight: 20 }, { id: 'light_scribble', weight: 16 }],
  grassColor: [{ id: 'meadow', weight: 50 }, { id: 'moss', weight: 30 }, { id: 'lush', weight: 20 }],
  companion: [{ id: 'none', weight: 24 }, { id: 'bunny', weight: 16 }, { id: 'dog', weight: 16 }, { id: 'bird', weight: 16 }, { id: 'cat', weight: 16 }, { id: 'cat_ghost', weight: 12 }, { id: 'robo_dog', weight: 14 }]
};
function pickOneOfOne(category, rng, vibe) {
  const ok = new Set(vibePool(TRAITS[category], vibe).map((o) => o.id));
  const weights = ONE_OF_ONE_WEIGHTS[category].filter((w) => ok.has(w.id));
  if (!weights.length) return weightedPick(rng, vibePool(TRAITS[category], vibe));
  const total = weights.reduce((s, w) => s + w.weight, 0);
  let r = rng() * total;
  for (const w of weights) {
    if (r < w.weight) return TRAITS[category].find((o) => o.id === w.id);
    r -= w.weight;
  }
  return TRAITS[category].find((o) => o.id === weights[0].id);
}

// These chest emoji can ONLY appear on 1/1 pieces. They stay in the normal
// TRAITS.chestMark pool (so tier math and trait-lock chips keep working),
// but any non-1/1 draw that lands on one rerolls to a different value from
// the same tier fallback — unless the user explicitly locked it themselves,
// which always wins.
const ONE_OF_ONE_ONLY_CHESTMARK = []; // chest emoji removed
const ONE_OF_ONE_ONLY_GRASSCOLOR = ['lush'];
const ONE_OF_ONE_ONLY_BY_CATEGORY = { grassColor: ONE_OF_ONE_ONLY_GRASSCOLOR };

function hexToLab(h) {
  const c = [1, 3, 5].map((i) => { const v = parseInt(h.substr(i, 2), 16) / 255; return v > 0.04045 ? Math.pow((v + 0.055) / 1.055, 2.4) : v / 12.92; });
  const X = (c[0] * 0.4124 + c[1] * 0.3576 + c[2] * 0.1805) / 0.95047, Y = c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722, Z = (c[0] * 0.0193 + c[1] * 0.1192 + c[2] * 0.9505) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
}
// head colour must read as clearly different from the body colour (classic bodies have no hex: anything goes)
function tooClose(head, body) {
  if (!head || !head.hex) return false;
  if (!body || !body.hex) return false;
  if (head.id === body.id) return true;
  // gold and bitcoin orange are one warm-metal family: never pair them on one robot
  const WARM = ['gold', 'bitcoin_orange'];
  if (WARM.includes(head.id) && WARM.includes(body.id)) return true;
  const a = hexToLab(head.hex), b = hexToLab(body.hex);
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 30;
}

function generatePiece(index, seed, tier, opts) {
  const rng = mulberry32((seed ?? 0) * 100003 + index);
  const t = tier || 'any';
  const isOneOfOne = !!(opts && opts.isOneOfOne);
  const locks = (opts && opts.locks) || {};

  const vsel = locks.vibe && locks.vibe.length ? TRAITS.vibe.filter((v) => locks.vibe.includes(v.id)) : [];
  let vibe = weightedPick(vibeRng(seed, index), vsel.length ? vsel : TRAITS.vibe);
  const V = vibe.id;

  // the 'condemned' signature is a haunted bot: only scary 1/1s keep it (the roll still
  // happens for every 1/1 so friendly 1/1s keep their exact RNG sequence)
  let sigOverride = maybeSignatureCombo(rng, isOneOfOne);
  if (V !== 'scary') sigOverride = null;

  function pick(category) {
    const sel = locks[category];
    const explicitLock = !!(sel && sel.length);
    const vp = vibePool(TRAITS[category], V);
    if (explicitLock) {
      // an explicit lock wins, even on a value from the other vibe
      let sub = vp.filter((p) => sel.includes(p.id));
      if (!sub.length) sub = TRAITS[category].filter((p) => sel.includes(p.id));
      if (sub.length) return weightedPick(rng, sub);
    }
    if (isOneOfOne) return pickOneOfOne(category, rng, V);
    let choice = pickByRarity(rng, vp, t);
    const exclusiveList = ONE_OF_ONE_ONLY_BY_CATEGORY[category];
    if (exclusiveList && !explicitLock && exclusiveList.includes(choice.id)) {
      const pool = vp.filter((p) => !exclusiveList.includes(p.id));
      choice = pickByRarity(rng, pool, t);
    }
    return choice;
  }

  let picks = {
    // retired backgrounds (black, midnight) re-roll; roll slots kept so other pieces stay seed-stable
    background: sigOverride ? sigOverride.background : (function () {
      // a retired roll draws from the live backgrounds; with every dark scene retired, scary bots use the
      // light scenes too (vibe filter dropped here, or the scary pool would be empty)
      const b = pick('background');
      return b.retired ? weightedPick(rng, TRAITS.background.filter((o) => !o.retired)) : b;
    })(),
    hair: sigOverride ? sigOverride.hair : pick('hair'),
    ears: sigOverride ? sigOverride.ears : pick('ears'),
    eyes: sigOverride ? sigOverride.eyes : pick('eyes'),
    eyeColor: sigOverride ? sigOverride.eyeColor : pick('eyeColor'),
    mouth: sigOverride ? sigOverride.mouth : pick('mouth'),
    hands: sigOverride ? sigOverride.hands : pick('hands'),
    feet: sigOverride ? sigOverride.feet : pick('feet'),
    sky: sigOverride ? sigOverride.sky : pick('sky'),
    ground: sigOverride ? sigOverride.ground : pick('ground'),
    grassColor: sigOverride ? sigOverride.grassColor : pick('grassColor'),
    companion: sigOverride ? sigOverride.companion : pick('companion'),
    // picked last so every earlier trait roll stays identical to v1 for the same seed
    bodyColor: sigOverride ? sigOverride.bodyColor : pick('bodyColor')
  };
  // Face and chest marks are drawn in dark ink on light backgrounds, so a black body would hide
  // them: black bodies only on dark backgrounds (unless explicitly locked)
  const lightBg = !isDarkBg(picks.background.id);
  if (lightBg && /black/.test(picks.bodyColor.id) && !(locks.bodyColor && locks.bodyColor.length)) {
    // same pool as before (keeps earlier results seed-stable); a draw that lands on another
    // black or a retired colour simply draws again
    const pool = vibePool(TRAITS.bodyColor, V).filter((c) => c.id !== 'black');
    do { picks.bodyColor = weightedPick(rng, pool); } while (/black/.test(picks.bodyColor.id) || picks.bodyColor.retired);
  }
  picks.companionColor = picks.companion.id === 'none'
    ? TRAITS.companionColor[0]
    : (sigOverride && sigOverride.companionColor) || (function () {
        const c = pick('companionColor');
        return c.id === 'none' ? weightedPick(rng, TRAITS.companionColor.slice(1)) : c;
      })();
  // v4 shape traits, picked last so every earlier roll is unchanged for a given seed
  picks.headShape = sigOverride ? sigOverride.headShape : pick('headShape');
  picks.bodyShape = sigOverride ? sigOverride.bodyShape : pick('bodyShape');
  picks.arms = sigOverride ? sigOverride.arms : pick('arms');
  // hands-on-the-floor arms reach down where the companion stands: no companion (unless explicitly locked)
  picks.vibe = vibe;
  if (picks.arms.id === 'on_floor' && picks.companion.id !== 'none' && !(locks.companion && locks.companion.length)) {
    picks.companion = TRAITS.companion.find((o) => o.id === 'none');
    picks.companionColor = TRAITS.companionColor[0];
  }
  // floating arms are the signature pincer look: pincer hands unless hands were explicitly locked
  if (picks.arms.id === 'floating' && !(locks.hands && locks.hands.length)) picks.hands = TRAITS.hands.find((o) => o.id === 'pincer');
  // two-tone head: rerolled (unless locked) when it is the body colour or too close to it to read as two tones
  picks.headColor = sigOverride && sigOverride.headColor ? sigOverride.headColor : pick('headColor');
  if (!(locks.headColor && locks.headColor.length)) {
    for (let k = 0; k < 8 && picks.headColor.id !== 'matching' && tooClose(picks.headColor, picks.bodyColor); k++) picks.headColor = pick('headColor');
    if (picks.headColor.id !== 'matching' && tooClose(picks.headColor, picks.bodyColor)) picks.headColor = TRAITS.headColor[0];
  }
  // same for a black head on a light background: fall back to the body colour
  if (lightBg && /black/.test(picks.headColor.id) && !(locks.headColor && locks.headColor.length)) picks.headColor = TRAITS.headColor[0];
  // leg and hand colours: same idea, each must read as different from the body it attaches to
  for (const cat of ['legColor', 'handColor']) {
    picks[cat] = sigOverride && sigOverride[cat] ? sigOverride[cat] : pick(cat);
    if (locks[cat] && locks[cat].length) continue;
    for (let k = 0; k < 8 && picks[cat].id !== 'matching' && tooClose(picks[cat], picks.bodyColor); k++) picks[cat] = pick(cat);
    if (picks[cat].id !== 'matching' && tooClose(picks[cat], picks.bodyColor)) picks[cat] = TRAITS[cat][0];
  }
  // gold reads rich on light scenes but turns brassy-orange against dark backgrounds and white
  // ink: gold parts only appear on light backgrounds (unless explicitly locked)
  if (!lightBg) {
    const L = (c) => locks[c] && locks[c].length;
    // bitcoin orange is the same story: rich on light scenes, harsh against dark ones
    const LIGHT_ONLY = ['gold', 'bitcoin_orange'];
    if (LIGHT_ONLY.includes(picks.bodyColor.id) && !L('bodyColor')) { const pool = vibePool(TRAITS.bodyColor, V).filter((c) => c.id !== 'gold'); do { picks.bodyColor = weightedPick(rng, pool); } while (picks.bodyColor.retired || LIGHT_ONLY.includes(picks.bodyColor.id)); }
    for (const cat of ['headColor', 'legColor', 'handColor']) if (LIGHT_ONLY.includes(picks[cat].id) && !L(cat)) picks[cat] = TRAITS[cat][0];
  }
  // retired colours (plum) never appear: re-roll from the live colours
  for (const cat of ['bodyColor', 'headColor', 'legColor', 'handColor']) {
    if (picks[cat] && picks[cat].retired) {
      const live = (cat === 'bodyColor' ? vibePool(TRAITS.bodyColor, V) : TRAITS[cat]).filter((c) => c.id !== 'plum' && (lightBg || c.id !== 'gold'));
      if (cat !== 'bodyColor') { picks[cat] = TRAITS[cat][0]; continue; }
      // dark bodies don't go on light scenes, and later-retired colours are skipped: draw again
      do { picks[cat] = weightedPick(rng, live); } while ((lightBg && /black/.test(picks[cat].id)) || (!lightBg && picks[cat].id === 'bitcoin_orange') || picks[cat].retired);
    }
  }
  // limbs/head are each checked against the body, so make sure gold and bitcoin orange never meet
  // on the same robot via two limb colours either
  { const WARM = ['gold', 'bitcoin_orange'], cats = ['headColor', 'legColor', 'handColor'];
    const eff = (c) => (picks[c].id === 'matching' ? picks.bodyColor.id : picks[c].id);
    const used = new Set([picks.bodyColor.id].concat(cats.map(eff)).filter((id) => WARM.includes(id)));
    if (used.size > 1) for (const c of cats) if (WARM.includes(eff(c)) && eff(c) !== (WARM.includes(picks.bodyColor.id) ? picks.bodyColor.id : eff('headColor')) && !(locks[c] && locks[c].length)) picks[c] = TRAITS[c][0]; }
  // internals picked last so every earlier roll is unchanged for a given seed
  picks.internals = sigOverride && sigOverride.internals ? sigOverride.internals : pick('internals');
  if (!isOneOfOne) picks = breakSignatureMatch(picks, rng, !!(locks.ground && locks.ground.length));

  // opts.render === false: traits only (fast, tiny); draw later with renderPiece()
  const svg = opts && opts.render === false ? null : renderFromTraits(picks, index, seed, { isOneOfOne });
  const traits = {}, rarity = {};
  SIGNATURE_TRAIT_KEYS.forEach((k) => { traits[k] = picks[k].id; rarity[k] = picks[k].rarity; });
  traits.vibe = vibe.id; rarity.vibe = vibe.rarity;

  return { index, svg, tier: t, isOneOfOne, traits, rarity, picks, renderIndex: index, seed };
}

// Draws a piece produced with { render: false } (or re-draws any piece).
function renderPiece(p, o) { return renderFromTraits(p.picks, p.renderIndex, p.seed, { isOneOfOne: p.isOneOfOne, animate: !!(o && o.animate), tile: !!(o && o.tile), parts: !!(o && o.parts) }); }

function generateBatch(count, seed, tier, opts) {
  const out = [];
  for (let i = 1; i <= count; i++) out.push(generatePiece(i, seed, tier, opts));
  return out;
}


// ---------- unique character names ----------
// Every piece in a collection gets its own name. Names are a bijective shuffle of
// FIRST x LAST (an affine permutation mod N, keyed by the seed), so within one
// collection no two pieces can ever share a name. Past N pieces a roman numeral
// is appended (II, III, ...), which keeps them unique at any supply.
const NAME_PARTS = (function () {
  // real-sounding names: everyday first names (or street nicknames / dog names) with real surnames
  const FIRST = ["Gus", "Hank", "Moe", "Sal", "Dot", "Lou", "Mitch", "Rudy", "Vern", "Bud", "Clyde", "Earl", "Floyd", "Fritz", "Gil", "Herb", "Ike", "Jimmy", "Jo", "Kit", "Lenny", "Mack", "Ned", "Ollie", "Pat", "Ray", "Roy", "Stan", "Ted", "Vic", "Wes", "Abe", "Bea", "Cal", "Del", "Eddie", "Frankie", "Hal", "Iggy", "Jack", "Kip", "Lefty", "Max", "Nick", "Ozzie", "Pete", "Rocco", "Sammy", "Tony", "Ziggy", "Buzz", "Chet", "Dewey", "Elmo", "Fred", "Gordo", "Huey", "Irv", "Jojo", "Lloyd", "Marv", "Norm", "Otto", "Percy", "Rusty", "Sparky", "Tex", "Walt"];
  const LAST = ["Abbott", "Archer", "Bailey", "Barnes", "Bennett", "Blake", "Boyd", "Briggs", "Brooks", "Burke", "Carter", "Chandler", "Clarke", "Cole", "Collins", "Conway", "Cooper", "Crane", "Cross", "Daly", "Dawson", "Dixon", "Doyle", "Drake", "Dunn", "Ellis", "Evans", "Fisher", "Fleming", "Flynn", "Ford", "Foster", "Fox", "Garrett", "Gibbs", "Graves", "Gray", "Hale", "Hayes", "Holt", "Hughes", "Hunt", "Keller", "Kemp", "Knox", "Lane", "Logan", "Lowe", "Lynch", "Mack", "Marsh", "Mason", "Mercer", "Miles", "Moss", "Murphy", "Nash", "Novak", "Oakes", "Owens", "Parker", "Pike", "Porter", "Price", "Quinn", "Reed", "Reyes", "Rhodes", "Riley", "Rowe", "Russo", "Ryan", "Sawyer", "Shaw", "Sloan", "Stone", "Sutton", "Tate", "Thorne", "Tucker", "Vance", "Wade", "Walsh", "Ward", "Webb", "Wells", "West", "Wolfe", "Wren", "Young", "Kowalski", "Delgado", "Okafor", "Moreno", "Petrov", "Lindqvist", "Nakamura", "O'Brien", "Castillo", "Fontaine", "Varga", "Hollis"];
  return { first: FIRST, last: LAST };
})();
function characterName(index, seed) {
  const F = NAME_PARTS.first, L = NAME_PARTS.last, N = F.length * L.length;
  let h = ((seed >>> 0) ^ 0x9e3779b9) >>> 0;
  const next = () => { h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0; h = (h ^ (h + Math.imul(h ^ (h >>> 7), 0x297a2d39))) >>> 0; return (h ^ (h >>> 14)) >>> 0; };
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  let a = (next() % (N - 1)) + 1; while (gcd(a, N) !== 1) a = (a % (N - 1)) + 1;
  const b = next() % N;
  const i0 = Math.max(0, (index | 0) - 1), k = i0 % N, cycle = Math.floor(i0 / N);
  const m = (a * k + b) % N;
  // second mixing round (bijective per row/column) so neighbouring pieces don't read alphabetically
  const nF = F.length, nL = L.length;
  let c = (next() % (nF - 1)) + 1; while (gcd(c, nF) !== 1) c = (c % (nF - 1)) + 1;
  let d = (next() % (nL - 1)) + 1; while (gcd(d, nL) !== 1) d = (d % (nL - 1)) + 1;
  // first names cycle through the whole list before any repeats (k mod nF is a bijection), and each
  // block of nF pieces gets a fresh surname shuffle: (k mod nF, k div nF) -> (first, last) stays one-to-one
  void m;
  const fi = (c * (k % nF) + b) % nF;
  let e = (next() % (nL - 1)) + 1; while (gcd(e, nL) !== 1) e = (e % (nL - 1)) + 1; // coprime, so surnames spread evenly
  const li = (d * Math.floor(k / nF) + e * fi + b) % nL;
  const roman = (n) => { let r = '', v = [[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']]; for (const [x, s] of v) while (n >= x) { r += s; n -= x; } return r; };
  return F[fi] + ' ' + L[li] + (cycle ? ' ' + roman(cycle + 1) : '');
}

const api = { characterName,
  TRAITS, TIER_FALLBACK, CHAIN_THEMES,
  mulberry32, weightedPick, pickByRarity, shadeColor, vibePool, vibeRng,
  renderFromTraits, renderPiece, generatePiece, generateBatch,
  ONE_OF_ONE_WEIGHTS, pickOneOfOne, ONE_OF_ONE_ONLY_CHESTMARK, ONE_OF_ONE_ONLY_GRASSCOLOR, ONE_OF_ONE_ONLY_BY_CATEGORY,
  ONE_OF_ONE_SIGNATURE_COMBOS, SIGNATURE_TRAIT_KEYS, resolveSignatureCombo,
  maybeSignatureCombo, matchesAnySignature, breakSignatureMatch
};

// Stop motion, as on Gen 3: every animated piece moves like hand-timed stop motion instead of smooth tweening.
// Each tween becomes held key poses with one breakdown before the snap, all on a shared 12 fps frame grid,
// so heads, eyes, hair and the rest tick in step. Only animated output changes (stills have no <animate>).
// clean loops (as in Gen 3): every repeating timer is snapped to divide a 6 s loop on the 12 fps grid, and positive
// delays become the matching negative phase, so the motion repeats exactly every 6 s and 6 s GIFs join seamlessly
function snapLoops(svg) {
  var L = 6, frames = 72, divs = [];
  for (var n = 1; n <= frames; n++) if (frames % n === 0) divs.push(n);
  return svg.replace(/<(animate|animateTransform|animateMotion)\b([^>]*?)\/>/g, function (whole, tag, at) {
    if (!/repeatCount="indefinite"/.test(at)) return whole;
    var dm = at.match(/\bdur="([\d.]+)s"/); if (!dm) return whole;
    var d = parseFloat(dm[1]); if (!(d > 0)) return whole;
    var want = L / d, best = 1;
    divs.forEach(function (n) { if (Math.abs(Math.log(n / want)) < Math.abs(Math.log(best / want))) best = n; });
    var nd = L / best;
    at = at.replace(/\bdur="[\d.]+s"/, 'dur="' + (+nd.toFixed(4)) + 's"');
    at = at.replace(/\bbegin="(-?)([\d.]+)s"/, function (m, neg, b) { var ph = (parseFloat(b) * nd / d) % nd; if (!neg) ph = (nd - ph) % nd; return 'begin="-' + (+ph.toFixed(4)) + 's"'; });
    return '<' + tag + at + '/>';
  });
}
function stopMotionAnims(svg) { // copied from Gen 3
  svg = snapLoops(svg);
  var F = 1 / 12, NUM = /-?\d*\.?\d+(?:e[-+]?\d+)?/gi;
  var mid = function (a, b) {
    var na = a.match(NUM) || [], nb = b.match(NUM) || [];
    if (na.length !== nb.length || a.replace(NUM, '#') !== b.replace(NUM, '#')) return null;
    var i = 0; return a.replace(NUM, function () { var v = (parseFloat(na[i]) + parseFloat(nb[i])) / 2; i++; return +v.toFixed(2) + ''; });
  };
  var lerp = function (a, b, t) {
    var na = a.match(NUM) || [], nb = b.match(NUM) || [];
    if (na.length !== nb.length || a.replace(NUM, '#') !== b.replace(NUM, '#')) return null;
    var i = 0; return a.replace(NUM, function () { var v = parseFloat(na[i]) + (parseFloat(nb[i]) - parseFloat(na[i])) * t; i++; return +v.toFixed(2) + ''; });
  };
  return svg.replace(/<(animate|animateTransform)\b([^>]*?)\/>/g, function (whole, tag, at) {
    if (/calcMode="discrete"/.test(at)) return whole;
    var get = function (n) { var mm = at.match(new RegExp('\\b' + n + '="([^"]*)"')); return mm ? mm[1] : null; };
    var values = get('values'), from = get('from'), to = get('to'), dur = parseFloat(get('dur'));
    if (!(dur > 0)) return whole;
    var V;
    if (values) V = values.split(';').map(function (v) { return v.trim(); }).filter(function (v) { return v.length; });
    else if (from != null && to != null) { V = []; for (var k = 0; k <= 8; k++) { var vv = from, w = k / 8; var fa = from.match(NUM) || [], ta = to.match(NUM) || [], j = 0;
      vv = from.replace(NUM, function () { var x = parseFloat(fa[j]) + (parseFloat(ta[j]) - parseFloat(fa[j])) * w; j++; return +x.toFixed(2) + ''; }); V.push(vv); } }
    else return whole;
    if (V.length < 2) return whole;
    var kt = get('keyTimes'), T = kt ? kt.split(';').map(parseFloat) : V.map(function (_, i) { return i / (V.length - 1); });
    if (T.length !== V.length) T = V.map(function (_, i) { return i / (V.length - 1); });
    var frames = Math.max(2, Math.round(dur / F)), outT = [], outV = [];
    var push = function (tt, v) { var f = Math.round(tt * frames) / frames; if (outT.length && f <= outT[outT.length - 1]) { outV[outV.length - 1] = v; return; } outT.push(f); outV.push(v); };
    for (var i = 0; i < V.length - 1; i++) {
      push(T[i], V[i]);
      // on twos: long eased moves step along their curve every 2 frames (a single hold-then-snap read as lag)
      var segF = (T[i + 1] - T[i]) * frames, steps = Math.floor(segF / 2);
      for (var st = 1; st < steps; st++) { var w = st / steps, e = w < 0.5 ? 2 * w * w : 1 - 2 * (1 - w) * (1 - w), b = lerp(V[i], V[i + 1], e); if (b != null) push(T[i] + (T[i + 1] - T[i]) * w, b); }
    }
    push(T[V.length - 1], V[V.length - 1]);
    if (outT[0] !== 0) { outT[0] = 0; }
    var rest = at.replace(/\s(values|from|to|by|keyTimes|keySplines|calcMode|dur)="[^"]*"/g, '');
    return '<' + tag + rest + ' values="' + outV.join(';') + '" keyTimes="' + outT.map(function (x) { return +x.toFixed(4); }).join(';') + '" calcMode="discrete" dur="' + (frames * F).toFixed(3) + 's"/>';
  });
}
(function () {
  var fix = function (svg) { return typeof svg === 'string' && svg.indexOf('<animate') >= 0 ? stopMotionAnims(svg) : svg; };
  Object.keys(api).forEach(function (k) {
    var fn = api[k];
    if (typeof fn !== 'function' || k === 'stopMotionAnims' || /^[A-Z]/.test(k)) return;
    api[k] = function () {
      var out = fn.apply(this, arguments);
      if (typeof out === 'string') return fix(out);
      if (out && typeof out === 'object' && !Array.isArray(out)) for (var key in out) if (typeof out[key] === 'string' && out[key].indexOf('<animate') >= 0) out[key] = stopMotionAnims(out[key]);
      return out;
    };
  });
  api.stopMotionAnims = stopMotionAnims;
})();


// animate only: brows come alive - they lift, hold, settle, and give a small twitch later in the cycle.
// Timing comes from its own seeded stream, so stills and every other animation stay exactly the same.
function liveBrows(markup, r, amp) {
  const dur = (5 + r() * 3).toFixed(2), at = (r() * 5).toFixed(2), a = amp.toFixed(1), t = (amp * 0.4).toFixed(1);
  return '<g><animateTransform attributeName="transform" type="translate" values="0 0;0 0;0 -' + a + ';0 -' + a + ';0 0;0 0;0 -' + t + ';0 0;0 0" keyTimes="0;0.3;0.36;0.5;0.56;0.72;0.75;0.78;1" dur="' + dur + 's" begin="-' + at + 's" repeatCount="indefinite"/>' + markup + '</g>';
}
// Browser detection: check for a real DOM rather than inferring Node from
// "no module var" — some sandboxed preview environments define a stray
// `module` object for their own bundling, which would otherwise misdirect
// this export to module.exports and silently skip window.AfterBotsGen.
const hasRealDOM = typeof document !== 'undefined' && typeof document.createElement === 'function';
if (hasRealDOM && typeof window !== 'undefined') {
  window.AfterBotsGen = api;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = api;
}
