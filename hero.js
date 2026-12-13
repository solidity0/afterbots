/* AfterBots hero: finished bots rolling off the assembly line.
   Every 40 seconds (one full pass of the line) it swaps to a fresh set of bots, each one newly
   generated from the full trait pool, so the line never repeats. */
(function () {
  const G = window.AfterBotsGen, art = document.getElementById('hero-art'), seed = WL.rnd() % 1000000;
  const N = 7, EVERY = 40000, line = WL.el('div', 'line'), imgs = [], items = [];
  let live = [];
  const make = () => { // a brand-new bot: random seed and index each time
    const s = WL.rnd() % 1000000, idx = 1 + (WL.rnd() % 1000000);
    const p = G.generatePiece(idx, s, 'any', { animate: true }), svg = G.renderPiece ? G.renderPiece(p, { animate: true }) : p.svg;
    return { name: G.characterName ? G.characterName(idx, s) : 'AfterBot #' + idx, sub: 'AfterBot #' + idx, svg, traits: p.traits, rarity: p.rarity };
  };
  const url = (svg) => URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  function fill(first) {
    const next = Array.from({ length: N }, make), urls = next.map((b) => url(b.svg)), old = live;
    let ready = 0;
    const swap = () => {
      next.forEach((b, i) => { items[i] = b; });
      imgs.forEach((img, k) => {
        if (first) { img.src = urls[k % N]; return; }
        img.classList.add('swap');
        setTimeout(() => { img.src = urls[k % N]; img.classList.remove('swap'); }, 250);
      });
      setTimeout(() => old.forEach((u) => URL.revokeObjectURL(u)), 1000);
      live = urls;
    };
    if (first) return swap();
    urls.forEach((u) => { const pre = new Image(); pre.onload = pre.onerror = () => { if (++ready === N) swap(); }; pre.src = u; });
  }
  for (let k = 0; k < N * 2; k++) { // doubled for a seamless loop
    const img = WL.el('img'); img.alt = ''; line.appendChild(img); imgs.push(img);
    WL.tappable(img, () => [items.slice(), k % N]);
  }
  fill(true);
  art.appendChild(line);
  setInterval(() => { if (!document.hidden) fill(false); }, EVERY);
  WL.gen = G;
  WL.pool = (n) => Array.from({ length: n }, () => { const idx = 1 + (WL.rnd() % 4000), p = G.generatePiece(idx, seed, 'any', { animate: true }), svg = G.renderPiece ? G.renderPiece(p, { animate: true }) : p.svg;
    return { name: G.characterName ? G.characterName(idx, seed) : 'AfterBot #' + idx, sub: 'AfterBot #' + idx, id: seed + ':' + idx, svg, traits: p.traits, rarity: p.rarity }; });
})();
