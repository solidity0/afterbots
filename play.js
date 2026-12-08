/* AfterBots: work orders. A finished bot is shown for 10 seconds (its parts list for only 2), then taken away.
   Assemble it from memory: drag real parts from each station's crate onto the bot before the shift clock runs out.
   Every part has to match. Order 2 adds the head, eyes and feet. Two failed orders and you're fired. */
(function () {
  const G = window.AfterBotsGen, { stage, el, svgUrl, done, rnd, pretty, toast } = WL;
  const seed = rnd() % 1000000;
  const only = G.ONE_OF_ONE_ONLY_BY_CATEGORY || {};
  const LABEL = { bodyColor: 'Body', eyes: 'Eyes', arms: 'Arms', hands: 'Hands', companion: 'Companion', headShape: 'Head', feet: 'Feet' };
  const ORDERS = [
    { parts: ['bodyColor', 'arms', 'hands', 'companion'], study: 10000, time: 35 },
    { parts: ['bodyColor', 'headShape', 'eyes', 'arms', 'hands', 'feet'], study: 10000, time: 50 }
  ];
  const LIST = 2000; // the parts list only shows for the first 2 seconds of study
  // close-up crop boxes (x, y, size in the 572 square art) and where each slot sits on the bot, in % of the picture
  const CROP = { bodyColor: [160, 270, 180], headShape: [140, 85, 220], eyes: [180, 130, 140], arms: [70, 265, 200], hands: [50, 350, 130], feet: [180, 440, 140], companion: [340, 390, 190] };
  const SLOT = { bodyColor: [50, 65], headShape: [62, 22], eyes: [50, 30], arms: [30, 59], hands: [25, 73], feet: [50, 88], companion: [81, 86] };
  let installed = new Set();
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
    .ab-bench{touch-action:none;transition:box-shadow .15s}.ab-bench.hot{box-shadow:0 0 0 4px var(--accent),0 0 30px var(--accent)}
    .ab-bench img{transition:filter .4s}.ab-bench.clunk{animation:clunk .28s}
    @keyframes clunk{25%{transform:translate(-3px,2px) rotate(-.6deg)}50%{transform:translate(3px,-1px) rotate(.5deg)}75%{transform:translate(-1px,1px)}}
    .ab-slots{position:absolute;inset:0;pointer-events:none}
    .ab-slot{position:absolute;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;border:2px dashed #fff9;background:#0006}
    .ab-slot.next{border-color:var(--accent);animation:slotp 1s infinite}.ab-slot.done{border:2px solid #3ddc84;background:#3ddc84 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M5 12l5 5 9-10' fill='none' stroke='%23062' stroke-width='3'/%3E%3C/svg%3E") center/70% no-repeat;animation:none}
    @keyframes slotp{50%{transform:scale(1.35);box-shadow:0 0 14px var(--accent)}}
    .ab-spark{position:absolute;width:5px;height:5px;border-radius:50%;background:#ffd23f;box-shadow:0 0 6px #ff9a1f;pointer-events:none;animation:spark .5s ease-out forwards}
    @keyframes spark{to{transform:translate(var(--dx),var(--dy));opacity:0}}
    .ab-stations{display:flex;flex-wrap:wrap;gap:6px}
    .ab-st{display:flex;align-items:center;gap:6px;padding:7px 10px;border-radius:6px;border:2px solid #0003;background:#0001;font:700 12px/1 ui-monospace,Menlo,monospace;letter-spacing:.06em;text-transform:uppercase;cursor:pointer;color:inherit}
    .ab-st i{width:9px;height:9px;border-radius:50%;background:#0003}.ab-st.done i{background:#3ddc84}.ab-st.on{border-color:var(--accent);background:#ff6b1a22}.ab-st.bad{outline:3px solid #e5372b}
    .ab-bin-title{margin:0;font-weight:700}
    .ab-bin{display:grid;grid-template-columns:repeat(auto-fill,minmax(74px,1fr));gap:8px;padding:10px;border-radius:10px;background:repeating-linear-gradient(45deg,#0000000d 0 10px,#0000 10px 20px),#0001;border:2px solid #0002}
    .ab-part{aspect-ratio:1;border-radius:8px;overflow:hidden;border:2px solid #0003;background:#fff;cursor:grab;touch-action:none;transition:transform .1s}
    .ab-part:hover{transform:translateY(-2px);border-color:var(--accent)}.ab-part.lifted{opacity:.3}
    .ab-part img{width:100%;height:100%;display:block;pointer-events:none}
    .ab-ghost{position:fixed;left:0;top:0;width:80px;height:80px;border-radius:10px;overflow:hidden;border:3px solid var(--accent);box-shadow:0 12px 30px #0008;pointer-events:none;z-index:99;cursor:grabbing;background:#fff}
    .ab-ghost img{width:100%;height:100%;display:block}.ab-ghost.back{transition:opacity .25s;opacity:0}
    .ab-cover{grid-column:1/-1;display:grid;justify-items:center;gap:12px;text-align:center;padding:20px}
    @media(max-width:720px){.ab{grid-template-columns:1fr}}
    /* phones: a smaller bay and a one-row crate you swipe sideways, so the bot and the parts fit on one screen; drag a part up onto the bot */
    @media(max-width:720px){.ab-bay{width:min(100%,36vh);justify-self:center}.ab{gap:12px}
      .ab-bin{grid-auto-flow:column;grid-template-columns:none;grid-auto-columns:74px;overflow-x:auto;overscroll-behavior-x:contain}
      .ab-part{touch-action:pan-x}}`));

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
      <p class="muted">You'll see the finished bot for ${O.study / 1000} seconds, and its parts list for only the first ${LIST / 1000}. Then assemble it from memory, part by part: ${O.parts.map((c) => LABEL[c].toLowerCase()).join(', ')}.<br>Strikes: ${strikes} of 2</p>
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
      <div class="ab-ctl"><div class="ab-head"><p class="big">The order</p><span class="clock big"></span></div><ul class="ab-list">${rows}</ul><p class="ab-gone-note">List gone. Memorise the bot.</p>
      <button class="btn primary" type="button">I'm ready, start building</button></div>`;
    box.querySelector('img').src = svgUrl(p.svg);
    bar(O.study);
    const clock = box.querySelector('.clock'), until = Date.now() + O.study;
    const tick = () => { clock.textContent = Math.max(0, Math.ceil((until - Date.now()) / 1000)) + 's'; };
    tick(); clearInterval(timer); timer = setInterval(tick, 250);
    const t = setTimeout(go, O.study);
    const h = setTimeout(() => box.querySelector('.ab-list')?.classList.add('gone'), LIST);
    function go() { clearTimeout(t); clearTimeout(h); clearInterval(timer); build(); }
    box.querySelector('.ab-ctl button').onclick = go;
  }

  function build() {
    const O = ORDERS[order];
    building = true; installed = new Set();
    // the chassis starts with wrong parts in every slot, greyed out until you bolt the right ones on
    pick = {}; O.parts.forEach((c) => { const opts = options(c).filter((v) => v !== want[c]); pick[c] = any(opts); });
    box.innerHTML = `<div class="ab-bay"><div class="ab-view ab-bench"><img alt="Your build"><span class="ab-tag">ASSEMBLY BAY</span><div class="ab-slots"></div></div><div class="ab-bar"><i></i></div></div>
      <div class="ab-ctl"><div class="ab-head"><p class="big">Assemble it</p><span class="clock big"></span></div>
      <div class="ab-stations"></div><p class="ab-bin-title"></p><div class="ab-bin"></div>
      <button class="btn primary ab-ship" type="button" disabled>Ship it</button></div>`;
    const slots = box.querySelector('.ab-slots'), tabs = box.querySelector('.ab-stations');
    O.parts.forEach((cat, i) => {
      const s = el('span', 'ab-slot'); s.dataset.cat = cat; s.style.left = SLOT[cat][0] + '%'; s.style.top = SLOT[cat][1] + '%'; s.title = LABEL[cat];
      slots.appendChild(s);
      const b = el('button', 'ab-st'); b.type = 'button'; b.dataset.cat = cat; b.innerHTML = '<i></i><span></span>'; b.lastChild.textContent = (i + 1) + ' ' + LABEL[cat];
      b.onclick = () => station(cat); tabs.appendChild(b);
    });
    box.querySelector('.ab-ship').onclick = () => check(false);
    draw(); station(O.parts[0]);
    endAt = Date.now() + O.time * 1000; bar(O.time * 1000);
    const clock = box.querySelector('.clock');
    timer = setInterval(() => {
      const s = Math.max(0, Math.ceil((endAt - Date.now()) / 1000)); clock.textContent = s + 's';
      if (s <= 0) check(true);
    }, 200);
  }

  // a cropped close-up of one part, cut from a real render of this bot with that part swapped in
  const thumbCache = {};
  function thumb(cat, id) {
    const key = index + cat + id;
    if (!thumbCache[key]) {
      const [x, y, s] = CROP[cat], svg = render({ ...want, [cat]: id }).svg;
      thumbCache[key] = svgUrl(svg.replace(/viewBox="[^"]+" width="[^"]+" height="[^"]+"/, `viewBox="${x} ${y} ${s} ${s}" width="${s}" height="${s}"`));
    }
    return thumbCache[key];
  }

  function station(cat) {
    if (!building) return;
    box.querySelectorAll('.ab-st').forEach((b) => b.classList.toggle('on', b.dataset.cat === cat));
    box.querySelectorAll('.ab-slot').forEach((s) => s.classList.toggle('next', s.dataset.cat === cat));
    box.querySelector('.ab-bin-title').textContent = 'Station: ' + LABEL[cat] + '. Drag a part onto the bot.';
    const bin = box.querySelector('.ab-bin'); bin.innerHTML = '';
    // shuffle the crate so the right part isn't always in the same spot
    options(cat).sort(() => Math.random() - 0.5).forEach((id) => {
      const p = el('div', 'ab-part'); p.dataset.cat = cat; p.dataset.id = id; p.title = (NICE[cat] && NICE[cat][id]) || pretty(id);
      const img = el('img'); img.alt = p.title; img.src = thumb(cat, id); img.draggable = false; p.appendChild(img);
      p.addEventListener('pointerdown', grab);
      bin.appendChild(p);
    });
  }

  // drag a part from the crate onto the bot; drop it anywhere on the bay and it bolts into its slot
  function grab(e) {
    if (!building) return;
    e.preventDefault();
    const part = e.currentTarget, cat = part.dataset.cat, id = part.dataset.id, view = box.querySelector('.ab-bench');
    const ghost = el('div', 'ab-ghost'); ghost.appendChild(part.firstChild.cloneNode()); document.body.appendChild(ghost);
    part.classList.add('lifted');
    let moved = false;
    const over = (ev) => { const r = view.getBoundingClientRect(); return ev.clientX > r.left && ev.clientX < r.right && ev.clientY > r.top && ev.clientY < r.bottom; };
    const move = (ev) => {
      moved = true;
      ghost.style.transform = `translate(${ev.clientX - 40}px,${ev.clientY - 40}px)`;
      view.classList.toggle('hot', over(ev));
    };
    const drop = (ev) => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', drop); window.removeEventListener('pointercancel', drop);
      part.classList.remove('lifted'); view.classList.remove('hot');
      if (ev.type === 'pointerup' && over(ev)) { ghost.remove(); install(cat, id); return; }
      if (!moved) toast('Drag the part onto the bot to bolt it on.');
      ghost.classList.add('back'); setTimeout(() => ghost.remove(), 250);
    };
    move(e);
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', drop); window.addEventListener('pointercancel', drop);
  }

  function install(cat, id) {
    if (!building) return;
    pick[cat] = id; installed.add(cat); draw();
    const view = box.querySelector('.ab-bench'), slot = box.querySelector(`.ab-slot[data-cat="${cat}"]`);
    view.classList.remove('clunk'); void view.offsetWidth; view.classList.add('clunk');
    for (let i = 0; i < 10; i++) { // weld sparks
      const s = el('i', 'ab-spark'), a = Math.random() * 6.28, d = 20 + Math.random() * 40;
      s.style.left = slot.style.left; s.style.top = slot.style.top; s.style.setProperty('--dx', Math.cos(a) * d + 'px'); s.style.setProperty('--dy', Math.sin(a) * d + 'px');
      view.appendChild(s); setTimeout(() => s.remove(), 500);
    }
    const O = ORDERS[order], nextCat = O.parts.find((c) => !installed.has(c));
    box.querySelector('.ab-ship').disabled = !!nextCat;
    if (nextCat) setTimeout(() => station(nextCat), 280);
    else { box.querySelector('.ab-bin-title').textContent = 'All parts on. Swap any station, or ship it.'; box.querySelectorAll('.ab-slot').forEach((s) => s.classList.remove('next')); }
  }

  function draw() {
    const O = ORDERS[order], frac = installed.size / O.parts.length;
    const img = box.querySelector('.ab-view img');
    img.src = svgUrl(render(pick).svg);
    img.style.filter = frac >= 1 ? 'none' : `grayscale(${1 - frac}) brightness(${0.55 + 0.45 * frac})`;
    box.querySelectorAll('.ab-slot').forEach((s) => s.classList.toggle('done', installed.has(s.dataset.cat)));
    box.querySelectorAll('.ab-st').forEach((b) => b.classList.toggle('done', installed.has(b.dataset.cat)));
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
    wrong.forEach((c) => box.querySelector(`.ab-st[data-cat="${c}"]`)?.classList.add('bad'));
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
