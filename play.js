/* AfterBots: runaway rescue. Bots keep breaking out of the factory.
   1. CHASE: run after the runaway through the scrapyard. Jump the scrap piles, duck under the live cables.
      Every clean dodge closes the gap; a hit lets it pull away. Close the gap to grab it, or it gets away.
   2. REWIRE: the bot you caught is fried. Rotate wire tiles to route power from the battery to its core
      before the charge runs out.
   Two runaways, and the second is faster with a bigger board. 3 sparks for the whole shift: a getaway or a
   dead battery costs one. Lose all 3 and you start over. Keep one of the two bots you rescued. */
(function () {
  const G = window.AfterBotsGen, { stage, el, svgUrl, done, rnd, toast } = WL;
  const seed = rnd() % 1000000;
  const ROUNDS = [
    // chase: run speed, gap closed per dodge, gap added per hit, seconds between obstacles, share of cables, chance of a back-to-back pair
    { speed: 350, gain: 12, hit: 24, every: [1.05, 1.6], cable: 0.35, pair: 0, limit: 40, n: 5, charge: 45 },
    { speed: 440, gain: 10, hit: 28, every: [0.75, 1.2], cable: 0.5, pair: 0.3, limit: 40, n: 6, charge: 50 }
  ];
  const SPARKS = 3, GAP0 = 100, AWAY = 170; // the runaway escapes if the gap grows to AWAY
  let round = 0, sparks = SPARKS, rescued = [], raf = 0, timer = 0, bot = null;

  document.head.appendChild(el('style', null, `
    .rb{padding:clamp(12px,2.5vw,22px);display:grid;gap:12px}
    .rb-hud{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;font:700 16px/1 'Barlow Condensed',system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase}
    .rb-sparks{color:#ff9a1f;letter-spacing:.2em;font-size:20px}.rb-sparks s{opacity:.25;text-decoration:none}
    .rb-run{position:relative;border:6px solid #1b1b1b;background:#1b1b1b;touch-action:none;user-select:none;-webkit-user-select:none}
    .rb-run canvas{display:block;width:100%;height:auto}
    .rb-face{position:absolute;right:8px;top:8px;width:74px;height:74px;border:3px solid #ffc21a;background:#000;box-shadow:0 4px 12px #0009}
    .rb-face img{width:100%;height:100%;display:block}
    .rb-face b{position:absolute;left:-3px;right:-3px;bottom:-22px;background:#ffc21a;color:#1b1b1b;font:700 11px/1 'Barlow Condensed',sans-serif;letter-spacing:.14em;text-align:center;padding:4px 0}
    .rb-pads{display:grid;grid-template-columns:1fr 1fr;gap:10px}
    .rb-pads button{padding:16px;font-size:20px;touch-action:none}
    .rb-pads button.on{background:#ffc21a;color:#1b1b1b}
    .rb-bench{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,.75fr);gap:16px;align-items:start}
    .rb-board{display:grid;gap:3px;padding:10px 26px;background:#1b1b1b;position:relative}
    .rb-t{aspect-ratio:1;border:0;padding:0;background:#2b2722;cursor:pointer;touch-action:manipulation}
    .rb-t:hover{background:#3a332b}
    .rb-t svg{width:100%;height:100%;display:block}
    .rb-t path{stroke:#6e6253;stroke-width:15;stroke-linecap:round;fill:none}
    .rb-t circle{fill:#6e6253}
    .rb-t.live path{stroke:#ffc21a;filter:drop-shadow(0 0 4px #ff9a1f)}.rb-t.live circle{fill:#ffc21a}
    .rb-end{position:absolute;width:22px;height:22px;margin-top:-11px;display:grid;place-items:center;font-size:15px;line-height:1}
    .rb-end.src{left:3px;color:#ffc21a}.rb-end.dst{right:3px;color:#6e6253}.rb-end.dst.live{color:#3ddc84;text-shadow:0 0 8px #3ddc84}
    .rb-side{display:grid;gap:10px}
    .rb-bot{aspect-ratio:1;border:6px solid #1b1b1b;background:#000;overflow:hidden}
    .rb-bot img{width:100%;height:100%;display:block;transition:filter .3s}
    .rb-bot.boot img{animation:boot 1.4s steps(6) both}
    @keyframes boot{0%{filter:brightness(0)}30%{filter:brightness(2) saturate(0)}45%{filter:brightness(.3)}60%{filter:brightness(1.8) hue-rotate(40deg)}100%{filter:none}}
    .rb-charge{height:16px;background:#1b1b1b;padding:3px}.rb-charge i{display:block;height:100%;background:linear-gradient(90deg,#ff3b1f,#ffc21a 35%,#3ddc84);transform-origin:left}
    .rb-charge.low i{animation:rbl .4s steps(2) infinite}@keyframes rbl{50%{opacity:.4}}
    .rb-cover{display:grid;justify-items:center;gap:12px;text-align:center;padding:24px 12px}
    .rb-pick{display:grid;grid-template-columns:repeat(2,minmax(0,200px));gap:14px;justify-content:center}
    .rb-pick button{padding:0;border:6px solid #1b1b1b;background:#000;cursor:pointer;position:relative}
    .rb-pick button:hover{border-color:var(--accent)}
    .rb-pick img{width:100%;display:block}
    .rb-pick span{position:absolute;left:0;right:0;bottom:0;background:#1b1b1bdd;color:#ffc21a;font:700 15px/1 'Barlow Condensed',sans-serif;letter-spacing:.08em;padding:7px}
    @media(max-width:720px){.rb-bench{grid-template-columns:1fr}.rb-side{grid-template-columns:110px 1fr;align-items:center}.rb-face{width:56px;height:56px}.rb-board{padding:8px 22px}}
  `));

  const box = el('div', 'rb'); stage.appendChild(box);
  const stop = () => { cancelAnimationFrame(raf); clearInterval(timer); removeEventListener('keydown', key); removeEventListener('keyup', key); };

  function hud(label) {
    return `<div class="rb-hud"><span>Runaway ${round + 1}/${ROUNDS.length} · ${label}</span>
      <span class="rb-sparks" title="Sparks">${'⚡'.repeat(sparks)}<s>${'⚡'.repeat(SPARKS - sparks)}</s></span></div>`;
  }
  function cover(html, btn, fn) {
    stop();
    box.innerHTML = `<div class="rb-cover">${html}<button class="btn primary" type="button">${btn}</button></div>`;
    box.querySelector('button').onclick = fn;
  }
  function newBot() {
    const index = 1 + (rnd() % 9000), p = G.generatePiece(index, seed, 'any', {});
    return { index, p, name: G.characterName(index, seed), url: svgUrl(p.svg) };
  }

  // ---------------- 1. the chase ----------------
  const W = 800, H = 300, GROUND = 248, PX = 150; // logical canvas size; the player runs at x = PX
  let keys = {};
  function key(e) {
    const down = e.type === 'keydown';
    if ([' ', 'ArrowUp', 'w', 'W'].includes(e.key)) { if (down) keys.jump = true; e.preventDefault(); }
    if (['ArrowDown', 's', 'S'].includes(e.key)) { keys.duck = down; e.preventDefault(); }
  }

  function chase() {
    stop();
    const R = ROUNDS[round];
    bot = newBot();
    box.innerHTML = hud('Chase') + `<div class="rb-run"><canvas width="${W}" height="${H}"></canvas>
      <div class="rb-face"><img alt=""><b>RUNAWAY</b></div></div>
      <div class="rb-pads"><button class="btn primary" type="button" data-k="jump">▲ Jump</button><button class="btn" type="button" data-k="duck">▼ Duck</button></div>`;
    box.querySelector('.rb-face img').src = bot.url;
    const cv = box.querySelector('canvas'), x = cv.getContext('2d');
    const dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr; x.scale(dpr, dpr);
    keys = {};
    addEventListener('keydown', key); addEventListener('keyup', key);
    // touch / mouse: the buttons, or the top half of the picture to jump and the bottom half to duck
    box.querySelectorAll('.rb-pads button').forEach((b) => {
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (b.dataset.k === 'jump') keys.jump = true; else keys.duck = true; b.classList.add('on'); });
      const up = () => { if (b.dataset.k === 'duck') keys.duck = false; b.classList.remove('on'); };
      b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up); b.addEventListener('pointercancel', up);
    });
    cv.addEventListener('pointerdown', (e) => { e.preventDefault(); const r = cv.getBoundingClientRect(); if (e.clientY - r.top < r.height / 2) keys.jump = true; else keys.duck = true; });
    cv.addEventListener('pointerup', () => { keys.duck = false; });

    const me = { y: 0, vy: 0, duck: false, hurt: 0 };
    let obs = [], fx = [], gap = GAP0, t0 = performance.now(), last = t0, next = 1.2, scroll = 0, over = false, msg = '';
    const rand = (a, b) => a + Math.random() * (b - a);
    WL._abRun = { me, get obs() { return obs; }, get gap() { return gap; }, keys: () => keys, PX, GROUND }; // for tests

    function spawn() {
      const cable = Math.random() < R.cable;
      obs.push(cable ? { kind: 'cable', x: W + 20, w: 34, top: 0, bot: GROUND - 54 } : { kind: 'pile', x: W + 20, w: rand(34, 52), h: rand(34, 50) });
      if (Math.random() < R.pair) { // a second one right behind: the other move
        const o = obs[obs.length - 1];
        obs.push(o.kind === 'pile' ? { kind: 'cable', x: o.x + 230, w: 34, top: 0, bot: GROUND - 54 } : { kind: 'pile', x: o.x + 230, w: 40, h: 40 });
      }
    }

    function step(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const secs = (now - t0) / 1000;
      if (!over) {
        // you
        if (keys.jump && me.y === 0 && !me.duck) me.vy = -760;
        keys.jump = false;
        me.duck = keys.duck && me.y === 0;
        me.vy += 2300 * dt; me.y = Math.min(0, me.y + me.vy * dt); if (me.y === 0) me.vy = 0;
        me.hurt = Math.max(0, me.hurt - dt);
        // the yard scrolls past, a little faster the longer the chase goes
        const sp = R.speed * (me.hurt > 0.5 ? 0.55 : 1) * (1 + secs / 120);
        scroll += sp * dt;
        next -= dt; if (next <= 0) { spawn(); next = rand(R.every[0], R.every[1]) * (1 - Math.min(0.25, secs / 160)); }
        gap += 1.4 * dt; // it keeps edging away; you only gain by dodging cleanly
        const ph = me.duck ? 32 : 64, pTop = GROUND + me.y - ph, pBot = GROUND + me.y, pL = PX - 16, pR = PX + 16;
        for (const o of obs) {
          o.x -= sp * dt;
          const oL = o.x, oR = o.x + o.w, oTop = o.kind === 'pile' ? GROUND - o.h : o.top, oBot = o.kind === 'pile' ? GROUND : o.bot;
          if (!o.done && !o.hitMe && pR > oL + 4 && pL < oR - 4 && pBot > oTop + 3 && pTop < oBot - 3 && me.hurt <= 0) {
            o.hitMe = true; me.hurt = 0.9; gap += R.hit;
            for (let i = 0; i < 14; i++) fx.push({ x: PX, y: pTop + ph / 2, vx: rand(-200, 200), vy: rand(-260, 40), life: 0.5, c: '#ff3b1f' });
          }
          if (!o.done && oR < pL) {
            o.done = true;
            if (!o.hitMe) { gap -= R.gain; for (let i = 0; i < 8; i++) fx.push({ x: PX + 10, y: GROUND - 40, vx: rand(40, 220), vy: rand(-220, -40), life: 0.4, c: '#ffc21a' }); }
          }
        }
        obs = obs.filter((o) => o.x > -80);
        if (gap <= 0) { over = true; msg = 'caught'; setTimeout(caught, 900); }
        else if (gap >= AWAY || secs > R.limit) { over = true; msg = 'away'; setTimeout(getaway, 1100); }
      }
      fx.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 900 * dt; p.life -= dt; });
      fx = fx.filter((p) => p.life > 0);
      draw(now, secs);
      raf = requestAnimationFrame(step);
    }

    function draw(now, secs) {
      // dusk sky and two layers of scrap heaps
      const sky = x.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#3b2a22'); sky.addColorStop(1, '#8a4a2a');
      x.fillStyle = sky; x.fillRect(0, 0, W, H);
      x.fillStyle = '#ffb35a33'; x.beginPath(); x.arc(620, 70, 40, 0, 7); x.fill();
      for (const [k, col, base, hh] of [[0.2, '#2a1d18', 200, 70], [0.5, '#1f1612', 230, 46]]) {
        x.fillStyle = col; x.beginPath(); x.moveTo(0, H);
        for (let i = -1; i <= 9; i++) {
          const sx = i * 110 - ((scroll * k) % 110), r = Math.sin((i + Math.floor(scroll * k / 110)) * 12.9898) * 43758.5453;
          const hgt = hh * (0.5 + (r - Math.floor(r)) * 0.6);
          x.lineTo(sx, base - hgt); x.lineTo(sx + 50, base - hgt * 0.6); x.lineTo(sx + 80, base - hgt * 0.9);
        }
        x.lineTo(W, H); x.fill();
      }
      // ground with hazard dashes
      x.fillStyle = '#1b1b1b'; x.fillRect(0, GROUND, W, H - GROUND);
      x.fillStyle = '#ffc21a'; for (let i = -1; i < 18; i++) x.fillRect(i * 50 - (scroll % 50), GROUND + 3, 26, 4);
      for (const o of obs) {
        if (o.kind === 'pile') {
          x.fillStyle = '#6e5a46'; x.beginPath(); x.moveTo(o.x, GROUND); x.lineTo(o.x + o.w * 0.2, GROUND - o.h * 0.8); x.lineTo(o.x + o.w * 0.5, GROUND - o.h);
          x.lineTo(o.x + o.w * 0.85, GROUND - o.h * 0.6); x.lineTo(o.x + o.w, GROUND); x.fill();
          x.strokeStyle = '#a58a6a'; x.lineWidth = 3; x.beginPath(); x.moveTo(o.x + 6, GROUND - 8); x.lineTo(o.x + o.w * 0.6, GROUND - o.h * 0.7); x.stroke();
        } else {
          x.strokeStyle = '#111'; x.lineWidth = 7; x.beginPath(); x.moveTo(o.x + o.w / 2, 0); x.lineTo(o.x + o.w / 2, o.bot - 10); x.stroke();
          x.fillStyle = '#ffc21a'; x.fillRect(o.x + 4, o.bot - 14, o.w - 8, 14);
          if (Math.floor(now / 70) % 2) { x.strokeStyle = '#9ff'; x.lineWidth = 2; x.beginPath(); x.moveTo(o.x + o.w / 2, o.bot); for (let i = 1; i < 5; i++) x.lineTo(o.x + o.w / 2 + (Math.random() - 0.5) * 26, o.bot + i * 7); x.stroke(); }
        }
      }
      // the runaway, ahead by the gap
      const bx = PX + 90 + Math.max(0, gap) * 3.2, bob = Math.abs(Math.sin(now / 90)) * -6;
      if (bx < W + 40) botSprite(bx, GROUND + bob);
      if (!(me.hurt > 0 && Math.floor(now / 80) % 2)) catcher(PX, GROUND + me.y, me.duck, now);
      fx.forEach((p) => { x.fillStyle = p.c; x.fillRect(p.x, p.y, 4, 4); });
      // gap meter
      const f = Math.max(0, Math.min(1, gap / AWAY));
      x.fillStyle = '#000a'; x.fillRect(16, 16, 260, 30);
      x.fillStyle = f > 0.75 ? '#ff3b1f' : '#ffc21a'; x.fillRect(20, 20, 252 * (1 - f), 22);
      x.fillStyle = '#fff'; x.font = '700 15px "Barlow Condensed",sans-serif'; x.fillText(gap <= 0 ? 'GOT IT!' : f > 0.75 ? 'IT\'S GETTING AWAY' : 'CLOSE THE GAP', 26, 37);
      x.fillStyle = '#fff9'; x.fillText(Math.max(0, Math.ceil(R.limit - secs)) + 's', 286, 37);
      if (over) { x.fillStyle = '#000a'; x.fillRect(0, 110, W, 60); x.fillStyle = msg === 'caught' ? '#3ddc84' : '#ff3b1f'; x.font = '400 40px "Saira Stencil One",sans-serif'; x.textAlign = 'center'; x.fillText(msg === 'caught' ? 'GRABBED IT' : 'IT GOT AWAY', W / 2, 155); x.textAlign = 'left'; }
    }
    function catcher(cx, gy, duck, now) { // you: a stubby yellow catcher bot with a grab claw
      const h = duck ? 32 : 64, legs = duck ? 0 : Math.sin(now / 60) * 7;
      x.fillStyle = '#1b1b1b'; x.fillRect(cx - 12 + legs, gy - 12, 8, 12); x.fillRect(cx + 4 - legs, gy - 12, 8, 12);
      x.fillStyle = '#ffc21a'; x.fillRect(cx - 17, gy - h, 34, h - 10);
      x.fillStyle = '#1b1b1b'; for (let i = 0; i < 3; i++) x.fillRect(cx - 17 + i * 12, gy - h + 4, 6, 6);
      x.fillStyle = '#9ff'; x.fillRect(cx + 4, gy - h + 14, 10, 6);
      x.strokeStyle = '#1b1b1b'; x.lineWidth = 5; x.beginPath(); x.moveTo(cx + 17, gy - h + 26); x.lineTo(cx + 34, gy - h + 20); x.lineTo(cx + 42, gy - h + 28); x.stroke();
    }
    function botSprite(cx, gy) { // the runaway: rusty, with a glowing core
      x.fillStyle = '#1b1b1b'; x.fillRect(cx - 12, gy - 14, 7, 14); x.fillRect(cx + 5, gy - 14, 7, 14);
      x.fillStyle = '#9a4b2a'; x.fillRect(cx - 18, gy - 56, 36, 42); x.fillRect(cx - 13, gy - 80, 26, 22);
      x.fillStyle = '#9ff'; x.fillRect(cx - 8, gy - 74, 6, 6); x.fillRect(cx + 2, gy - 74, 6, 6);
      x.fillStyle = '#ffc21a'; x.beginPath(); x.arc(cx, gy - 36, 7, 0, 7); x.fill();
      x.strokeStyle = '#1b1b1b'; x.lineWidth = 2; x.beginPath(); x.moveTo(cx, gy - 80); x.lineTo(cx, gy - 92); x.stroke();
      x.fillStyle = '#ff3b1f'; x.beginPath(); x.arc(cx, gy - 93, 3, 0, 7); x.fill();
    }
    raf = requestAnimationFrame(step);
  }

  function caught() { stop(); toast('Grabbed it. Now get it running.'); rewire(); }
  function getaway() {
    stop(); sparks--;
    if (sparks <= 0) return fired('It got away, and you\'re out of sparks.');
    cover(`<p class="big">It got away</p><p class="muted">Another one just broke out. You have ${sparks} spark${sparks > 1 ? 's' : ''} left.</p>`, 'Chase it', chase);
  }
  function fired(why) {
    cover(`<p class="big">Shift over</p><p class="muted">${why} Back to the factory gate.</p>`, 'Start again', start);
  }

  // ---------------- 2. rewire the bot ----------------
  // tiles are bitmasks of open sides: N=1, E=2, S=4, W=8. Turning a tile clockwise moves each bit one place round.
  const N_ = 1, E_ = 2, S_ = 4, W_ = 8, DIRS = [[N_, -1, 0, S_], [E_, 0, 1, W_], [S_, 1, 0, N_], [W_, 0, -1, E_]];
  const rot = (m) => ((m << 1) | (m >> 3)) & 15;
  const SHAPES = [N_ | S_, N_ | E_, N_ | E_ | S_, N_]; // straight, corner, tee, dead end (decoys only)

  function makeBoard(n) {
    // a long winding path from the battery (left edge) to the core (right edge); everything else is decoy wiring
    const sr = Math.floor(Math.random() * n), tr = Math.floor(Math.random() * n), minLen = Math.round(n * 2.2), maxLen = Math.round(n * 2.9);
    let path = null;
    for (let tries = 0; !path && tries < 400; tries++) {
      const seen = new Set([sr + ',0']), p = [[sr, 0]];
      let ok = false, steps = 0;
      (function walk() {
        if (ok || steps++ > 4000) return;
        const [r, c] = p[p.length - 1];
        if (r === tr && c === n - 1) { if (p.length >= minLen && p.length <= maxLen) ok = true; return; }
        if (p.length >= maxLen) return;
        const opts = DIRS.slice().sort(() => Math.random() - 0.5);
        for (const [, dr, dc] of opts) {
          const nr = r + dr, nc = c + dc;
          if (nr < 0 || nc < 0 || nr >= n || nc >= n || seen.has(nr + ',' + nc)) continue;
          seen.add(nr + ',' + nc); p.push([nr, nc]); walk(); if (ok) return; p.pop(); seen.delete(nr + ',' + nc);
        }
      })();
      if (ok) path = p;
    }
    const grid = Array.from({ length: n }, () => Array(n).fill(0));
    const dirTo = (a, b) => DIRS.find(([, dr, dc]) => a[0] + dr === b[0] && a[1] + dc === b[1])[0];
    path.forEach((cell, i) => {
      let m = i === 0 ? W_ : dirTo(cell, path[i - 1]);
      m |= i === path.length - 1 ? E_ : dirTo(cell, path[i + 1]);
      if (Math.random() < 0.18) m |= DIRS[Math.floor(Math.random() * 4)][0]; // some path tiles are tees: a stray end doesn't matter
      grid[cell[0]][cell[1]] = m;
    });
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (!grid[r][c]) {
      let m = SHAPES[Math.random() < 0.15 ? 3 : Math.floor(Math.random() * 3)];
      for (let k = Math.floor(Math.random() * 4); k > 0; k--) m = rot(m);
      grid[r][c] = m;
    }
    const sol = grid.map((row) => row.slice()); // one known answer (tests use it)
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) for (let k = 1 + Math.floor(Math.random() * 3); k > 0; k--) grid[r][c] = rot(grid[r][c]);
    return { n, grid, sr, tr, len: path.length, sol };
  }

  function powered(B) {
    const live = new Set(), q = [];
    if (B.grid[B.sr][0] & W_) { live.add(B.sr + ',0'); q.push([B.sr, 0]); }
    while (q.length) {
      const [r, c] = q.shift(), m = B.grid[r][c];
      for (const [bit, dr, dc, back] of DIRS) {
        const nr = r + dr, nc = c + dc;
        if (!(m & bit) || nr < 0 || nc < 0 || nr >= B.n || nc >= B.n || live.has(nr + ',' + nc) || !(B.grid[nr][nc] & back)) continue;
        live.add(nr + ',' + nc); q.push([nr, nc]);
      }
    }
    return { live, win: live.has(B.tr + ',' + (B.n - 1)) && !!(B.grid[B.tr][B.n - 1] & E_) };
  }

  function tileSVG(m) {
    const ends = { [N_]: '50,0', [E_]: '100,50', [S_]: '50,100', [W_]: '0,50' };
    let d = ''; for (const b of [N_, E_, S_, W_]) if (m & b) d += `M50,50L${ends[b]}`;
    const dead = [N_, E_, S_, W_].filter((b) => m & b).length === 1;
    return `<svg viewBox="0 0 100 100"><path d="${d}"/><circle cx="50" cy="50" r="${dead ? 13 : 8}"/></svg>`;
  }

  function rewire() {
    stop();
    const R = ROUNDS[round], B = makeBoard(R.n);
    box.innerHTML = hud('Rewire') + `<div class="rb-bench"><div class="rb-board" style="grid-template-columns:repeat(${B.n},1fr)"></div>
      <div class="rb-side"><div class="rb-bot"><img alt=""></div><div><p class="big" style="margin:0 0 6px">Battery</p><div class="rb-charge"><i></i></div>
      <p class="muted" style="margin:8px 0 0">Tap tiles to turn them. Route power from ⚡ to the core ◉.</p></div></div></div>`;
    const board = box.querySelector('.rb-board'), img = box.querySelector('.rb-bot img');
    img.src = bot.url;
    const tiles = [];
    let busy = false;
    for (let r = 0; r < B.n; r++) for (let c = 0; c < B.n; c++) {
      const b = el('button', 'rb-t'); b.type = 'button'; b.setAttribute('aria-label', 'Wire tile');
      b.onclick = () => { if (busy) return; B.grid[r][c] = rot(B.grid[r][c]); paint(); };
      board.appendChild(b); tiles.push(b);
    }
    const src = el('span', 'rb-end src', '⚡'), dst = el('span', 'rb-end dst', '◉');
    board.append(src, dst);
    const place = () => { const t = tiles[B.sr * B.n], u = tiles[B.tr * B.n + B.n - 1]; src.style.top = t.offsetTop + t.offsetHeight / 2 + 'px'; dst.style.top = u.offsetTop + u.offsetHeight / 2 + 'px'; };
    function paint() {
      const { live, win } = powered(B);
      tiles.forEach((t, i) => { const r = Math.floor(i / B.n), c = i % B.n; t.innerHTML = tileSVG(B.grid[r][c]); t.classList.toggle('live', live.has(r + ',' + c)); });
      dst.classList.toggle('live', win);
      img.style.filter = win ? 'none' : `grayscale(1) brightness(${0.35 + 0.5 * Math.min(1, live.size / B.len)})`;
      if (win) booted();
    }
    paint(); requestAnimationFrame(place); addEventListener('resize', place);
    const ends = performance.now() + R.charge * 1000, bar = box.querySelector('.rb-charge');
    timer = setInterval(() => {
      const f = Math.max(0, (ends - performance.now()) / (R.charge * 1000));
      bar.firstChild.style.transform = `scaleX(${f})`; bar.classList.toggle('low', f < 0.25);
      if (f <= 0 && !busy) { busy = true; clearInterval(timer); deadBattery(); }
    }, 100);
    function booted() {
      busy = true; clearInterval(timer);
      box.querySelector('.rb-bot').classList.add('boot');
      rescued.push(bot); round++;
      setTimeout(() => {
        if (round < ROUNDS.length) cover(`<p class="big">${bot.name} is back online</p><p class="muted">Alarm! A faster one just broke out. Bigger board this time.</p>`, 'Chase it', chase);
        else pick();
      }, 1500);
    }
    WL._abBoard = B; // for tests
  }

  function deadBattery() {
    sparks--;
    if (sparks <= 0) return fired('The battery died, and you\'re out of sparks.');
    cover(`<p class="big">Battery's dead</p><p class="muted">Swap in a fresh one and try a new wiring job. You have ${sparks} spark${sparks > 1 ? 's' : ''} left.</p>`, 'Fresh battery', rewire);
  }

  // ---------------- keep one ----------------
  function pick() {
    stop();
    box.innerHTML = `<div class="rb-cover"><p class="big">Both runaways rescued</p><p class="muted">Keep one. It opens your whitelist application.</p><div class="rb-pick"></div></div>`;
    const wrap = box.querySelector('.rb-pick');
    rescued.forEach((b) => {
      const btn = el('button'); btn.type = 'button'; btn.innerHTML = '<img alt=""><span></span>';
      btn.firstChild.src = b.url; btn.lastChild.textContent = b.name;
      btn.onclick = () => done({ name: b.name, id: seed + ':' + b.index, svg: b.p.svg, svgStatic: b.p.svg, traits: b.p.traits });
      wrap.appendChild(btn);
    });
  }

  function start() {
    stop(); round = 0; sparks = SPARKS; rescued = [];
    cover(`<p class="big">Runaway on the loose</p><p class="muted">Chase it through the scrapyard: jump the scrap (Space, ▲ or tap high) and duck the live cables (↓, ▼ or tap low).
      Clean dodges close the gap. Then rewire it before the battery dies.<br>${ROUNDS.length} runaways, ${SPARKS} sparks for the whole shift.</p>`, 'Clock in', chase);
  }
  WL.onReplay = start;
  WL._ab = { ROUNDS, makeBoard, powered, rot };
  start();
})();
