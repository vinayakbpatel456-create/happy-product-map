// The Happy Product Map: Vinayak's journey through the products that shaped him, walked by Dr. V, the product doctor.
// Paints the planet in parallel workers, builds bridges between chapters, places the products, and runs the walking,
// field notes, journal, chart and story.
(function () {
  const { regions, products, winTypes } = window.HPM;
  const { productSVG } = window.HPM_DOODLES;
  const ART = { src: 'img/island.png', w: 1536, h: 1024 }, SC = 1.75;   // the painted island, shown 1.75x its pixel size
  const W = Math.round(ART.w * SC), H = Math.round(ART.h * SC), MS = 4, maskW = Math.ceil(W / MS);
  const RC = regions.map((r) => [1, 3, 5].map((k) => parseInt(r.color.slice(k, k + 2), 16)));
  const mask = new Uint8Array(maskW * Math.ceil(H / MS));
  const $ = (id) => document.getElementById(id);
  const small = () => innerWidth <= 700;
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const rgb = (c) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
  const regionIndex = Object.fromEntries(regions.map((r, i) => [r.id, i]));

  const world = $('world'), canvas = $('map'), ctx = canvas.getContext('2d');
  world.style.width = W + 'px'; world.style.height = H + 'px';
  canvas.width = W; canvas.height = H;

  // ---------- saved progress ----------
  const KEY = 'hpm.journey.v1';
  const found = new Set(JSON.parse(localStorage.getItem(KEY) || '[]'));
  const save = () => localStorage.setItem(KEY, JSON.stringify([...found]));

  // ---------- the painted map ----------
  // The island is a hand-painted image. Its sea, rivers and lands are read from its colours, so walking, bridges
  // and products fit the painting: blue = water; water between two different lands = a river; the rest of the
  // water = sea. Each large dry area is one land, matched to the category whose `at` point is nearest.
  const cands = regions.map(() => []), trees = [], waves = [], sparks = [], cent = regions.map(() => [0, 0, 0]);
  function paint(onProgress) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onerror = () => { loading.textContent = 'The map image could not be loaded'; };
      img.onload = () => {
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, W, H);
        onProgress(0.5);
        const mw = maskW, mh = Math.ceil(H / MS), N = mw * mh;
        const oc = document.createElement('canvas'); oc.width = mw; oc.height = mh;
        const o = oc.getContext('2d', { willReadFrequently: true }); o.imageSmoothingQuality = 'high';
        o.drawImage(img, 0, 0, mw, mh);
        const px = o.getImageData(0, 0, mw, mh).data;
        const dry = new Uint8Array(N);
        for (let i = 0; i < N; i++) { const r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2]; dry[i] = b - r > 45 && b >= g - 18 ? 0 : 1; }
        { let r = 0, g = 0, b = 0, n = 0; for (let x = 0; x < mw; x += 4) for (const y of [1, mh - 2]) { const i = (y * mw + x) * 4; r += px[i]; g += px[i + 1]; b += px[i + 2]; n++; }
          document.documentElement.style.setProperty('--ocean', `rgb(${r / n | 0},${g / n | 0},${b / n | 0})`); }   // the page continues the painted sea
        // shrink the land a little so a sandbar at a river junction never joins two lands, find the separate lands, then grow them back
        const E = 5, core = new Uint8Array(N);   // 5 cells: also closes the spots where the painter let a river fade out
        for (let y = E; y < mh - E; y++) for (let x = E; x < mw - E; x++) {
          let ok = dry[y * mw + x]; for (let dy = -E; ok && dy <= E; dy++) for (let dx = -E; dx <= E; dx++) if (!dry[(y + dy) * mw + x + dx]) { ok = 0; break; }
          core[y * mw + x] = ok;
        }
        const lab = new Int16Array(N).fill(-1), comps = [];
        for (let s = 0; s < N; s++) {
          if (!core[s] || lab[s] >= 0) continue;
          const id = comps.length, st = [s]; let n = 0, sx = 0, sy = 0; lab[s] = id;
          while (st.length) {
            const c = st.pop(), cx = c % mw, cy = (c / mw) | 0; n++; sx += cx; sy += cy;
            for (const nb of [c - 1, c + 1, c - mw, c + mw]) if (nb >= 0 && nb < N && core[nb] && lab[nb] < 0) { lab[nb] = id; st.push(nb); }
          }
          comps.push({ n, fx: sx / n / mw, fy: sy / n / mh });
        }
        const big = Math.max(...comps.map((c) => c.n));
        const keep = comps.map((c, i) => [c, i]).filter(([c]) => c.n > big * 0.12);   // islets stay scenery
        // each land goes to the category whose place on the painting is nearest
        const toReg = new Int16Array(comps.length).fill(-1), pairs = [];
        keep.forEach(([c, ci]) => regions.forEach((r, ri) => pairs.push([Math.hypot(c.fx - r.at[0], c.fy - r.at[1]), ci, ri])));
        pairs.sort((a, b) => a[0] - b[0]);
        const usedR = new Set();
        for (const [, ci, ri] of pairs) if (toReg[ci] < 0 && !usedR.has(ri)) { toReg[ci] = ri; usedR.add(ri); }
        if (keep.length !== regions.length) console.warn(`the painting has ${keep.length} lands for ${regions.length} categories`);
        let front = [];
        for (let i = 0; i < N; i++) { lab[i] = lab[i] >= 0 ? toReg[lab[i]] : -1; if (lab[i] >= 0) front.push(i); }
        for (let step = 0; step < E + 4; step++) {   // grow back over the shrunk edge
          const next = [];
          for (const c of front) for (const nb of [c - 1, c + 1, c - mw, c + mw]) if (nb >= 0 && nb < N && dry[nb] && lab[nb] < 0) { lab[nb] = lab[c]; next.push(nb); }
          front = next;
        }
        // water with a different land on opposite sides close by is a river; the rest is sea
        const D = 14, DIR = [[1, 0], [0, 1], [1, 1], [1, -1]];
        const hit = (x, y, dx, dy) => { for (let k = 1; k <= D; k++) { const X = x + dx * k, Y = y + dy * k; if (X < 0 || Y < 0 || X >= mw || Y >= mh) return -1; const v = lab[Y * mw + X]; if (v >= 0) return v; } return -1; };
        for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
          const i = y * mw + x;
          if (lab[i] >= 0) { mask[i] = lab[i] + 1; continue; }
          let river = false;
          for (const [dx, dy] of DIR) { const a = hit(x, y, dx, dy), b = hit(x, y, -dx, -dy); if (a >= 0 && b >= 0 && a !== b) { river = true; break; } }
          mask[i] = river ? 255 : 0;
        }
        // spots where products can stand: inside a land, a little away from its edge
        for (let y = 3; y < mh - 3; y++) for (let x = 3; x < mw - 3; x++) {
          const v = lab[y * mw + x]; if (v < 0) continue;
          const wx = x * MS + MS / 2, wy = y * MS + MS / 2;
          cent[v][0] += wx; cent[v][1] += wy; cent[v][2]++;
          if (x % 4 || y % 4) continue;
          let inside = true; for (const [dx, dy] of [[3, 0], [-3, 0], [0, 3], [0, -3]]) if (lab[(y + dy) * mw + x + dx] !== v) inside = false;
          if (inside) cands[v].push([wx, wy, v]);
        }
        onProgress(1);
        resolve();
      };
      img.src = ART.src;
    });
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

  // ---------- labels, trail, products ----------
  const pins = [], clear = [];
  let start = [W * 0.1, H * 0.4];
  const PIN_PX = () => (small() ? 17 : 23), LABEL_PX = () => (small() ? 11 : 16), DRV_PX = () => (small() ? 36 : 44);   // small at the overview so the land breathes; they grow as you zoom in
  function placeThings() {
    const R = rng(42), boxes = [];
    const pinH = PIN_PX() / fit, pinW = pinH * 0.72, font = LABEL_PX() / fit;
    const gap = (a, b) => { const gx = Math.max(a[0] - b[2], b[0] - a[2]), gy = Math.max(a[1] - b[3], b[1] - a[3]); return gx < 0 && gy < 0 ? Math.max(gx, gy) : Math.hypot(Math.max(gx, 0), Math.max(gy, 0)); };
    const pinBox = (x, y) => [x - pinW / 2, y - pinH, x + pinW / 2, y + 4];
    const addClear = (b) => clear.push({ x: (b[0] + b[2]) / 2, w: (b[2] - b[0]) / 2 + 6, y: b[3], h0: b[3] - b[1] + 8, h1: 10 });

    // how deep inside its land each spot is (distance to the nearest coast or border)
    const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]];
    const depth = (x, y, ri) => { let d = 0; for (let r = 24; r <= 240; r += 24) { if (!DIRS.every(([dx, dy]) => regionAtPx(x + dx * r, y + dy * r) === ri)) break; d = r; } return d; };
    let spots = cands.map((list, ri) => list.filter((q, i) => i % 2 === 0).map((q) => [q[0], q[1], depth(q[0], q[1], ri)]).filter((q) => q[2] >= 24));
    regions.forEach((reg, ri) => {
      const lab = document.createElement('div');
      lab.className = 'rlabel';
      const words = reg.name.split(" "), cut = reg.name.length > 10 && reg.name.includes(" ") ? Math.ceil(words.length / 2) : words.length;
      const lines = [words.slice(0, cut).join(" "), words.slice(cut).join(" ")].filter(Boolean);
      lab.innerHTML = `<small>${String(ri + 1).padStart(2, "0")}</small>${lines.map(esc).join("<br>")}`;
      // the label sits at the deepest point near the middle of its land, well away from borders
      const L = spots[ri].reduce((b, q) => { const s = q[2] - 0.35 * Math.hypot(q[0] - reg._c[0], q[1] - reg._c[1]); return s > b[2] ? [q[0], q[1], s] : b; }, [reg._c[0], reg._c[1], -1e9]);
      lab.style.left = L[0] + 'px'; lab.style.top = L[1] + 'px';
      world.appendChild(lab);
      const hw = Math.max(...lines.map((l) => l.length)) * font * 0.6 + font * 0.8, extra = (lines.length - 1) * font * 1.1;
      const b = [L[0] - hw - font * 0.4, L[1] - font * 1.3 - extra / 2, L[0] + hw + font * 0.4, L[1] + font * 1.0 + extra / 2];
      boxes.push(b); addClear(b);
    });
    for (const b of bridges) { const bb = [Math.min(b.ax, b.ax + b.ux * b.len) - 14, Math.min(b.ay, b.ay + b.uy * b.len) - 14, Math.max(b.ax, b.ax + b.ux * b.len) + 14, Math.max(b.ay, b.ay + b.uy * b.len) + 14]; boxes.push(bb); addClear(bb); }


    // Dr. V starts at the far west of chapter 1: the start of the map
    const west = spots[0].filter((q) => q[2] >= 48);
    if (west.length) start = west.reduce((b, q) => (q[0] < b[0] ? q : b)).slice(0, 2);
    flood(start[0], start[1]);
    spots = spots.map((list) => list.filter((q) => reachable(q[0], q[1])));
    const sb = [start[0] - pinW, start[1] - pinH * 1.5, start[0] + pinW, start[1] + 6];
    boxes.push(sb); addClear(sb);

    // the dotted trail is no longer drawn, so it no longer reserves space that products could use
    const stops = [start, ...bridges.map((b) => [b.mx, b.my]), regions[regions.length - 1]._c];
    trail = [];
    for (let k = 0; k < 0; k++) {
      const p = findPath(stops[k][0], stops[k][1], stops[k + 1][0], stops[k + 1][1]); if (!p) continue;
      let from = stops[k];
      for (const q of p) { trail.push([from, q]); from = q; }
    }
    for (const [a, b] of trail) {
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 30);
      for (let s = 0; s <= n; s++) { const x = a[0] + (b[0] - a[0]) * s / n, y = a[1] + (b[1] - a[1]) * s / n, tb = [x - 6, y - 6, x + 6, y + 6]; boxes.push(tb); clear.push({ x, w: 8, y: y + 6, h0: 16, h1: 8 }); }
    }

    // each product: far enough from everything else, then as deep inside its land as possible
    const SPACE = pinH * 1.4;
    // the morning starts where Dr. V does: toothpaste, face wash and brush stand right by him, the rest of the bathroom shelf around them
    const FIRST = ["colgate", "facewash", "toothbrush"];
    const order = [...FIRST.map((id) => products.find((p) => p.id === id)).filter(Boolean), ...products.filter((p) => !FIRST.includes(p.id))];
    order.forEach((p) => {
      const ri = regionIndex[p.region];
      const list = spots[ri].length ? spots[ri] : cands[ri].map((q) => [q[0], q[1], 0]); if (!list.length) return;
      let best = list[0], bestScore = -1e9;
      for (const q of list) {
        const pb = pinBox(q[0], q[1]);
        let md = SPACE;
        for (const b of boxes) { md = Math.min(md, gap(pb, b)); if (md * 3 + 200 < bestScore) break; }
        const near = FIRST.includes(p.id) ? -1.6 * Math.hypot(q[0] - start[0], q[1] - start[1]) : 0;
        const score = md * 3 + (near ? Math.min(q[2], 30) + near : Math.min(q[2], 200));
        if (score > bestScore) { bestScore = score; best = q; }
      }
      const x = best[0] + (R() - 0.5) * 2, y = best[1];
      const pb = pinBox(x, y); boxes.push(pb); addClear(pb);
      const b = document.createElement('button');
      b.className = 'pin' + (found.has(p.id) ? ' seen' : '');
      b.dataset.win = p.win;
      b.setAttribute('aria-label', p.name);
      b.style.left = x + 'px'; b.style.top = y + 'px';
      b.innerHTML = productSVG(p) + `<span class="tag">${esc(p.name)}</span>`;
      const pin = { p, el: b, x, y, ri };
      b.addEventListener('click', (e) => { e.stopPropagation(); goTo(pin); });
      world.appendChild(b);
      pins.push(pin);
    });
  }
  let trail = [];
  function drawTrail() {
    ctx.save();
    ctx.setLineDash([2, 9]); ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(30,25,20,.35)'; ctx.lineWidth = 5.5;
    ctx.beginPath(); for (const [a, b] of trail) { ctx.moveTo(a[0], a[1] + 1); ctx.lineTo(b[0], b[1] + 1); } ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.92)'; ctx.lineWidth = 3.5;
    ctx.beginPath(); for (const [a, b] of trail) { ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); } ctx.stroke();
    ctx.restore();
  }

  // ---------- trees, and the buildings that give each chapter its atmosphere ----------
  function drawTree(x, y, s, ri, e) {
    const b = RC[ri], dark = mix(b, [28, 70, 52], 0.62), lit = mix(b, [70, 130, 78], 0.4);
    ctx.fillStyle = 'rgba(20,30,40,.18)';
    ctx.beginPath(); ctx.ellipse(x + s * 0.7, y + 1, s * 1.1, s * 0.35, 0, 0, 7); ctx.fill();
    for (let t = 0; t < 3; t++) {
      const ty = y - t * s * 0.75, w = s * (1 - t * 0.22);
      ctx.fillStyle = rgb(dark); ctx.beginPath(); ctx.moveTo(x, ty - s * 1.25); ctx.lineTo(x + w, ty); ctx.lineTo(x - w, ty); ctx.closePath(); ctx.fill();
      ctx.fillStyle = rgb(lit); ctx.beginPath(); ctx.moveTo(x, ty - s * 1.25); ctx.lineTo(x - w * 0.15, ty); ctx.lineTo(x - w, ty); ctx.closePath(); ctx.fill();
    }
  }
  function drawBuilding(kind, x, y, R) {
    ctx.save(); ctx.lineWidth = 1.2; ctx.strokeStyle = '#2b2a33';
    ctx.fillStyle = 'rgba(20,30,40,.2)'; ctx.beginPath(); ctx.ellipse(x + 4, y + 1, 13, 3.5, 0, 0, 7); ctx.fill();
    if (kind === 'village') {            // mud hut with a thatched roof
      ctx.fillStyle = '#d9b382'; ctx.fillRect(x - 9, y - 11, 18, 11); ctx.strokeRect(x - 9, y - 11, 18, 11);
      ctx.fillStyle = '#5a4030'; ctx.fillRect(x - 2, y - 7, 4, 7);
      ctx.fillStyle = '#b5894b'; ctx.beginPath(); ctx.moveTo(x - 12, y - 10); ctx.lineTo(x, y - 22); ctx.lineTo(x + 12, y - 10); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#8a6532'; ctx.beginPath(); ctx.moveTo(x - 6, y - 12); ctx.lineTo(x - 1, y - 19); ctx.moveTo(x + 6, y - 12); ctx.lineTo(x + 1, y - 19); ctx.stroke();
    } else if (kind === 'town') {        // small house with a tiled roof
      ctx.fillStyle = '#f3e6cc'; ctx.fillRect(x - 9, y - 13, 18, 13); ctx.strokeRect(x - 9, y - 13, 18, 13);
      ctx.fillStyle = '#7fb3d5'; ctx.fillRect(x - 6, y - 9, 4, 4); ctx.fillRect(x + 2, y - 9, 4, 4);
      ctx.fillStyle = '#c8553d'; ctx.beginPath(); ctx.moveTo(x - 11, y - 12); ctx.lineTo(x, y - 21); ctx.lineTo(x + 11, y - 12); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else {                             // city block with windows
      const h = 22 + Math.floor(R() * 16), w = 14;
      ctx.fillStyle = R() < 0.5 ? '#dfe4ea' : '#c9d3df'; ctx.fillRect(x - w / 2, y - h, w, h); ctx.strokeRect(x - w / 2, y - h, w, h);
      ctx.fillStyle = '#7fa8d6';
      for (let wy = y - h + 4; wy < y - 4; wy += 5) for (let wx = x - w / 2 + 3; wx < x + w / 2 - 2; wx += 4) ctx.fillRect(wx, wy, 2, 2.5);
      ctx.fillStyle = '#2b2a33'; ctx.fillRect(x - w / 2, y - h - 2, w, 2);
    }
    ctx.restore();
  }
  function drawLand() {
    const R = rng(7), taken = new Set();
    for (const [x0, y0, ri, e] of trees) {
      if (clear.some((c) => Math.abs(x0 - c.x) < c.w && y0 - c.y < c.h1 && c.y - y0 < c.h0)) continue;
      const deco = regions[ri].deco, cell = ((x0 / 70) | 0) + "," + ((y0 / 56) | 0);
      if (deco && R() < 0.07 && !taken.has(cell) && regionAtPx(x0 - 14, y0) === ri && regionAtPx(x0 + 14, y0) === ri) {
        taken.add(cell); drawBuilding(deco, x0, y0, R); continue;
      }
      if (taken.has(cell)) continue;
      drawTree(x0 + (R() - 0.5) * 5, y0 + (R() - 0.5) * 5, 3 + R() * 2.6 + (0.5 - e) * 3, ri, e);
    }
  }

  // ---------- living layer: waves, glints, clouds ----------
  function initFx() {
    const fx = $('fx'), FS = 0.5, f = fx.getContext('2d');
    fx.width = W * FS; fx.height = H * FS;
    const R = rng(5), pick = (list, n) => { const out = []; for (let i = 0; i < n && list.length; i++) out.push(list[Math.floor(R() * list.length)]); return out; };
    // the living layer reads the painting's own water: wave marks out at sea, glints running down the rivers
    for (let y = 40; y < H - 40; y += 23) for (let x = 40; x < W - 40; x += 23) {
      const r = regionAtPx(x, y);
      if (r === -1 && [[90, 0], [-90, 0], [0, 90], [0, -90]].every(([dx, dy]) => regionAtPx(x + dx, y + dy) === -1)) waves.push([x, y]);
      else if (r === -2) sparks.push([x, y]);
    }
    // sparse hand-drawn wave marks, spaced apart so the sea stays calm
    const wv = []; for (const q of pick(waves, 1400)) { if (wv.length >= 70) break; if (wv.every((o) => Math.hypot(o.x - q[0], o.y - q[1]) > 190)) wv.push({ x: q[0], y: q[1], p: R() * 6.28, s: 0.4 + R() * 0.5, w: 9 + R() * 5 }); }
    const sp = pick(sparks, 150).map(([x, y]) => ({ x, y, p: R() * 6.28, s: 0.5 + R() }));
    const clouds = Array.from({ length: 4 }, () => ({ x: R() * W, y: H * (0.12 + 0.76 * R()), r: 110 + R() * 80, v: 5 + R() * 5 }));   // slow cloud shadows drifting over the island
    const birds = Array.from({ length: 3 }, (_, i) => ({ x: R() * W, y: H * (0.15 + 0.7 * R()), v: 22 + R() * 14, n: 3 + Math.floor(R() * 3), p: R() * 6.28, d: i % 2 ? -1 : 1 }));   // gulls gliding across
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let last = 0;
    const blobs = (c) => [[0, 0, 1], [c.r * 0.7, 10, 0.75], [-c.r * 0.65, 14, 0.7]];
    function frame(ms) {
      if (!reduce) requestAnimationFrame(frame);
      if (ms - last < 33 || document.hidden) return;
      last = ms;
      const t = ms / 1000;
      f.setTransform(FS, 0, 0, FS, 0, 0);
      f.clearRect(0, 0, W, H);
      f.lineCap = 'round';
      for (const w of wv) {
        const a = 0.7 + 0.3 * Math.max(0, Math.sin(t * w.s + w.p));   // a three-hump wave mark that drifts and breathes a little
        const dx = Math.sin(t * 0.25 + w.p) * 4, h = 6 * a, x0 = w.x + dx - w.w * 1.5;
        f.strokeStyle = `rgba(255,255,255,${0.55 * a})`; f.lineWidth = 2.2;
        f.beginPath(); f.moveTo(x0, w.y);
        for (let k = 0; k < 3; k++) f.quadraticCurveTo(x0 + w.w * (k + 0.5), w.y - h * (k === 1 ? 1.15 : 1), x0 + w.w * (k + 1), w.y);
        f.stroke();
      }
      for (const s of sp) {
        const a = Math.pow(Math.max(0, Math.sin(t * s.s * 1.6 + s.p)), 6); if (a < 0.05) continue;
        f.fillStyle = `rgba(255,255,255,${a})`; f.beginPath(); f.arc(s.x, s.y, 2.2 + a * 1.5, 0, 7); f.fill();
      }
      for (const c of clouds) {
        const x = ((c.x + t * c.v) % (W + 400)) - 200;
        for (const [ox, oy, rr] of blobs(c)) {
          const sx = x + ox + 45, sy = c.y + oy + 60, R2 = c.r * rr;
          const g = f.createRadialGradient(sx, sy, 0, sx, sy, R2);
          g.addColorStop(0, 'rgba(20,35,55,.16)'); g.addColorStop(1, 'rgba(20,35,55,0)');
          f.fillStyle = g; f.beginPath(); f.arc(sx, sy, R2, 0, 7); f.fill();
        }
        for (const [ox, oy, rr] of blobs(c)) {
          const cx = x + ox, cy = c.y + oy, R2 = c.r * rr;
          const g = f.createRadialGradient(cx, cy - R2 * 0.2, 0, cx, cy, R2);
          g.addColorStop(0, 'rgba(255,255,255,.2)'); g.addColorStop(0.6, 'rgba(255,255,255,.08)'); g.addColorStop(1, 'rgba(255,255,255,0)');
          f.fillStyle = g; f.beginPath(); f.arc(cx, cy, R2, 0, 7); f.fill();
        }
      }
      for (const b of birds) {   // a few gulls, wings beating slowly, gliding across the island
        const span = W + 600, x = b.d > 0 ? ((b.x + t * b.v) % span) - 300 : span - 300 - ((b.x + t * b.v) % span), y = b.y + Math.sin(t * 0.3 + b.p) * 30;
        f.strokeStyle = 'rgba(32,34,40,.75)'; f.lineWidth = 2.2;
        for (let k = 0; k < b.n; k++) {
          const bx = x - b.d * k * 26, by = y + (k % 2 ? 1 : -1) * k * 9, fl = Math.sin(t * 5 + b.p + k * 1.3), s = 9;
          f.beginPath(); f.moveTo(bx - s, by - fl * 4); f.quadraticCurveTo(bx - s * 0.4, by - 5 - fl * 3, bx, by); f.quadraticCurveTo(bx + s * 0.4, by - 5 - fl * 3, bx + s, by - fl * 4); f.stroke();
        }
      }
    }
    requestAnimationFrame(frame);
  }

  // ---------- camera ----------
  const vp = $('viewport');
  let fit = 1, cur = d3.zoomIdentity, follow = true;
  const zoom = d3.zoom().on('zoom', (e) => {
    if (e.sourceEvent && e.sourceEvent.type !== 'wheel') follow = false;   // the person is looking around
    apply(e.transform);
  });
  function apply(t) {
    cur = t;
    world.style.transform = `translate(${t.x}px,${t.y}px) scale(${t.k})`;
    const z = t.k / fit;   // products, Dr. V and labels keep a steady on-screen size and grow only gently as you zoom in
    world.style.setProperty('--ps', (PIN_PX() / 84) * Math.pow(z, 0.9) / t.k);
    world.style.setProperty('--vs', (DRV_PX() / 80) * Math.pow(z, 0.75) / t.k);
    world.style.setProperty('--ls', (LABEL_PX() / 30) * Math.pow(z, 0.3) / t.k);
    document.body.classList.toggle('zoomed', z > 1.25);   // zoomed in: the header shrinks and the chart steps aside, so the map is what you see
  }
  // space kept clear on the left for the chart, so it sits on the water and never on the island
  const reserve = () => { const c = $('chart'); return !small() && c && !c.classList.contains('min') ? c.offsetWidth + 20 : 0; };
  // space kept clear at the top for the title, buttons and hint, so none of it lies on the island
  let TOP = null;   // measured with the full header showing, so zooming in (which shrinks it) never moves the overview
  const topRes = () => { if (TOP !== null && document.body.classList.contains('zoomed')) return TOP; let b = $('hud').getBoundingClientRect().bottom; const h = $('hint'); if (h && h.offsetParent !== null) b = Math.max(b, h.getBoundingClientRect().bottom); return (TOP = b + 14); };
  let BB = null;   // the island's bounding box, known once the planet is painted
  const area = () => { const l = reserve(), t = topRes(), r = small() ? 8 : 86; return [l, t, innerWidth - l - r, innerHeight - t - 14]; };
  function measure() {
    const bb = BB || [0, 0, W, H], [, , aw, ah] = area();
    fit = Math.min(aw / (bb[2] - bb[0]), ah / (bb[3] - bb[1]));
    zoom.scaleExtent([fit * 0.8, fit * 6]).translateExtent([[-W * 0.1, -H * 0.1], [W * 1.1, H * 1.1]]);
  }
  const overview = () => { const bb = BB || [0, 0, W, H], [l, t, aw, ah] = area(); return d3.zoomIdentity.translate(l + aw / 2 - (bb[0] + bb[2]) / 2 * fit, t + ah / 2 - (bb[1] + bb[3]) / 2 * fit).scale(fit); };
  function focusPoint() {   // where on screen Dr. V should sit
    if (small()) return [innerWidth / 2, $('card').classList.contains('open') ? innerHeight * 0.22 : innerHeight * 0.55];
    const left = $('journal').classList.contains('open') ? 430 : reserve(), right = $('card').classList.contains('open') ? 440 : 0;
    return [left + (innerWidth - left - right) / 2, innerHeight * 0.55];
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
  addEventListener('resize', () => { measure(); apply(cur); });
  const zt = (ms = 450) => d3.select(vp).transition().duration(ms);
  $('zin').onclick = () => zt().call(zoom.scaleBy, 1.6);
  $('zout').onclick = () => zt().call(zoom.scaleBy, 1 / 1.6);
  if ($('zreset')) $('zreset').onclick = () => { follow = false; zt(700).call(zoom.transform, overview()); };

  // ---------- Dr. V: a pixel-art figure drawn frame by frame, so his legs and arms really swing ----------
  const SW_ = 18, SH_ = 40;
  const PAL = { hair: '#1b1714', skin: '#a86b45', skinD: '#8a5536', coat: '#f3f1ea', coatD: '#cfc9bb', shirt: '#5b8fd6', legF: '#34405a', legB: '#232b3d', shoe: '#141414', steth: '#59606c', glass: '#1b1b1b' };
  function drawDrV(c, phase) {
    c.clearRect(0, 0, SW_, SH_);
    const P = (x, y, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), 1, 1); };
    const seg = (x0, y0, x1, y1, w, col) => {
      const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2) + 1;
      c.fillStyle = col;
      for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; c.fillRect(Math.round(x - (w - 1) / 2), Math.round(y - (w - 1) / 2), w, w); }
    };
    const walking = phase != null, ph = phase || 0;
    const bob = walking && Math.abs(Math.sin(ph)) < 0.5 ? -1 : 0;
    const leg = (p, col) => {
      const th = walking ? 0.5 * Math.sin(p) : 0, bend = walking ? 0.9 * Math.max(0, Math.cos(p)) : 0;
      const hx = 9, hy = 24 + bob, kx = hx + 7 * Math.sin(th), ky = hy + 7 * Math.cos(th);
      const ax = kx + 8 * Math.sin(th - bend), ay = Math.min(38, ky + 8 * Math.cos(th - bend));
      seg(hx, hy, kx, ky, 3, col); seg(kx, ky, ax, ay, 3, col); seg(ax, ay + 0.5, ax + 3, ay + 0.5, 2, PAL.shoe);
    };
    const arm = (p, sleeve, hand) => {
      const a = walking ? -0.45 * Math.sin(p) : 0.05;
      const sx = 9, sy = 12 + bob, ex = sx + 6 * Math.sin(a), ey = sy + 6 * Math.cos(a);
      const hx = ex + 6 * Math.sin(a + 0.35), hy = ey + 6 * Math.cos(a + 0.35);
      seg(sx, sy, ex, ey, 3, sleeve); seg(ex, ey, hx, hy, 2, sleeve); seg(hx, hy, hx, hy, 2, hand);
    };
    arm(ph + Math.PI, PAL.coatD, PAL.skinD);           // far arm
    leg(ph + Math.PI, PAL.legB);                         // far leg
    for (let y = 10 + bob; y <= 26 + bob; y++) {         // lab coat, a little wider at the hem
      const flare = y > 22 + bob ? 1 : 0;
      for (let x = 6 - flare; x <= 12 + flare; x++) P(x, y, x <= 6 ? PAL.coatD : PAL.coat);
    }
    for (let y = 10 + bob; y <= 15 + bob; y++) P(12, y, PAL.shirt);   // blue shirt at the open front
    P(11, 15 + bob, PAL.steth); P(11, 16 + bob, PAL.steth); P(12, 17 + bob, '#aab3bd');
    leg(ph, PAL.legF);                                   // near leg
    for (let y = 2 + bob; y <= 9 + bob; y++) for (let x = 7; x <= 12; x++) P(x, y, PAL.skin);   // head
    for (let x = 7; x <= 12; x++) { P(x, 1 + bob, PAL.hair); P(x, 2 + bob, PAL.hair); }
    for (let y = 3 + bob; y <= 6 + bob; y++) P(7, y, PAL.hair);
    P(8, 3 + bob, PAL.hair);
    P(13, 6 + bob, PAL.skin);                             // nose
    P(11, 5 + bob, PAL.glass); P(12, 5 + bob, PAL.glass); P(10, 5 + bob, PAL.glass);  // glasses
    P(9, 6 + bob, PAL.skinD);                             // ear
    P(11, 8 + bob, PAL.skinD);                            // mouth
    arm(ph, PAL.coat, PAL.skin);                          // near arm
  }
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
  function moveEl() { V.el.style.left = V.x + 'px'; V.el.style.top = V.y + 'px'; }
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
    walkTo(pin.x - 22, pin.y + 4, pin);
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
      const strideWorld = Math.max(10, parseFloat(getComputedStyle(world).getPropertyValue('--vs')) * 80 * 0.55);
      V.phase = (V.phase + moved / strideWorld * Math.PI) % (Math.PI * 2);
      const f = Math.round(V.phase / (Math.PI * 2) * 12) % 12;
      if (f !== V.frame) { V.frame = f; drawDrV(V.cv.getContext('2d'), f / 12 * Math.PI * 2); }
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
    if (found.size === products.length) setTimeout(() => story(['That’s every land on the planet, from the bathroom shelf to the open road. The products that last solve a real need, earn trust, and give people a story to pass on.'], null, 'End of the journey'), 900);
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
  { const av = document.createElement('canvas'); av.width = SW_; av.height = SH_; drawDrV(av.getContext('2d'), null); storyEl.querySelector('.av').appendChild(av); }
  function story(lines, done, who, speakN = lines.length) {   // only the first speakN lines are read aloud: his story, not the instructions
    let i = 0;
    storyEl.querySelector('.who').textContent = who || 'Dr. V';
    const show = () => { storyEl.querySelector('.say').textContent = lines[i]; storyEl.querySelector('.next').textContent = i < lines.length - 1 ? 'Next' : 'Let’s go'; if (window.HPM_VOICE) { if (i < speakN) window.HPM_VOICE.say(lines[i], null, `intro-${i + 1}`); else window.HPM_VOICE.stop(); } };
    const end = () => { storyEl.classList.remove('show'); window.HPM_VOICE && window.HPM_VOICE.stop(); done && done(); };
    storyEl.querySelector('.next').onclick = () => (++i < lines.length ? show() : end());
    storyEl.querySelector('.skip').onclick = end;
    storyEl.querySelector('.skip').style.display = lines.length > 1 ? '' : 'none';
    storyEl.classList.add('show'); show();   // open the box first, so the caption knows the words are already on screen
    storyEl.querySelector('.next').focus();
  }

  // ---------- card ----------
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
      <div class="hero">${productSVG(p)}<h2>${esc(p.name)}</h2></div>
      <p class="by">${esc(p.brand)} · ${when}</p>
      <p class="one">${esc(p.one)}</p>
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
    if (openPin) { openPin.el.classList.remove('on'); openPin = null; }
    if (playing && follow) zt(500).call(zoom.transform, onScreenAt(V.x, V.y - 30, cur.k));   // bring Dr. V back to the middle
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
        <p>The planet is split into ten lands, one for each product category: bath, grooming, clothes, footwear, food, home, stationery, screens, sports and the road. They are laid out in the order of an ordinary day. Each card shows what made the product win and the marketing that kept it on shelves.</p>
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
  paint((f) => { loading.textContent = `Unrolling the map… ${Math.round(f * 100)}%`; }).then(() => {
    regions.forEach((reg, ri) => { const c = cent[ri]; reg._c = c[2] ? [c[0] / c[2], c[1] / c[2]] : [W / 2, H / 2]; });
    { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let y = 0; y < H; y += 8) for (let x = 0; x < W; x += 8) if (regionAtPx(x, y) !== -1) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      if (x1 > x0) { BB = [x0 - 24, y0 - 30, x1 + 24, y1 + 16]; measure(); d3.select(vp).call(zoom.transform, overview()); } }   // frame the island itself, not the whole sea
    // a clean atlas: land, water, bridges and products only
    buildBridges(); placeThings(); drawBridges(); initFx(); placeDrV(); buildChart(); updateChart();
    console.info(`planet ready in ${Math.round(performance.now() - t0)} ms, ${bridges.length} bridges`);
    loading.textContent = found.size ? 'Continue the journey →' : 'Start the journey →';
    startBtn.disabled = false;
    startBtn.onclick = begin;
    requestAnimationFrame(tick);
  });

  function begin() {
    $('title').classList.add('gone');
    const k = small() ? Math.max(fit * 1.6, innerHeight * 0.7 / (BB[3] - BB[1])) : fit * 2.2;   // on a phone, close enough that the island fills the screen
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
      const go = () => { playing = true; localStorage.setItem('hpm.intro', '1'); follow = true; const rr = regionAtPx(V.x, V.y); if (rr >= 0) { V.region = rr; chapterBanner(rr); } };
      if (localStorage.getItem('hpm.intro')) { go(); toast(`Welcome back · ${found.size}/${products.length} visited`); }
      else story(intro, go, 'Dr. V', 2);
    }, 1500);
  }

  window.HPM_DEBUG = { pins, V, regions, found, walkable, bridges, findPath, regionAtPx, W, H, bridgeAssist };
})();
