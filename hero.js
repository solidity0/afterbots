/* AfterBots hero: finished bots rolling off the assembly line. */
(function () {
  const G = window.AfterBotsGen, art = document.getElementById('hero-art'), seed = WL.rnd() % 1000000;
  const line = WL.el('div', 'line'), urls = [], items = [];
  for (let i = 0; i < 7; i++) {
    const p = G.generatePiece(5 + i * 9, seed, 'any', { animate: true }), svg = G.renderPiece ? G.renderPiece(p, { animate: true }) : p.svg;
    urls.push(WL.svgUrl(svg)); items.push({ name: 'AfterBot #' + p.index, svg, traits: p.traits, rarity: p.rarity });
  }
  urls.concat(urls).forEach((u, k) => { const img = WL.el('img'); img.alt = ''; img.src = u; line.appendChild(img); WL.tappable(img, () => [items, k % 7]); }); // doubled for a seamless loop
  art.appendChild(line);
})();
