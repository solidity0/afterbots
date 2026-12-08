/* AfterBots: work orders. A finished bot is shown for a few seconds, then taken away.
   Rebuild it from memory before the shift clock runs out. Every part has to match.
   Order 1 has 4 parts; order 2 adds the head and shows for less time. Two failed orders and you're fired. */
(function () {
  const G = window.AfterBotsGen, { stage, el, svgUrl, done, rnd, pretty, toast } = WL;
  const seed = rnd() % 1000000;
  const only = G.ONE_OF_ONE_ONLY_BY_CATEGORY || {};
  const LABEL = { bodyColor: 'Body', eyes: 'Eyes', arms: 'Arms', hands: 'Hands', companion: 'Companion', headShape: 'Head', feet: 'Feet' };
  const ORDERS = [
    { parts: ['bodyColor', 'arms', 'hands', 'companion'], study: 25000, time: 30 },
    { parts: ['bodyColor', 'headShape', 'eyes', 'arms', 'hands', 'feet'], study: 25000, time: 40 }
  ];
  const HIDE = 8000; // the parts list disappears for the last 8 seconds of study
  const NICE = { arms: { broken: 'Broken (arm on floor)', on_floor: 'Dragging on floor', tube: 'Tube', jointed: 'Jointed', spring: 'Spring', telescopic: 'Telescopic', floating: 'Floating hands' } };
  let order = 0, strikes = 0, index = 0, want = {}, pick = {}, timer = 0, endAt = 0, building = false;

  document.head.appendChild(el('style', null, `
    .ab{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:20px;padding:clamp(14px,3vw,24px);align-items:start}
    .ab-view{aspect-ratio:1;border-radius:18px;overflow:hidden;border:2px solid #ffffff22;background:#000;position:relative}
    .ab-view img{width:100%;height:100%;display:block;pointer-events:none}
    .ab-tag{position:absolute;left:8px;top:8px;padding:5px 9px;background:#000c;color:#fff;font:700 12px/1 ui-monospace,Menlo,monospace;letter-spacing:.1em;border-radius:4px}
    .ab-bar{height:6px;background:#0002;margin-top:8px;border-radius:4px;overflow:hidden}.ab-bar i{display:block;height:100%;width:100%;background:var(--accent)}
    .ab-ctl{display:grid;gap:12px}
    .ab-ctl h3{margin:0 0 6px;font:700 11px/1 ui-monospace,Menlo,monospace;letter-spacing:.12em;text-transform:uppercase;color:#9a9388}
    .ab-head{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
    .chip.bad{outline:3px solid #e5372b}
    .ab-view.boot img{animation:boot 1.4s steps(6) both}
    @keyframes boot{0%{filter:brightness(0)}30%{filter:brightness(2) saturate(0)}45%{filter:brightness(.3)}60%{filter:brightness(1.8) hue-rotate(40deg)}100%{filter:none}}
    .ab-list{list-style:none;margin:0;padding:0;display:grid;gap:8px}
    .ab-list li{display:flex;justify-content:space-between;gap:12px;padding:10px 12px;border:2px solid #0002;border-radius:10px;background:#ffffff10}
    .ab-list b{font:700 11px/1.4 ui-monospace,Menlo,monospace;letter-spacing:.12em;text-transform:uppercase;color:#9a9388}
    .ab-list.gone span{filter:blur(9px);opacity:.35;transition:filter .4s,opacity .4s}
    .ab-gone-note{display:none;margin:0;font-weight:700;color:var(--accent)}.ab-list.gone+.ab-gone-note{display:block}
    .ab-cover{grid-column:1/-1;display:grid;justify-items:center;gap:12px;text-align:center;padding:20px}
    @media(max-width:720px){.ab{grid-template-columns:1fr}}`));

  const box = el('div', 'ab'); stage.appendChild(box);
  // these body colours only appear for certain vibes, so a lock on them doesn't always hold; leave them out so every order is buildable
  const SKIP = { bodyColor: ['petrol', 'teal', 'plum', 'purple', 'burgundy'] };
  const options = (cat) => G.TRAITS[cat].filter((t) => !(only[cat] || []).includes(t.id) && !(SKIP[cat] || []).includes(t.id)).map((t) => t.id);
  const any = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const lockOf = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, [v]]));
  const render = (o) => G.generatePiece(index, seed, 'any', { locks: lockOf(o) });

  function bar(ms) {
    const i = box.querySelector('.ab-bar i'); if (!i) return;
    i.style.transition = 'none'; i.style.width = '100%';
    requestAnimationFrame(() => requestAnimationFrame(() => { i.style.transition = `width ${ms}ms linear`; i.style.width = '0%'; }));
  }

  function intro() {
    clearInterval(timer); building = false;
    const O = ORDERS[order];
    box.innerHTML = `<div class="ab-cover"><p class="big">Work order ${order + 1} of ${ORDERS.length}</p>
      <p class="muted">You'll see the finished bot for ${O.study / 1000} seconds, with a list of its parts (the list hides for the last ${HIDE / 1000}). Then rebuild it from memory: ${O.parts.map((c) => LABEL[c].toLowerCase()).join(', ')}.<br>Strikes: ${strikes} of 2</p>
      <button class="btn primary" type="button">Show me the order</button></div>`;
    box.querySelector('button').onclick = study;
  }

  function study() {
    const O = ORDERS[order];
    index = 1 + (WL.rnd() % 9000);
    want = {}; O.parts.forEach((c) => { want[c] = any(options(c)); });
    const p = render(want);
    const rows = O.parts.map((c) => `<li><b>${LABEL[c]}</b><span>${(NICE[c] && NICE[c][want[c]]) || pretty(want[c])}</span></li>`).join('');
    box.innerHTML = `<div><div class="ab-view"><img alt="Work order"><span class="ab-tag">STUDY</span></div><div class="ab-bar"><i></i></div></div>
      <div class="ab-ctl"><div class="ab-head"><p class="big">The order</p><span class="clock big"></span></div><ul class="ab-list">${rows}</ul><p class="ab-gone-note">List hidden. Last ${HIDE / 1000} seconds: picture only.</p>
      <button class="btn primary" type="button">I'm ready, start building</button></div>`;
    box.querySelector('img').src = svgUrl(p.svg);
    bar(O.study);
    const clock = box.querySelector('.clock'), until = Date.now() + O.study;
    const tick = () => { clock.textContent = Math.max(0, Math.ceil((until - Date.now()) / 1000)) + 's'; };
    tick(); clearInterval(timer); timer = setInterval(tick, 250);
    const t = setTimeout(go, O.study);
    const h = setTimeout(() => box.querySelector('.ab-list')?.classList.add('gone'), O.study - HIDE);
    function go() { clearTimeout(t); clearTimeout(h); clearInterval(timer); build(); }
    box.querySelector('.ab-ctl button').onclick = go;
  }

  function build() {
    const O = ORDERS[order];
    building = true;
    // start every part on a wrong value so nothing is free
    pick = {}; O.parts.forEach((c) => { const opts = options(c).filter((v) => v !== want[c]); pick[c] = any(opts); });
    box.innerHTML = '<div><div class="ab-view"><img alt="Your build"><span class="ab-tag">YOUR BUILD</span></div><div class="ab-bar"><i></i></div></div><div class="ab-ctl"><div class="ab-head"><p class="big">Rebuild it</p><span class="clock big"></span></div></div>';
    const ctl = box.querySelector('.ab-ctl');
    O.parts.forEach((cat) => {
      const sec = el('div'); sec.innerHTML = '<h3></h3><div class="chips"></div>'; sec.firstChild.textContent = LABEL[cat];
      options(cat).forEach((id) => {
        const c = el('button', 'chip'); c.type = 'button'; c.dataset.cat = cat; c.dataset.id = id; c.textContent = (NICE[cat] && NICE[cat][id]) || pretty(id);
        c.onclick = () => { if (!building) return; pick[cat] = id; draw(); };
        sec.lastChild.appendChild(c);
      });
      ctl.appendChild(sec);
    });
    const sub = el('button', 'btn primary', 'Ship it'); sub.type = 'button'; sub.onclick = () => check(false);
    ctl.appendChild(sub);
    draw();
    endAt = Date.now() + O.time * 1000; bar(O.time * 1000);
    const clock = box.querySelector('.clock');
    timer = setInterval(() => {
      const s = Math.max(0, Math.ceil((endAt - Date.now()) / 1000)); clock.textContent = s + 's';
      if (s <= 0) check(true);
    }, 200);
  }

  function draw() {
    box.querySelector('.ab-view img').src = svgUrl(render(pick).svg);
    box.querySelectorAll('.ab-ctl .chip').forEach((c) => c.classList.toggle('on', pick[c.dataset.cat] === c.dataset.id));
  }

  function check(timeout) {
    if (!building) return;
    building = false; clearInterval(timer);
    const wrong = Object.keys(want).filter((c) => pick[c] !== want[c]);
    if (!wrong.length) {
      const view = box.querySelector('.ab-view'); view.classList.add('boot');
      order++;
      if (order >= ORDERS.length) {
        const p = render(pick);
        setTimeout(() => done({ name: G.characterName(index, seed), id: seed + ':' + index, svg: p.svg, svgStatic: p.svg, traits: p.traits }), 1500);
      } else setTimeout(() => { toast('Order shipped. Next one is harder.'); intro(); }, 1500);
      return;
    }
    wrong.forEach((c) => box.querySelectorAll(`.chip[data-cat="${c}"]`).forEach((ch) => { if (ch.dataset.id === pick[c]) ch.classList.add('bad'); }));
    strikes++;
    const what = timeout ? 'Shift clock ran out.' : 'Wrong ' + wrong.map((c) => LABEL[c].toLowerCase()).join(', ') + '.';
    if (strikes >= 2) {
      setTimeout(() => {
        box.innerHTML = '<div class="ab-cover"><p class="big">You\'re fired</p><p class="muted">' + what + ' Two failed orders.</p><button class="btn primary" type="button">Clock in again</button></div>';
        box.querySelector('button').onclick = start;
      }, 1400);
    } else {
      toast(what + ' Strike 1. New order.');
      setTimeout(intro, 1600);
    }
  }

  function start() { order = 0; strikes = 0; intro(); }
  WL.onReplay = start;
  start();
})();
