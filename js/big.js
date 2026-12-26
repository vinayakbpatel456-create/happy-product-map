// The big picture: all the products step off the map and line themselves up to answer three questions.
// Every mark is one product (its own picture), so nothing needs a colour key. Click one to walk to it on the map.
(function () {
  const { products, regions, winTypes } = window.HPM, el = document.getElementById('big'), now = new Date().getFullYear();
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
  const small = () => innerWidth <= 700;
  const dated = products.filter((p) => p.since), ages = dated.map((p) => now - p.since).sort((a, b) => a - b), over50 = ages.filter((a) => a >= 50).length;
  const words = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

  // groups for the two stacked views: [name, note, products]
  const why = Object.keys(winTypes).map((k) => [k, winTypes[k], products.filter((p) => p.win === k)]).sort((a, b) => b[2].length - a[2].length);
  const spans = [[0, 1899, 'Before 1900'], [1900, 1919, '1900–19'], [1920, 1939, '1920–39'], [1940, 1959, '1940–59'], [1960, 1979, '1960–79'], [1980, 1999, '1980–99'], [2000, 9999, '2000 on']];
  const when = spans.map(([a, b, t]) => [t, '', dated.filter((p) => p.since >= a && p.since <= b).sort((x, y) => x.since - y.since)]);
  const FM = Math.max(...products.map((p) => p.freq));
  const daily = products.filter((p) => p.freq / FM < .5), dailyNeeds = daily.filter((p) => p.need < .5).length, rare = products.length - daily.length;

  const VIEWS = {
    why: { tab: 'Why they won', h: `${why[0][0]} wins most often`, s: `${why[0][2].length} of these ${products.length} products won mainly on ${why[0][0].toLowerCase()}, and ${why[1][2].length} on ${why[1][0].toLowerCase()}. Only ${why.find((g) => g[0] === 'Innovation')[2].length} won by being truly new. Being first helps; being believed lasts.`, n: 'Each product gets one main reason, judged from its story.', g: why },
    when: { tab: 'When they began', h: `Half of them are older than ${ages[ages.length >> 1] - 1}`, s: `${over50} have lasted fifty years or more, and the oldest began in ${Math.min(...dated.map((p) => p.since))}. New products join the shelf all the time. Staying there is the hard part.`, n: `Launch year of the product, or of its brand where the product has no clear date. ${products.length - dated.length} products with no single year are left out.`, g: when },
    need: { tab: 'Need or want', h: 'The shelf keeps what we use every day', s: `${daily.length} of the ${products.length} sit in the everyday half, and ${dailyNeeds} of those are needs rather than wants. Only ${rare} are for now and then.`, n: 'Placed by judgement, not measured.' }
  };

  let mode = 'why', built = false, onPick = null, opener = null;
  function build() {
    el.innerHTML = `<div class="bar"><span class="kick">The big picture</span><div class="tabs" role="group" aria-label="Choose a question">${Object.entries(VIEWS).map(([k, v]) => `<button data-k="${k}">${v.tab}</button>`).join('')}</div><button class="x" aria-label="Back to the map">×</button></div>
      <h2></h2><p class="s"></p><div class="stage"><div class="lab"></div>${products.map((p) => `<button class="u" data-id="${p.id}" aria-label="${esc(p.name)}, ${esc(p.win)}${p.since ? ', ' + p.since : ''}"><img src="img/products/${p.id}.webp?v=${window.HPM_V}" alt="" draggable="false"></button>`).join('')}<div class="tip"></div></div><p class="n"></p>`;
    el.querySelector('.x').onclick = close;
    el.querySelectorAll('.tabs button').forEach((b) => (b.onclick = () => { mode = b.dataset.k; draw(); }));
    const tip = el.querySelector('.tip'), stage = el.querySelector('.stage');
    el.querySelectorAll('.u').forEach((b) => {
      const p = products.find((q) => q.id === b.dataset.id);
      const show = () => {
        tip.innerHTML = `<b>${esc(p.name)}</b>${p.since ? `since ${p.since} · ` : ''}won on ${p.win.toLowerCase()}`; tip.classList.add('on');
        const x = b.offsetLeft + b.offsetWidth / 2, w = tip.offsetWidth, top = b.offsetTop - tip.offsetHeight - 6;
        tip.style.left = Math.max(0, Math.min(stage.clientWidth - w, x - w / 2)) + 'px'; tip.style.top = (top < -40 ? b.offsetTop + b.offsetHeight + 6 : top) + 'px';
      };
      b.onmouseenter = b.onfocus = show; b.onmouseleave = b.onblur = () => tip.classList.remove('on');
      b.onclick = () => { close(); onPick && onPick(p.id); };
    });
    built = true;
  }
  const put = (p, x, y, s) => { const b = el.querySelector(`.u[data-id="${p.id}"]`); b.style.left = x + 'px'; b.style.top = y + 'px'; b.style.width = b.style.height = s + 'px'; b.style.opacity = 1; b.style.pointerEvents = ''; b.tabIndex = 0; };

  // one cell per product, the same size everywhere, so a longer stack always means more products
  function stacks(groups, W, H) {
    const n = groups.length; let lab = '';
    if (small()) {   // phone: one band per group, filled from the left
      let s = 40, per; const L = 20;
      for (; s > 14; s--) { per = Math.floor(W / s); if (groups.reduce((a, g) => a + L + 6 + Math.ceil(g[2].length / per) * s, 0) <= H) break; }
      let y = 0;
      groups.forEach(([t, d, list]) => { lab += `<div class="g row" style="left:0;top:${y}px"><b>${esc(t)}</b> ${list.length}</div>`; y += L; list.forEach((p, i) => put(p, (i % per) * s, y + Math.floor(i / per) * s, s)); y += Math.ceil(list.length / per) * s + 6; });
    } else {         // computer: columns that grow upwards from one line
      const cw = W / n, foot = 64, max = Math.max(...groups.map((g) => g[2].length)); let s = 76, per;
      for (; s > 20; s--) { per = Math.max(1, Math.floor((cw - 22) / s)); if (Math.ceil(max / per) * s <= H - foot) break; }
      groups.forEach(([t, d, list], g) => {
        const x0 = g * cw + (cw - per * s) / 2;
        list.forEach((p, i) => put(p, x0 + (i % per) * s, H - foot - (Math.floor(i / per) + 1) * s, s));
        lab += `<div class="g" style="left:${g * cw + 6}px;width:${cw - 12}px;top:${H - foot}px"><b>${esc(t)}</b> <span>${list.length}</span>${d ? `<small>${esc(d)}</small>` : ''}</div>`;
      });
    }
    return lab;
  }
  function scatter(W, H) {
    const s = small() ? 25 : Math.min(46, Math.sqrt(W * H / 100) * .5), a = 20, pts = products.map((p, i) => ({ p, x: s / 2 + p.need * (W - s), y: a + s / 2 + p.freq / FM * (H - 2 * a - s) + (i % 5) }));
    for (let k = 0; k < 160; k++) for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {   // nudge apart so no product hides another
      const A = pts[i], B = pts[j]; let dx = B.x - A.x || .1, dy = B.y - A.y || .1; const d = Math.hypot(dx, dy), m = (s * .96 - d) / 2; if (m <= 0) continue;
      dx *= m / d; dy *= m / d; A.x -= dx; A.y -= dy; B.x += dx; B.y += dy;
      for (const q of [A, B]) { q.x = Math.max(s / 2, Math.min(W - s / 2, q.x)); q.y = Math.max(a + s / 2, Math.min(H - a - s / 2, q.y)); }
    }
    pts.forEach((q) => put(q.p, q.x - s / 2, q.y - s / 2, s));
    return `<i class="v" style="left:${W / 2}px;top:${a}px;height:${H - 2 * a}px"></i><i class="h" style="top:${H / 2}px;width:${W}px"></i>
      <div class="ax" style="left:0;width:100%;top:0;text-align:center">Used every day</div><div class="ax" style="left:0;width:100%;top:${H - 15}px;text-align:center">Now and then</div>
      <div class="ax" style="left:0;top:0">← Need</div><div class="ax" style="right:0;top:0">Want →</div>`;
  }
  function draw() {
    const v = VIEWS[mode], st = el.querySelector('.stage');
    el.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === mode));
    el.querySelector('h2').textContent = v.h; el.querySelector('.s').textContent = v.s;
    el.querySelector('.n').textContent = v.n + ' These are ' + products.length + ' products we chose, all of them survivors, so read it as a portrait and not a survey.';
    el.querySelector('.tip').classList.remove('on');
    el.querySelectorAll('.u').forEach((b) => { b.style.opacity = 0; b.style.pointerEvents = 'none'; b.tabIndex = -1; });
    const W = st.clientWidth, H = st.clientHeight;
    el.querySelector('.lab').innerHTML = v.g ? stacks(v.g, W, H) : scatter(W, H);
  }
  function open(pick) { onPick = pick; opener = document.activeElement; if (!built) build(); el.classList.add('open'); el.setAttribute('aria-hidden', 'false'); draw(); el.querySelector('.x').focus({ preventScroll: true }); }
  function close() { el.classList.remove('open'); el.setAttribute('aria-hidden', 'true'); opener && opener.focus && opener.focus({ preventScroll: true }); }
  addEventListener('resize', () => el.classList.contains('open') && draw());
  // while it is open the map underneath must not react to the keyboard
  addEventListener('keydown', (e) => { if (!el.classList.contains('open')) return; if (e.key === 'Escape') close(); if (e.key !== 'Tab' && e.key !== 'Enter' && e.key !== ' ') e.stopImmediatePropagation(); }, true);
  window.HPM_BIG = { open, close };
})();
