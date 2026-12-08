/* AfterBots: build your bot from real parts, then boot it up. */
(function () {
  const G = window.AfterBotsGen, { stage, el, svgUrl, done, rnd, pretty } = WL;
  const seed = rnd() % 1000000;
  let index = 1 + (rnd() % 5000), p = null, booting = false;
  const PARTS = [['bodyColor', 'Body'], ['eyes', 'Eyes'], ['hands', 'Hands'], ['companion', 'Companion']];
  const only = G.ONE_OF_ONE_ONLY_BY_CATEGORY || {};
  const locks = {};

  document.head.appendChild(el('style', null, `
    .ab{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:20px;padding:clamp(14px,3vw,24px);align-items:start}
    .ab-view{aspect-ratio:1;border-radius:18px;overflow:hidden;border:2px solid #ffffff22;background:#000;position:relative}
    .ab-view img{width:100%;height:100%;display:block;pointer-events:none;transition:opacity .15s}
    .ab-view.boot img{animation:boot 1.4s steps(6) both}
    @keyframes boot{0%{filter:brightness(0)}30%{filter:brightness(2) saturate(0)}45%{filter:brightness(.3)}60%{filter:brightness(1.8) hue-rotate(40deg)}100%{filter:none}}
    .ab-ctl{display:grid;gap:14px}
    .ab-ctl h3{margin:0 0 6px;font:700 11px/1 ui-monospace,Menlo,monospace;letter-spacing:.12em;text-transform:uppercase;color:#9a9388}
    @media(max-width:720px){.ab{grid-template-columns:1fr}}`));

  const box = el('div', 'ab');
  box.innerHTML = '<div><div class="ab-view"><img alt="Your AfterBot"></div></div><div class="ab-ctl"></div>';
  stage.appendChild(box);
  const view = box.querySelector('.ab-view'), img = view.querySelector('img'), ctl = box.querySelector('.ab-ctl');

  function draw() {
    p = G.generatePiece(index, seed, 'any', { locks });
    img.src = svgUrl(p.svg);
    ctl.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', p.traits[c.dataset.cat] === c.dataset.id));
  }

  PARTS.forEach(([cat, label]) => {
    const sec = el('div'); sec.innerHTML = '<h3></h3><div class="chips"></div>'; sec.firstChild.textContent = label;
    const chips = sec.lastChild;
    G.TRAITS[cat].filter((t) => !(only[cat] || []).includes(t.id)).forEach((t) => {
      const c = el('button', 'chip'); c.type = 'button'; c.dataset.cat = cat; c.dataset.id = t.id; c.textContent = pretty(t.id);
      c.onclick = () => { if (booting) return; locks[cat] = [t.id]; draw(); };
      chips.appendChild(c);
    });
    ctl.appendChild(sec);
  });
  const row = el('div', 'row');
  row.innerHTML = '<button class="btn" type="button">Shuffle the rest</button><button class="btn primary" type="button">Boot it up</button>';
  const [shuffle, boot] = row.querySelectorAll('button');
  shuffle.onclick = () => { if (!booting) { index++; draw(); } };
  boot.onclick = () => {
    if (booting) return; booting = true; boot.disabled = shuffle.disabled = true;
    view.classList.remove('boot'); void view.offsetWidth; view.classList.add('boot');
    setTimeout(() => {
      booting = false; boot.disabled = shuffle.disabled = false;
      done({ name: G.characterName(index, seed), id: seed + ':' + index, svg: p.svg, svgStatic: p.svg, traits: p.traits });
    }, 1500);
  };
  ctl.appendChild(row);

  WL.onReplay = () => { Object.keys(locks).forEach((k) => delete locks[k]); index++; draw(); };
  draw();
})();
