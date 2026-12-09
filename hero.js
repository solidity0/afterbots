/* AfterBots hero: finished bots rolling off the assembly line. */
(function () {
  const G = window.AfterBotsGen, art = document.getElementById('hero-art'), seed = WL.rnd() % 1000000;
  const line = WL.el('div', 'line'), urls = [];
  for (let i = 0; i < 7; i++) urls.push(WL.svgUrl((G.renderPiece ? G.renderPiece(G.generatePiece(5 + i * 9, seed, 'any'), { animate: true }) : G.generatePiece(5 + i * 9, seed, 'any').svg)));
  urls.concat(urls).forEach((u) => { const img = WL.el('img'); img.alt = ''; img.src = u; line.appendChild(img); }); // doubled for a seamless loop
  art.appendChild(line);
})();
