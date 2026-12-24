// The Happy Product Map: everyday products and why each one won, walked by Dr. V, the product doctor.
// Draws the map picture, builds bridges between the lands, places the products, and runs the walking,
// field notes, journal, chart and story.
(function () {
  const { regions, products, winTypes } = window.HPM;
  const picture = (p, cls = '') => `<img class="${cls}" src="img/products/${p.id}.webp" width="288" height="288" alt="" draggable="false" decoding="async">`;
  // img/map.webp is the finished picture; img/lands.png says which land each 4 px cell belongs to. Both come from tools/bake-map.html.
  const W = 2688, H = 1792, MS = 4, maskW = Math.ceil(W / MS);
  const DRV = new Image();   // Dr. V's frames
  const mask = new Uint8Array(maskW * Math.ceil(H / MS));
  const $ = (id) => document.getElementById(id);
  const small = () => innerWidth <= 700;
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const regionIndex = Object.fromEntries(regions.map((r, i) => [r.id, i]));

  const world = $('world'), canvas = $('map'), ctx = canvas.getContext('2d');
  world.style.width = W + 'px'; world.style.height = H + 'px';
  canvas.width = W; canvas.height = H;

  // ---------- saved progress ----------
  const KEY = 'hpm.journey.v1';
  const found = new Set(JSON.parse(localStorage.getItem(KEY) || '[]'));
  const save = () => localStorage.setItem(KEY, JSON.stringify([...found]));

  // ---------- the map picture and its land data ----------
  const cands = regions.map(() => []), waves = [], sparks = [], cent = regions.map(() => [0, 0, 0]);
  const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = src; });
  async function paint() {
    const [pic, lands] = await Promise.all([load('img/map.webp'), load('img/lands.png'), new Promise((z) => { DRV.onload = DRV.onerror = z; DRV.src = 'img/drv.webp'; })]);
    ctx.drawImage(pic, 0, 0, W, H);
    const mw = maskW, mh = Math.ceil(H / MS), oc = document.createElement('canvas'); oc.width = mw; oc.height = mh;
    const o = oc.getContext('2d', { willReadFrequently: true }); o.drawImage(lands, 0, 0);
    const px = o.getImageData(0, 0, mw, mh).data;
    for (let i = 0; i < mask.length; i++) mask[i] = px[i * 4];   // 0 = sea, 255 = river, otherwise the land's number
    const land = (x, y) => { const v = mask[y * mw + x]; return v === 0 || v === 255 ? -1 : v - 1; };
    for (let y = 3; y < mh - 3; y++) for (let x = 3; x < mw - 3; x++) {   // spots where products can stand: inside a land, a little away from its edge
      const v = land(x, y); if (v < 0) continue;
      const wx = x * MS + MS / 2, wy = y * MS + MS / 2;
      cent[v][0] += wx; cent[v][1] += wy; cent[v][2]++;
      if (x % 4 || y % 4) continue;
      if (land(x + 3, y) === v && land(x - 3, y) === v && land(x, y + 3) === v && land(x, y - 3) === v) cands[v].push([wx, wy, v]);
    }
  }
  // -1 = sea, -2 = river, otherwise the chapter index
  const regionAtPx = (x, y) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return -1;
    const v = mask[((y / MS) | 0) * maskW + ((x / MS) | 0)];
    return v === 0 ? -1 : v === 255 ? -2 : v - 1;
  };

  // ---------- bridges: the only way across the rivers between chapters ----------
  const bridges = [];
  const onBridge = (x, y) => bridges.some((b) => {
    const dx = x - b.ax, dy = y - b.ay, t = dx * b.ux + dy * b.uy, p = Math.abs(dx * b.uy - dy * b.ux);
    return t >= -2 && t <= b.len + 2 && p <= 9;
  });
  const walkable = (x, y) => regionAtPx(x, y) >= 0 || onBridge(x, y);

  const G = 8, gw = Math.ceil(W / G), gh = Math.ceil(H / G);
  let gwalk = new Uint8Array(gw * gh);
  const cellRegion = (gx, gy) => regionAtPx(gx * G + G / 2, gy * G + G / 2);

  function buildBridges() {
    const bnd = regions.map(() => []);
    for (let gy = 2; gy < gh - 2; gy++) for (let gx = 2; gx < gw - 2; gx++) {
      const r = cellRegion(gx, gy); if (r < 0) continue;
      if ([[2, 0], [-2, 0], [0, 2], [0, -2]].some(([a, b]) => cellRegion(gx + a, gy + b) === -2)) bnd[r].push([gx * G + G / 2, gy * G + G / 2]);
    }
    const crossOk = (a, b, i, j) => {   // a bridge may only cross a channel, never the open sea or a third land
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3);
      for (let s = 1; s < n; s++) { const r = regionAtPx(a[0] + (b[0] - a[0]) * s / n, a[1] + (b[1] - a[1]) * s / n); if (r === -1 || (r >= 0 && r !== i && r !== j)) return false; }
      return true;
    };
    const rebuild = () => { for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) gwalk[gy * gw + gx] = walkable(gx * G + G / 2, gy * G + G / 2) ? 1 : 0; };
    const floodFrom = (x, y) => {   // which cells can be walked to from (x, y), and how many of each land
      const seen = new Uint8Array(gw * gh), per = regions.map(() => 0), s = nearestCell(x, y);
      if (s < 0) return { seen, per };
      const q = [s]; seen[s] = 1;
      while (q.length) {
        const c = q.pop(), cx = c % gw, cy = (c / gw) | 0, r = cellRegion(cx, cy); if (r >= 0) per[r]++;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
          const n = ny * gw + nx; if (!seen[n] && gwalk[n] && edgeOk(cx, cy, nx, ny)) { seen[n] = 1; q.push(n); }
        }
      }
      return { seen, per };
    };
    const cellOf = (p) => Math.min(gh - 1, (p[1] / G) | 0) * gw + Math.min(gw - 1, (p[0] / G) | 0);
    rebuild();
    let home = regions[0]._c;
    { const r0 = cands[0].filter((q) => regionAtPx(q[0], q[1]) === 0); if (r0.length) home = r0.reduce((b, q) => (Math.hypot(q[0] - home[0], q[1] - home[1]) < Math.hypot(b[0] - home[0], b[1] - home[1]) ? q : b)); }
    let fl = floodFrom(home[0], home[1]);
    for (let i = 0; i < regions.length - 1; i++) {
      const j = i + 1, ci = regions[i]._c, cj = regions[j]._c, mid = [(ci[0] + cj[0]) / 2, (ci[1] + cj[1]) / 2];
      const A = bnd[i].filter((_, k) => k % 2 === 0 && fl.seen[cellOf(_)]), B = bnd[j].filter((_, k) => k % 2 === 0);
      const opts = [];
      for (const a of A) for (const b of B) {
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d > 150) continue;
        opts.push([d + 0.35 * Math.hypot((a[0] + b[0]) / 2 - mid[0], (a[1] + b[1]) / 2 - mid[1]), a, b]);
      }
      opts.sort((p, q) => p[0] - q[0]);
      let done = false, tries = 0;
      const need = Math.max(200, 0.5 * (cands[j].length / 4));   // the bridge must open up the main body of the next land, not a stray islet
      for (const [, a, b] of opts) {
        if (tries > 60) break;
        if (!crossOk(a, b, i, j)) continue;
        tries++;
        const len0 = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len0, uy = (b[1] - a[1]) / len0, ext = 20;
        const br = { ax: a[0] - ux * ext, ay: a[1] - uy * ext, ux, uy, len: len0 + ext * 2, from: i, to: j, mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2 };
        bridges.push(br); rebuild();
        const f2 = floodFrom(home[0], home[1]);
        if (f2.per[j] >= need) { fl = f2; done = true; break; }
        bridges.pop();
      }
      if (!done) { rebuild(); console.warn('no bridge into the main land of', regions[j].id); }
    }
    // more crossings: a bridge between every pair of neighbouring lands, and a second one where a shared border is long,
    // so there is always a bridge close by, whichever way you walk
    for (let i = 0; i < regions.length; i++) for (let j = i + 1; j < regions.length; j++) {
      const A = bnd[i].filter((_, k) => k % 2 === 0), B = bnd[j].filter((_, k) => k % 2 === 0), opts = [];
      for (const a of A) for (const b of B) { const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d <= 120) opts.push([d, a, b]); }
      opts.sort((p, q) => p[0] - q[0]);
      let have = bridges.filter((b) => (b.from === i && b.to === j) || (b.from === j && b.to === i)).length;
      for (const [, a, b] of opts) {
        if (have >= 2) break;
        const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
        if (bridges.some((o) => Math.hypot(o.mx - mx, o.my - my) < ((o.from === i && o.to === j) || (o.from === j && o.to === i) ? 300 : 130))) continue;   // spread out, but never two on top of each other
        if (!crossOk(a, b, i, j)) continue;
        const len0 = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len0, uy = (b[1] - a[1]) / len0, ext = 20;
        bridges.push({ ax: a[0] - ux * ext, ay: a[1] - uy * ext, ux, uy, len: len0 + ext * 2, from: i, to: j, mx, my });
        have++;
      }
    }
    rebuild();
  }
  function drawBridges() {
    for (const b of bridges) {
      ctx.save(); ctx.translate(b.ax, b.ay); ctx.rotate(Math.atan2(b.uy, b.ux));
      ctx.fillStyle = 'rgba(15,30,50,.28)'; ctx.fillRect(3, -10, b.len, 26);
      ctx.fillStyle = '#b07c48'; ctx.fillRect(0, -13, b.len, 26);
      ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 1.2;
      for (let t = 4; t < b.len; t += 6) { ctx.beginPath(); ctx.moveTo(t, -13); ctx.lineTo(t, 13); ctx.stroke(); }
      ctx.strokeStyle = '#3b2a1c'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(0, -13.5); ctx.lineTo(b.len, -13.5); ctx.moveTo(0, 13.5); ctx.lineTo(b.len, 13.5); ctx.stroke();
      ctx.fillStyle = '#3b2a1c';
      for (const t of [0, b.len / 2, b.len]) { ctx.fillRect(t - 2.5, -17, 5, 6); ctx.fillRect(t - 2.5, 11, 5, 6); }
      ctx.restore();
    }
  }

  // ---------- paths: breadth-first search on an 8 px grid, then straightened ----------
  function edgeOk(cx, cy, nx, ny) {   // a step between two grid cells must stay on land the whole way, not clip the tip of a river
    const ax = cx * G + G / 2, ay = cy * G + G / 2, bx = nx * G + G / 2, by = ny * G + G / 2;
    for (let k = 1; k < 8; k++) if (!walkable(ax + (bx - ax) * k / 8, ay + (by - ay) * k / 8)) return false;
    return true;
  }
  function nearestCell(x, y) {
    const gx0 = Math.min(gw - 1, Math.max(0, (x / G) | 0)), gy0 = Math.min(gh - 1, Math.max(0, (y / G) | 0));
    for (let r = 0; r < 14; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const gx = gx0 + dx, gy = gy0 + dy;
      if (gx >= 0 && gy >= 0 && gx < gw && gy < gh && gwalk[gy * gw + gx]) return gy * gw + gx;
    }
    return -1;
  }
  const lineClear = (a, b) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L), px = L ? -(b[1] - a[1]) / L * 3 : 0, py = L ? (b[0] - a[0]) / L * 3 : 0;
    for (let s = 1; s <= n; s++) {   // check a little to each side too, so straightened paths never clip a river bank
      const x = a[0] + (b[0] - a[0]) * s / n, y = a[1] + (b[1] - a[1]) * s / n;
      if (!walkable(x, y) || !walkable(x + px, y + py) || !walkable(x - px, y - py)) return false;
    }
    return true;
  };
  function findPath(sx, sy, tx, ty) {
    const s = nearestCell(sx, sy), t = nearestCell(tx, ty);
    if (s < 0 || t < 0) return null;
    const prev = new Int32Array(gw * gh).fill(-1), q = new Int32Array(gw * gh);
    let qh = 0, qt = 0; q[qt++] = s; prev[s] = s;
    const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    while (qh < qt) {
      const c = q[qh++]; if (c === t) break;
      const cx = c % gw, cy = (c / gw) | 0;
      for (const [dx, dy] of N8) {
        const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
        const n = ny * gw + nx; if (prev[n] >= 0 || !gwalk[n]) continue;
        if (dx && dy && (!gwalk[cy * gw + nx] || !gwalk[ny * gw + cx])) continue;
        if (!edgeOk(cx, cy, nx, ny)) continue;   // no stepping over a thin river
        prev[n] = c; q[qt++] = n;
      }
    }
    if (prev[t] < 0) return null;
    const cells = []; for (let c = t; c !== s; c = prev[c]) cells.push(c); cells.reverse();
    const pts = cells.map((c) => [(c % gw) * G + G / 2, ((c / gw) | 0) * G + G / 2]);
    if (walkable(tx, ty)) pts.push([tx, ty]);
    const out = []; let from = [sx, sy], i = 0;   // keep only the turns we need
    while (i < pts.length) {
      let j = pts.length - 1;
      while (j > i && !lineClear(from, pts[j])) j--;
      out.push(pts[j]); from = pts[j]; i = j + 1;
    }
    return out;
  }
  const reach = new Uint8Array(gw * gh);
  function flood(x, y) {
    const s = nearestCell(x, y); if (s < 0) return;
    const q = [s]; reach[s] = 1;
    while (q.length) {
      const c = q.pop(), cx = c % gw, cy = (c / gw) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
        const n = ny * gw + nx; if (!reach[n] && gwalk[n] && edgeOk(cx, cy, nx, ny)) { reach[n] = 1; q.push(n); }
      }
    }
  }
  const reachable = (x, y) => reach[Math.min(gh - 1, (y / G) | 0) * gw + Math.min(gw - 1, (x / G) | 0)] === 1;

  // ---------- labels and products ----------
  const pins = [];
  let start = [W * 0.1, H * 0.4];
  const LABEL_PX = () => Math.max(8.5, Math.min(17, fit * 28));
  const PIN = 98, DOC = 156;   // map units: how tall a product and Dr. V stand on the ground
  function placeThings() {
    const pinH = PIN, font = 26, boxes = regions.map(() => []);
    // how deep inside its land each spot is (distance to the nearest coast or river)
    const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]];
    const depth = (x, y, ri) => { let d = 0; for (let r = 16; r <= 240; r += 16) { if (!DIRS.every(([dx, dy]) => regionAtPx(x + dx * r, y + dy * r) === ri)) break; d = r; } return d; };
    let spots = cands.map((list, ri) => list.map((q) => [q[0], q[1], depth(q[0], q[1], ri)]).filter((q) => q[2] >= 16));
    // Dr. V starts in the middle of the first land, with open ground around him for his first discoveries
    const mid = regions[0]._c, roomy = spots[0].filter((q) => q[2] >= 96), goal = [mid[0] - 40, mid[1] + 60];
    if (roomy.length) start = roomy.reduce((b, q) => (Math.hypot(q[0] - goal[0], q[1] - goal[1]) < Math.hypot(b[0] - goal[0], b[1] - goal[1]) ? q : b)).slice(0, 2);
    flood(start[0], start[1]);
    spots = spots.map((list) => list.filter((q) => reachable(q[0], q[1])));
    regions.forEach((reg, ri) => {
      const lab = document.createElement('div');
      lab.className = 'rlabel';
      const words = reg.name.split(' '), cut = words.length > 2 ? Math.ceil(words.length / 2) : words.length;
      const lines = [words.slice(0, cut).join(' '), words.slice(cut).join(' ')].filter(Boolean);
      lab.innerHTML = `<small>${ri + 1}</small>${lines.map(esc).join('<br>')}`;
      const L = spots[ri].reduce((b, q) => { const s = Math.min(q[2], 130) - 0.35 * Math.hypot(q[0] - reg._c[0], q[1] - reg._c[1]) - (ri === 0 ? Math.max(0, 230 - Math.hypot(q[0] - start[0], q[1] - start[1])) * 2 : 0); return s > b[2] ? [q[0], q[1], s] : b; }, [reg._c[0], reg._c[1], -1e9]);
      lab.style.left = L[0] + 'px'; lab.style.top = L[1] + 'px';
      world.appendChild(lab);
      const hw = Math.max(...lines.map((l) => l.length)) * font * 0.41, hh = font * (lines.length * 0.6 + 0.8);
      boxes[ri].push([L[0] - hw, L[1] - hh, L[0] + hw, L[1] + hh]);
    });
    for (const b of bridges) for (const ri of [b.from, b.to]) boxes[ri].push([Math.min(b.ax, b.ax + b.ux * b.len), Math.min(b.ay, b.ay + b.uy * b.len), Math.max(b.ax, b.ax + b.ux * b.len), Math.max(b.ay, b.ay + b.uy * b.len)]);
    boxes[0].push([start[0] - pinH * 0.45, start[1] - DOC - 60, start[0] + pinH * 0.45, start[1]]);

    // Products share the whole land evenly: each one looks for the spot furthest from its neighbours, the label, the bridges
    // and the shore, and they keep trading places until nothing improves. The first discoveries stand in a ring around the start.
    const FIRST = window.HPM.first;
    const boxGap = (q, b) => { const l = q[0] - pinH * 0.45, r = q[0] + pinH * 0.45, t = q[1] - pinH, m = q[1] + 34; return Math.max(b[0] - r, l - b[2], b[1] - m, t - b[3]); };
    regions.forEach((reg, ri) => {
      const list = (spots[ri].length ? spots[ri] : cands[ri].map((q) => [q[0], q[1], 0])).map((q) => {
        const shore = Math.min(q[2], ...[[-0.4, -0.5], [0.4, -0.5], [0, -1]].map(([dx, dy]) => (regionAtPx(q[0] + dx * pinH, q[1] + dy * pinH) === ri ? 240 : 42)));   // the whole picture stays on its own land
        return { x: q[0], y: q[1], own: Math.min(shore * 2.2 + pinH * 0.35, ...boxes[ri].map((b) => boxGap(q, b) * 1.6 + pinH * 0.95)) };
      });
      const here = products.filter((p) => p.region === reg.id).sort((a, b) => (FIRST.indexOf(b.id) >= 0) - (FIRST.indexOf(a.id) >= 0)), at = [];
      const best = (k) => {
        const near = FIRST.includes(here[k].id); let top = null, ts = -1e9;
        for (const q of list) {
          let nd = pinH * 4;
          for (let j = 0; j < at.length; j++) if (j !== k && at[j]) nd = Math.min(nd, Math.hypot(at[j].x - q.x, (at[j].y - q.y) * 0.95));
          let s = Math.min(q.own, nd) + 0.35 * nd;
          if (near) s = Math.min(nd, pinH * 1.35) + 0.2 * q.own - 0.8 * Math.abs(Math.hypot(q.x - start[0], (q.y - start[1]) * 1.1) - 165) - 2 * Math.max(0, pinH * 0.95 - q.own);   // never on the land name, the shore or Dr. V
          if (s > ts) { ts = s; top = q; }
        }
        return top;
      };
      here.forEach((_, k) => { at[k] = best(k); });
      for (let pass = 0; pass < 12; pass++) here.forEach((_, k) => { at[k] = best(k) || at[k]; });
      here.forEach((p, k) => {
        const { x, y } = at[k], b = document.createElement('button');
        b.className = 'pin' + (found.has(p.id) ? ' seen' : '');
        b.dataset.win = p.win;
        b.setAttribute('aria-label', p.name);
        b.style.left = x + 'px'; b.style.top = y + 'px'; b.style.zIndex = y | 0;   // nearer things stand in front
        b.innerHTML = picture(p) + `<span class="nm">${esc(p.name)}</span><span class="tag">${esc(p.name)}</span>`;
        const pin = { p, el: b, x, y, ri };
        b.addEventListener('click', (e) => { e.stopPropagation(); goTo(pin); });
        world.appendChild(b);
        pins.push(pin);
      });
    });
  }

  // a soft pale clearing in the painting under every product, so trees and rocks never compete with it
  function clearings() {
    for (const { x, y } of pins) {
      const r = PIN * 0.72, g = ctx.createRadialGradient(x, y - PIN * 0.42, r * 0.3, x, y - PIN * 0.42, r);
      g.addColorStop(0, "rgba(250,246,230,.62)"); g.addColorStop(1, "rgba(250,246,230,0)"); ctx.fillStyle = g; ctx.fillRect(x - r, y - PIN * 0.42 - r, r * 2, r * 2);
    }
  }

  // ---------- living layer: glints on the water, gulls, cloud shadows ----------
  function initFx() {
    const fx = $('fx'), FS = 0.4, f = fx.getContext('2d'), R = rng(5);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    fx.width = W * FS; fx.height = H * FS;
    for (let y = 60; y < H - 60; y += 23) for (let x = 60; x < W - 60; x += 23) if (regionAtPx(x, y) < 0) sparks.push([x, y]);
    const sp = Array.from({ length: 36 }, () => { const [x, y] = sparks[Math.floor(R() * sparks.length)]; return { x: x + R() * 20, y: y + R() * 20, p: R() * 6.28, s: 0.5 + R() }; });
    let last = 0;
    (function frame(ms) {
      requestAnimationFrame(frame);
      if (ms - last < 48 || document.hidden) return;
      last = ms;
      const t = ms / 1000;
      f.setTransform(FS, 0, 0, FS, 0, 0); f.clearRect(0, 0, W, H); f.lineCap = 'round'; f.strokeStyle = '#fff'; f.lineWidth = 2;
      for (const s of sp) {
        const a = Math.pow(Math.max(0, Math.sin(t * s.s * 1.3 + s.p)), 5); if (a < 0.05) continue;
        f.globalAlpha = a * 0.7; f.beginPath(); f.moveTo(s.x - 5 * a, s.y); f.lineTo(s.x + 5 * a, s.y); f.stroke();
      }
      f.globalAlpha = 1;
    })(0);
  }

  // ---------- camera ----------
  const vp = $('viewport');
  let fit = 1, cur = d3.zoomIdentity, follow = true;
  const zoom = d3.zoom().on('zoom', (e) => {
    if (e.sourceEvent && e.sourceEvent.type !== 'wheel') follow = false;   // the person is looking around
    apply(e.transform);
  });
  let lastK = 0, vs = 1;
  function apply(t) {
    cur = t;
    world.style.transform = `translate(${t.x}px,${t.y}px) scale(${t.k})`;
    if (t.k === lastK) return;   // only moving: sizes stay, so 100 products need no restyling
    lastK = t.k;
    const z = t.k / fit;   // products, Dr. V and labels grow only gently as you zoom in
    // products and Dr. V stand on the ground at one true size, so they grow as you come closer; very close up they stop growing
    const cap = Math.min(1, (small() ? 120 : 170) / (PIN * t.k)) ** 0.8;
    world.style.setProperty("--ps", (PIN / 84) * cap);
    world.style.setProperty("--vs", (vs = (DOC / 80) * cap));
    world.style.setProperty("--ls", (LABEL_PX() / 30) * Math.pow(z, 0.35) / t.k);
    document.body.classList.toggle("zoomed", z > 1.25);   // zoomed in: the header shrinks and the chart steps aside
  }
  // space kept clear on the left for the chart, so it sits on the water and never on the island
  const reserve = () => { const c = $('chart'); return !small() && c && !c.classList.contains('min') ? c.offsetWidth + 20 : 0; };
  // space kept clear at the top for the title, buttons and hint, so none of it lies on the island
  let TOP = null;   // measured with the full header showing, so zooming in (which shrinks it) never moves the overview
  const topRes = () => { if (TOP !== null && document.body.classList.contains('zoomed')) return TOP; let b = $('hud').getBoundingClientRect().bottom; const h = $('hint'); if (h && h.offsetParent !== null) b = Math.max(b, h.getBoundingClientRect().bottom); return (TOP = b + 14); };
  let BB = null;   // the island's bounding box, known once the map is read
  const area = () => { const l = reserve(), t = topRes(), r = small() ? 8 : 86; return [l, t, innerWidth - l - r, innerHeight - t - 14]; };
  function measure() {
    const bb = BB || [0, 0, W, H], [, , aw, ah] = area();
    fit = Math.min(aw / (bb[2] - bb[0]), ah / (bb[3] - bb[1]));
    zoom.scaleExtent([fit * 0.8, fit * 6]).translateExtent([[-W * 0.1, -H * 0.1], [W * 1.1, H * 1.1]]);
  }
  const overview = () => { const bb = BB || [0, 0, W, H], [l, t, aw, ah] = area(); return d3.zoomIdentity.translate(l + aw / 2 - (bb[0] + bb[2]) / 2 * fit, t + ah / 2 - (bb[1] + bb[3]) / 2 * fit).scale(fit); };
  function focusPoint() {   // where on screen Dr. V should sit
    if (small()) return [innerWidth / 2, $('card').classList.contains('open') ? innerHeight * 0.24 : innerHeight * (storyEl.classList.contains('show') ? 0.4 : 0.55)];
    const left = $('journal').classList.contains('open') ? 430 : reserve(), right = $('card').classList.contains('open') ? 440 : 0;
    return [left + (innerWidth - left - right) / 2, innerHeight * (storyEl.classList.contains('show') ? 0.4 : 0.55)];   // higher while his words are on screen
  }
  // the part of the screen not covered by the journal, chart, card or header: [left, right, top, bottom]
  function openArea() {
    const cardOpen = $('card').classList.contains('open');
    if (small()) return [0, innerWidth, 110, cardOpen ? innerHeight * 0.3 : innerHeight - 40];
    return [$('journal').classList.contains('open') ? 430 : reserve(), innerWidth - (cardOpen ? 440 : 0), 80, innerHeight - 60];
  }
  // centre on a spot, but stop at the island's edge so the screen is never half empty sea
  const onScreenAt = (x, y, k) => {
    const [fx, fy] = focusPoint(), [l, r, t, b] = openArea(), bb = BB || [0, 0, W, H], pad = 28;
    const keep = (want, lo, hi) => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, want)));
    const tx = keep(fx - x * k, r - pad - bb[2] * k, l + pad - bb[0] * k), ty = keep(fy - y * k, b - pad - bb[3] * k, t + pad - bb[1] * k);
    return d3.zoomIdentity.translate(tx, ty).scale(k);
  };
  measure();
  d3.select(vp).call(zoom).on('dblclick.zoom', null).call(zoom.transform, overview());
  addEventListener('resize', () => { measure(); lastK = 0; apply(cur); });
  const zt = (ms = 450) => d3.select(vp).transition().duration(ms);
  $('zin').onclick = () => zt().call(zoom.scaleBy, 1.6);
  $('zout').onclick = () => zt().call(zoom.scaleBy, 1 / 1.6);
  if ($('zreset')) $('zreset').onclick = () => { follow = false; zt(700).call(zoom.transform, overview()); };

  // ---------- Dr. V: 13 rendered frames (standing, then 12 steps of a walk), so his legs and arms really swing ----------
  const SW_ = 162, SH_ = 360;
  const drawDrV = (c, f) => { c.clearRect(0, 0, SW_, SH_); if (DRV.naturalWidth) c.drawImage(DRV, (f == null ? 0 : f + 1) * SW_, 0, SW_, SH_, 0, 0, SW_, SH_); };
  const V = { x: 0, y: 0, path: null, pin: null, region: -1, el: null, cv: null, speed: 0, phase: 0, frame: -1 };
  const keys = new Set();
  let playing = false;
  function placeDrV() {
    V.el = document.createElement('div'); V.el.id = 'drv'; V.el.style.opacity = 0;
    V.cv = document.createElement('canvas'); V.cv.width = SW_; V.cv.height = SH_;
    V.el.appendChild(V.cv); world.appendChild(V.el);
    drawDrV(V.cv.getContext('2d'), null);
    V.x = start[0]; V.y = start[1];
    moveEl();
  }
  function moveEl() { V.el.style.left = V.x + 'px'; V.el.style.top = V.y + 'px'; V.el.style.zIndex = (V.y | 0) + 1; }
  const target = $('target');

  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeCard(); closeJournal(); return; }
    if (!playing || $('story').classList.contains('show')) return;
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd', 'shift'].includes(k)) {
      keys.add(k); if (k.startsWith('arrow')) e.preventDefault();
      if (k !== 'shift' && !e.repeat) { V.path = null; V.pin = null; V.assist = false; target.style.display = 'none'; }   // a held key repeats: that must not cancel a bridge crossing
      follow = true;
    }
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => keys.clear());

  function walkTo(x, y, pin) {
    const p = findPath(V.x, V.y, x, y);
    if (!p) { toast('Dr. V can’t get there. Try a spot on land.'); return false; }
    V.path = p; V.pin = pin || null; V.re = 0; follow = true;
    const end = p[p.length - 1];
    target.style.left = end[0] + 'px'; target.style.top = end[1] + 'px'; target.style.display = 'block';
    return true;
  }
  vp.addEventListener('click', (e) => {
    if (!playing || $('story').classList.contains('show')) return;
    const [x, y] = cur.invert([e.clientX, e.clientY]);
    if (regionAtPx(x, y) === -1 && !onBridge(x, y)) { toast('Dr. V can’t swim! Pick a spot on land.'); return; }
    walkTo(x, y, null);
  });
  function goTo(pin) {
    if (!playing) return;
    follow = true;
    if (Math.hypot(pin.x - V.x, pin.y - V.y) < 50) { visit(pin); openCard(pin); return; }
    const side = [-74, 74, -44, 44, 0].find((d) => reachable(pin.x + d, pin.y + 4) && regionAtPx(pin.x + d, pin.y + 4) === pin.ri) || 0;   // stand beside it, not on top of it
    walkTo(pin.x + side, pin.y + 4, pin);
  }

  // arrow keys into a river: find the nearest bridge in that direction and walk Dr. V across it
  function bridgeAssist(ux, uy) {
    let best = null, bd = 1e9;
    for (const b of bridges) {
      const e0 = [b.ax, b.ay], e1 = [b.ax + b.ux * b.len, b.ay + b.uy * b.len];
      for (const [near, far, sx, sy] of [[e0, e1, b.ux, b.uy], [e1, e0, -b.ux, -b.uy]]) {
        const d = Math.hypot(near[0] - V.x, near[1] - V.y);
        if (d > 220 || sx * ux + sy * uy < 0.2) continue;
        if (d < bd) { bd = d; best = [far[0] + sx * 26, far[1] + sy * 26]; }
      }
    }
    if (!best) return false;
    const p = findPath(V.x, V.y, best[0], best[1]);
    if (!p) return false;
    V.path = p; V.pin = null; V.assist = true; V.re = 0;
    return true;
  }

  const WALK = 190, RUN = 380;
  let lastT = 0, nearT = 0;
  function tick(ms) {
    requestAnimationFrame(tick);
    const dt = Math.min(0.05, (ms - lastT) / 1000 || 0); lastT = ms;
    if (!playing) return;
    let dx = 0, dy = 0;
    if (keys.has('arrowleft') || keys.has('a')) dx -= 1;
    if (keys.has('arrowright') || keys.has('d')) dx += 1;
    if (keys.has('arrowup') || keys.has('w')) dy -= 1;
    if (keys.has('arrowdown') || keys.has('s')) dy += 1;
    if (V.assist && V.path) { dx = 0; dy = 0; }                  // crossing a bridge for you: the keys wait until he is over
    if (!dx && !dy && V.path) {
      const [px, py] = V.path[0], d = Math.hypot(px - V.x, py - V.y);
      if (d < 3) { V.path.shift(); if (!V.path.length) arrive(); }
      else { dx = (px - V.x) / d; dy = (py - V.y) / d; }
    }
    const want = dx || dy ? (keys.has('shift') ? RUN : WALK) : 0;
    V.speed += (want - V.speed) * Math.min(1, dt * 9);            // ease in and out instead of snapping
    if (V.speed < 4 && !want) V.speed = 0;
    let moved = 0;
    if ((dx || dy) && V.speed > 0) {
      const len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
      let left = V.speed * dt;
      if (V.path) { const [px, py] = V.path[0]; left = Math.min(left, Math.hypot(px - V.x, py - V.y)); }
      while (left > 0) {                                           // small sub-steps, so he never hops a river
        const st = Math.min(3, left); left -= st;
        const nx = V.x + ux * st, ny = V.y + uy * st;
        if (walkable(nx, ny)) { V.x = nx; V.y = ny; moved += st; }
        else if (walkable(nx, V.y)) { V.x = nx; moved += Math.abs(ux * st); }
        else if (walkable(V.x, ny)) { V.y = ny; moved += Math.abs(uy * st); }
        else {                                                     // blocked: find a fresh route once, then give up
          if (V.path && !V.re) { V.re = 1; const end = V.path[V.path.length - 1], p = findPath(V.x, V.y, end[0], end[1]); if (p) { V.path = p; break; } }
          if (V.path) arrive();
          else if (bridgeAssist(ux, uy)) break;                      // walked into a river with the keys: head for the nearest bridge that way
          break;
        }
      }
      if (Math.abs(ux) > 0.15) V.el.classList.toggle('left', ux < 0);
    }
    if (moved > 0) {
      const strideWorld = Math.max(10, vs * 80 * 0.42);
      V.phase = (V.phase + moved / strideWorld * Math.PI) % (Math.PI * 2);
      const f = Math.round(V.phase / (Math.PI * 2) * 12) % 12;
      if (f !== V.frame) { V.frame = f; drawDrV(V.cv.getContext('2d'), f); }
      moveEl();
      // near a product: light up its name under it; the field notes open only when the person clicks
      let near = null, nd = 70;
      for (const pin of pins) { const d = Math.hypot(pin.x - V.x, pin.y - V.y); if (d < nd) { nd = d; near = pin; } }
      if (near !== V.near) { if (V.near) V.near.el.classList.remove("near"); if (near) near.el.classList.add("near"); V.near = near; }
      const r = regionAtPx(V.x, V.y);
      if (r >= 0 && r !== V.region) { V.region = r; chapterBanner(r); }
      if (ms - nearT > 250) { nearT = ms; updateChart(); }
    } else if (V.frame !== -1) { V.frame = -1; V.phase = 0; drawDrV(V.cv.getContext('2d'), null); }
    if (follow && (moved > 0 || V.path)) {
      const wantT = onScreenAt(V.x, V.y - 30, cur.k);
      const nx = cur.x + (wantT.x - cur.x) * 0.1, ny = cur.y + (wantT.y - cur.y) * 0.1;
      d3.select(vp).call(zoom.transform, d3.zoomIdentity.translate(nx, ny).scale(cur.k));
    }
  }
  function arrive() {
    const pin = V.pin;
    V.path = null; V.pin = null; V.assist = false; target.style.display = 'none';
    if (pin) { visit(pin); openCard(pin); }
  }

  // ---------- visits, banners, toasts ----------
  function visit(pin) {
    const { p, el } = pin;
    if (found.has(p.id)) return;
    found.add(p.id); save();
    el.classList.add('seen');
    toast(`Field notes added: ${esc(p.name)} · ${found.size}/${products.length} visited`);
    updateCount(); updateChart();
    if (found.size === products.length) setTimeout(() => story(['That’s every land on the map, from the bathroom shelf to the open road. The products that last solve a real need, earn trust, and give people a story to pass on.'], null, 'End of the journey'), 900);
  }
  function updateCount() { $('count').textContent = found.size; $('total').textContent = products.length; if ($('journal').classList.contains('open')) renderJournal(); }
  let toastT;
  function toast(html) { const t = $('toast'); t.innerHTML = html; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600); }
  let bannerT;
  function chapterBanner(ri) {
    const b = $('banner'), reg = regions[ri];
    const have = pins.filter((q) => q.ri === ri && found.has(q.p.id)).length, all = pins.filter((q) => q.ri === ri).length;
    b.querySelector('.ch').textContent = `Land ${ri + 1} of ${regions.length} · ${have}/${all} visited`;
    b.querySelector('.nm').textContent = reg.name;
    b.querySelector('.intro').textContent = reg.intro;
    b.classList.add('show'); clearTimeout(bannerT); bannerT = setTimeout(() => b.classList.remove('show'), 7000);
    if (window.HPM_VOICE && !storyEl.classList.contains('show')) window.HPM_VOICE.say(reg.thought || '', null, `land-${reg.id}`);   // his own point of view as he enters a land
  }

  // ---------- the chart on the water: need or want, every day or now and then ----------
  const chart = $('chart');
  const CW = 200, PAD = 22, FMAX = Math.max(...products.map((p) => p.freq || 0), 0.01);
  function buildChart() {
    const pos = (p) => {   // tiny fixed offsets so products with the same scores don't sit on top of each other
      const h = [...p.id].reduce((a, ch) => a * 31 + ch.charCodeAt(0) >>> 0, 7);
      return [PAD + p.need * (CW - 2 * PAD) + ((h % 11) - 5), PAD + Math.min(1, (p.freq || 0) / FMAX) * (CW - 2 * PAD) + (((h >> 4) % 11) - 5)];
    };
    chart.innerHTML = `
      <button class="cx" aria-label="Hide the chart">–</button><div class="ct">Need or want?</div>
      <svg viewBox="0 0 ${CW} ${CW}" role="img" aria-label="Every product placed by need versus want and by how often it is used">
        <line x1="${CW / 2}" y1="16" x2="${CW / 2}" y2="${CW - 16}" class="ax"/><line x1="16" y1="${CW / 2}" x2="${CW - 16}" y2="${CW / 2}" class="ax"/>
        <text x="${CW / 2}" y="11" class="al">Every day</text><text x="${CW / 2}" y="${CW - 3}" class="al">Now and then</text>
        <text x="18" y="${CW / 2 - 5}" class="al" text-anchor="start">Need</text><text x="${CW - 18}" y="${CW / 2 - 5}" class="al" text-anchor="end">Want</text>
        ${products.map((p) => { const [x, y] = pos(p); return `<circle data-id="${p.id}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.6" fill="${regions[regionIndex[p.region]].color}"/>`; }).join('')}
        <rect id="chartSel" width="16" height="16" rx="2" fill="none" stroke="#e5398b" stroke-width="2" style="display:none"/>
      </svg>
      <div class="cn" id="chartName"></div>`;
    chart.querySelectorAll('circle').forEach((c) => c.addEventListener('click', () => { const pin = pins.find((q) => q.p.id === c.dataset.id); if (pin) goTo(pin); }));
    chart._pos = pos;
    const setMin = (m) => { chart.classList.toggle('min', m); chart.querySelector('.cx').textContent = m ? '+' : '–'; chart.querySelector('.cx').setAttribute('aria-label', m ? 'Show the chart' : 'Hide the chart'); localStorage.setItem('hpm.chart', m ? 'min' : ''); measure(); if (!playing) d3.select(vp).call(zoom.transform, overview()); };
    setMin(localStorage.getItem('hpm.chart') === 'min');
    chart.querySelector('.cx').onclick = () => setMin(!chart.classList.contains('min'));
  }
  let chartFocus = null;
  function updateChart(force) {
    if (!chart._pos) return;
    chart.querySelectorAll('circle').forEach((c) => c.classList.toggle('seen', found.has(c.dataset.id)));
    let pin = force || (openPin || null);
    if (!pin) { let bd = 1e9; for (const q of pins) { const d = Math.hypot(q.x - V.x, q.y - V.y); if (d < bd) { bd = d; pin = q; } } }
    if (!pin || pin === chartFocus) return;
    chartFocus = pin;
    const [x, y] = chart._pos(pin.p), sel = $('chartSel');
    sel.setAttribute('x', x - 8); sel.setAttribute('y', y - 8); sel.style.display = '';
    $('chartName').textContent = (found.has(pin.p.id) ? '' : 'Nearest: ') + pin.p.name;
  }

  // ---------- story bubbles ----------
  const storyEl = $('story');
  { const av = document.createElement('canvas'); av.id = 'avc'; av.width = SW_; av.height = SH_; drawDrV(av.getContext('2d'), null); storyEl.querySelector('.av').appendChild(av); }
  function story(lines, done, who, speakN = lines.length, key = "intro", first = 1, go = "Let’s go") {   // only the first speakN lines are read aloud: his story, not the instructions
    let i = 0;
    storyEl.querySelector('.who').textContent = who || 'Dr. V';
    const show = () => { storyEl.querySelector('.say').textContent = lines[i]; storyEl.querySelector('.next').textContent = i < lines.length - 1 ? 'Next' : go; if (window.HPM_VOICE) { if (i < speakN) window.HPM_VOICE.say(lines[i], null, `${key}-${i + first}`); else window.HPM_VOICE.stop(); } };
    const end = () => { storyEl.classList.remove('show'); window.HPM_VOICE && window.HPM_VOICE.stop(); done && done(); };
    storyEl.querySelector('.next').onclick = () => (++i < lines.length ? show() : end());
    storyEl.querySelector('.skip').onclick = end;
    storyEl.querySelector('.skip').style.display = lines.length > 1 ? '' : 'none';
    storyEl.classList.add('show'); show();   // open the box first, so the caption knows the words are already on screen
    if (V.el.style.opacity === '1') zt(600).call(zoom.transform, onScreenAt(V.x, V.y - 30, cur.k));
    storyEl.querySelector('.next').focus();
  }

  // ---------- card ----------
  // one need, two answers: both products side by side, the one on this card marked
  const two = (p) => { const w = window.HPM.world[p.id]; if (!w) return ""; return `<div class="two"><h4>${esc(w.q)}</h4><div>${w.a.map(([id, t, s]) => `<figure class="${id === p.id ? "me" : ""}">${picture(products.find((x) => x.id === id))}<figcaption><b>${esc(t)}</b>${esc(s)}</figcaption></figure>`).join("")}</div></div>`; };
  const card = $('card');
  let openPin = null;
  function openCard(pin) {
    const { p, el } = pin, reg = regions[pin.ri];
    if (openPin) openPin.el.classList.remove('on');
    openPin = pin; el.classList.add('on');
    const st = p.stats;
    const when = p.since ? `since ${p.since} · ${new Date().getFullYear() - p.since} years on the shelf` : 'no single launch year';
    const cell = (k, v) => (v ? `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>` : '');
    card.innerHTML = `
      <button class="x" aria-label="Close">×</button>
      <span class="region"><i style="background:${reg.color}"></i>${esc(reg.name)}</span>
      <div class="hero">${picture(p)}<h2>${esc(p.name)}</h2></div>
      <p class="by">${esc(p.brand)} · ${when}</p>
      <p class="one">${esc(p.one)}</p>
      ${window.HPM.uses[p.id] ? `<p class="use"><b>What it’s for</b>${esc(window.HPM.uses[p.id])}</p>` : ""}
      ${two(p)}
      <p class="wintag">Why it won: <b>${esc(p.win)}</b> · ${esc(winTypes[p.win])}</p>
      <h4>The marketing move</h4>
      <p class="move">${esc(p.move)}</p>
      <dl>${cell('Sales', st.sales)}${cell('Staying power', st.staying)}${cell('Money', st.profit)}${cell('Why people love it', st.love)}</dl>
      <h4>Dr. V’s lesson</h4>
      <p class="lesson">${esc(p.lesson)}</p>
      <ul class="src">${p.sources.map((s) => `<li>Source: <a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a></li>`).join('')}</ul>
      ${p.verified ? '' : '<p class="check">Field notes are first-pass figures, still being checked against the sources.</p>'}`;
    card.querySelector('.x').onclick = closeCard;
    card.classList.add('open'); card.setAttribute('aria-hidden', 'false');
    window.HPM_VOICE && window.HPM_VOICE.say(`My take on ${p.name}: ${p.lesson}`, null, `take-${p.id}`);   // his lesson from this product, not the facts on the card
    if (small()) $('banner').classList.remove('show');
    if (playing && follow) zt(500).call(zoom.transform, onScreenAt(V.x, V.y - 30, cur.k));   // slide him and the product into the part of the map the card leaves free
    card.scrollTop = 0;
    updateChart(pin);
  }
  function closeCard() {
    window.HPM_VOICE && window.HPM_VOICE.stop();
    card.classList.remove('open'); card.setAttribute('aria-hidden', 'true');
    const was = openPin && openPin.p.id;
    if (openPin) { openPin.el.classList.remove('on'); openPin = null; }
    if (playing && follow) zt(500).call(zoom.transform, onScreenAt(V.x, V.y - 30, cur.k));   // bring Dr. V back to the middle
    if (guide >= 0 && was === FIND[guide]) { guide++; setTimeout(discover, 700); }
  }

  // ---------- field journal ----------
  const journal = $('journal');
  function renderJournal() {
    const pct = Math.round(100 * found.size / products.length);
    journal.innerHTML = `
      <button class="x" aria-label="Close">×</button>
      <h2>Field Journal</h2>
      <p class="sub">Dr. V has visited ${found.size} of ${products.length} products across ${regions.length} lands, one for each product category. Pick any product to walk there.</p>
      <div class="bar"><i style="width:${pct}%"></i></div>
      ${regions.map((reg, ri) => {
        const list = pins.filter((q) => q.ri === ri), have = list.filter((q) => found.has(q.p.id)).length;
        return `<div class="chap"><h3><span class="dot" style="background:${reg.color}"></span>${ri + 1}. ${esc(reg.name)}<span class="c">${have}/${list.length}</span></h3>
          <div class="items">${list.map((q) => `<button class="${found.has(q.p.id) ? 'seen' : ''}" data-id="${q.p.id}">${esc(q.p.name)}</button>`).join('')}</div></div>`;
      }).join('')}
      <div class="about">
        <h3>About this research</h3>
        <p>The map is split into eleven lands, one for each kind of product, from the bathroom shelf to the open road. They are laid out in the order of an ordinary day. Each card shows what made the product win and the marketing that kept it on shelves.</p>
        <p>Each product is tagged with the one main reason it won: Trust, Ease, Design, Community, Innovation or Reach. The chart on the water places every product by need versus want and by how often it is used. Those positions are first-pass judgements, not measured data.</p>
        <p>Figures come from public sources such as company reports and Wikipedia, and are being checked one by one. Where a company does not publish a number, the card says so.</p>
        <p><b>Vinayak’s notes:</b> personal learnings are coming in the next chapter of this project.</p>
        <button class="reset">Start the journey again (forget my visits)</button>
      </div>`;
    journal.querySelector('.x').onclick = closeJournal;
    journal.querySelectorAll('.items button').forEach((b) => (b.onclick = () => {
      const pin = pins.find((q) => q.p.id === b.dataset.id);
      if (small()) closeJournal();
      goTo(pin);
    }));
    journal.querySelector('.reset').onclick = () => { if (confirm('Forget all visits and start again?')) { localStorage.removeItem(KEY); localStorage.removeItem('hpm.intro'); location.reload(); } };
  }
  function openJournal() { renderJournal(); journal.classList.add('open'); journal.setAttribute('aria-hidden', 'false'); }
  function closeJournal() { journal.classList.remove('open'); journal.setAttribute('aria-hidden', 'true'); }
  $('journalBtn').onclick = () => (journal.classList.contains('open') ? closeJournal() : openJournal());

  // ---------- music: off until the person turns it on; the choice is remembered ----------
  const musicBtn = $('musicBtn');
  const showMusic = () => { const m = window.HPM_MUSIC && window.HPM_MUSIC.on; musicBtn.setAttribute('aria-pressed', !!m); musicBtn.querySelector('.lb').textContent = m ? 'Music on' : 'Music off'; };
  musicBtn.onclick = () => { if (!window.HPM_MUSIC) return; window.HPM_MUSIC.toggle(); localStorage.setItem('hpm.music', window.HPM_MUSIC.on ? 'on' : 'off'); showMusic(); };
  // browsers only allow sound after the visitor's first click or key press: start the music then, unless they turned it off before
  const autoMusic = (e) => {
    if (e.target && e.target.closest && e.target.closest('#musicBtn')) return;
    removeEventListener('pointerdown', autoMusic, true); removeEventListener('keydown', autoMusic, true);
    if (localStorage.getItem('hpm.music') !== 'off' && window.HPM_MUSIC && !window.HPM_MUSIC.on) { window.HPM_MUSIC.start(); showMusic(); }
  };
  addEventListener('pointerdown', autoMusic, true); addEventListener('keydown', autoMusic, true);

  // ---------- voice: on by default, remembered; hidden where the browser cannot speak ----------
  const voiceBtn = $('voiceBtn');
  const showVoice = () => { const v = window.HPM_VOICE && window.HPM_VOICE.on; voiceBtn.setAttribute('aria-pressed', !!v); voiceBtn.querySelector('.lb').textContent = v ? 'Voice on' : 'Voice off'; };
  if (!window.HPM_VOICE || !window.HPM_VOICE.available) voiceBtn.style.display = 'none';
  voiceBtn.onclick = () => { window.HPM_VOICE.set(!window.HPM_VOICE.on); showVoice(); };
  showVoice();

  $('nextBtn').onclick = () => {
    if (!playing) return;
    const left = pins.filter((q) => !found.has(q.p.id));
    if (!left.length) { toast('Dr. V has visited every product.'); return; }
    const chapter = Math.min(...left.map((q) => q.ri));
    const near = left.filter((q) => q.ri === chapter).sort((a, b) => Math.hypot(a.x - V.x, a.y - V.y) - Math.hypot(b.x - V.x, b.y - V.y))[0];
    toast(`Next stop: ${esc(regions[chapter].name)}`);
    goTo(near);
  };

  updateCount();

  // ---------- start ----------
  const startBtn = $('start'), loading = $('loading'), t0 = performance.now();
  paint().then(() => {
    regions.forEach((reg, ri) => { const c = cent[ri]; reg._c = c[2] ? [c[0] / c[2], c[1] / c[2]] : [W / 2, H / 2]; });
    { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let y = 0; y < H; y += 8) for (let x = 0; x < W; x += 8) if (regionAtPx(x, y) !== -1) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      if (x1 > x0) { BB = [x0 - 24, y0 - 30, x1 + 24, y1 + 16]; measure(); d3.select(vp).call(zoom.transform, overview()); } }   // frame the island itself, not the whole sea
    // a clean atlas: land, water, bridges and products only
    drawDrV(document.getElementById('avc').getContext('2d'), null);
    buildBridges(); placeThings(); clearings(); drawBridges(); initFx(); placeDrV(); buildChart(); updateChart();
    console.info(`map ready in ${Math.round(performance.now() - t0)} ms, ${bridges.length} bridges`);
    loading.textContent = found.size ? 'Continue the journey →' : 'Start the journey →';
    startBtn.disabled = false;
    startBtn.onclick = begin;
    requestAnimationFrame(tick);
  });

  // his first discoveries: he spots each thing, walks to it, and shows what it is for
  const FIND = window.HPM.first, SAY = [
    'Okay, look right here! The first thing your hand reaches for every single morning. Toothpaste. Come on, let’s see how it got there.',
    'Paste is nothing without its partner. This little nylon brush changed how the whole world cleans its teeth.',
    'Now this one is fun. One job, two answers! In India, and across much of Asia, people wash with water. This jet spray is how.',
    'But in America, almost everyone reaches for paper. Same need, different habit. And that is the big lesson: habit picks the winner.'];
  let guide = -1;
  function discover() {
    pins.forEach((q) => q.el.classList.remove('find'));
    if (guide >= FIND.length) { guide = -1; localStorage.setItem('hpm.first', '1'); toast('The island is yours now. Walk anywhere, or press “Next stop”.'); return; }
    const pin = pins.find((q) => q.p.id === FIND[guide]);
    pin.el.classList.add('find'); follow = true; $('toast').classList.remove('show');
    story([SAY[guide]], () => { if (guide >= 0) goTo(pin); }, `Discovery ${guide + 1} of ${FIND.length}`, 1, 'find', guide + 1, 'Take a look');
    const s = storyEl.querySelector('.skip'); s.style.display = ''; s.textContent = 'Explore on my own';
    s.onclick = () => { guide = -1; localStorage.setItem('hpm.first', '1'); storyEl.classList.remove('show'); pin.el.classList.remove('find'); s.textContent = 'Skip'; window.HPM_VOICE && window.HPM_VOICE.stop(); };
  }
  function begin() {
    $('title').classList.add('gone');
    const k = small() ? Math.max(fit * 1.3, 64 / PIN) : fit;   // the whole map stays in view; a phone comes closer
    d3.select(vp).transition().duration(1400).call(zoom.transform, onScreenAt(V.x, V.y - 40, k));
    setTimeout(() => {
      V.el.style.transition = 'opacity .6s'; V.el.style.opacity = 1;
      const tap = small() ? 'Tap anywhere on land to walk me there' : 'Walk me with the arrow keys or WASD (hold Shift to run), or click anywhere on land';
      const intro = [
        'Hello, I’m Dr. V, a product doctor. Most doctors study what makes people sick. I study what keeps products healthy.',
        'For years I have asked one question: why do some products stay on our shelves for generations, while others vanish? This map is my answer, one land for each part of an ordinary day, from the bathroom shelf to the open road.',
        'Bridges lead from one land to the next. When I stand next to a product, its name lights up. Click it and I’ll open my field notes.',
        `${tap}. Not sure where to go? Press “Next stop”.`
      ];
      const go = () => { playing = true; localStorage.setItem('hpm.intro', '1'); follow = true; const rr = regionAtPx(V.x, V.y); if (rr >= 0) { V.region = rr; if (localStorage.getItem('hpm.first')) chapterBanner(rr); else { guide = 0; discover(); } } };
      if (localStorage.getItem('hpm.intro')) { go(); toast(`Welcome back · ${found.size}/${products.length} visited`); }
      else story(intro, go, 'Dr. V', 2);
    }, 1500);
  }

  window.HPM_DEBUG = { pins, V, regions, found, walkable, bridges, findPath, regionAtPx, W, H, bridgeAssist };
})();
