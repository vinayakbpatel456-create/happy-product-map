// Ships on the open sea and slow clouds. Decoration only: they lie under the products, never take a click,
// and the clouds thin out to almost nothing while they cross the island.
(function () {
  const INK = '#2b2622';
  const wake = (x0, x1, y) => `<g fill="none" stroke="#fff" stroke-linecap="round" stroke-width="3">
    <path d="M${x0 - 6} ${y}q14 -6 28 0t28 0t28 0" opacity=".75"/><path d="M${x0 - 34} ${y + 7}h30" opacity=".45"/><path d="M${x1 - 34} ${y + 3}q12 -6 26 0t20 -1" opacity=".75"/></g>`;
  const grad = (id, a, b) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  // every ship is drawn sailing to the right, with its waterline at the bottom
  const SHIPS = {
    tall: { w: 200, h: 190, svg: `
      <defs>${grad('shHull', '#a5683a', '#5f3519')}<linearGradient id="shSail" x1="0" x2="1"><stop offset="0" stop-color="#d9c9a6"/><stop offset=".55" stop-color="#fdf6e3"/><stop offset="1" stop-color="#efe2c4"/></linearGradient></defs>
      <g stroke="${INK}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
        <path d="M58 140V34M104 138V14M146 140V40" stroke-width="4" /><path d="M160 134L196 108" stroke-width="3.4"/>
        <path d="M104 14L58 34L22 128M104 14L146 40L194 109" fill="none" stroke-width="1.1" opacity=".7"/>
        <g fill="url(#shSail)">
          <path d="M38 88Q58 82 76 88Q90 108 78 128Q58 121 36 128Q48 108 38 88Z"/><path d="M44 48Q58 44 71 48Q81 64 73 82Q58 77 43 82Q51 64 44 48Z"/>
          <path d="M82 78Q104 71 126 78Q141 102 128 127Q104 119 80 127Q94 102 82 78Z"/><path d="M87 32Q104 27 120 32Q133 51 122 72Q104 66 86 72Q97 51 87 32Z"/>
          <path d="M130 92Q146 87 161 92Q173 109 163 127Q146 121 130 127Q140 109 130 92Z"/><path d="M134 54Q146 50 157 54Q167 69 159 86Q146 81 134 86Q142 69 134 54Z"/>
          <path d="M168 128L190 112L164 76Q172 104 168 128Z"/>
        </g>
        <path d="M104 14q-9 -8 -18 -3t-16 -1l0 -9q8 5 16 1t18 3z" fill="#d9562b" stroke-width="1.8"/>
        <path d="M14 122L36 128V140H158L178 132Q172 166 150 176H46Q24 168 14 122Z" fill="url(#shHull)"/>
        <path d="M20 144Q90 156 173 144" fill="none" stroke="#f2c94c" stroke-width="3"/>
        <g fill="#2b1a10" stroke="none"><circle cx="58" cy="161" r="3.4"/><circle cx="78" cy="163" r="3.4"/><circle cx="98" cy="163.500" r="3.4"/><circle cx="118" cy="163" r="3.4"/><circle cx="138" cy="161" r="3.4"/></g>
      </g>${wake(18, 176, 178)}` },
    sail: { w: 120, h: 130, svg: `
      <defs>${grad('sbHull', '#ffffff', '#cfd9e2')}${grad('sbMain', '#fffdf6', '#e4dcc6')}${grad('sbJib', '#ef7a4e', '#c94a22')}</defs>
      <g stroke="${INK}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
        <path d="M58 104V8" stroke-width="3.6"/><path d="M53 14Q22 54 16 92Q36 97 53 93Z" fill="url(#sbMain)"/><path d="M63 16Q92 52 102 92Q82 96 63 92Z" fill="url(#sbJib)"/>
        <path d="M24 73Q40 77 53 75" fill="none" stroke="#1f6fa8" stroke-width="4"/>
        <path d="M12 102H110Q104 118 92 121H28Q16 117 12 102Z" fill="url(#sbHull)"/><path d="M17 110H106" stroke="#d9562b" stroke-width="3.4"/>
      </g>${wake(18, 106, 121)}` },
    steam: { w: 180, h: 120, svg: `
      <defs>${grad('stHull', '#2f5f8c', '#1a3550')}${grad('stFun', '#e2683d', '#b8431d')}</defs>
      <g class="puffs" fill="#fff"><circle cx="70" cy="22" r="9" opacity=".6"/><circle cx="54" cy="15" r="11" opacity=".42"/><circle cx="35" cy="10" r="9" opacity=".25"/></g>
      <g stroke="${INK}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
        <path d="M148 76V34M148 40L176 78M148 40L112 52" fill="none" stroke-width="2.200"/>
        <path d="M70 52V30H88V52Z" fill="url(#stFun)"/><path d="M70 37H88" stroke="#fff" stroke-width="4"/>
        <path d="M46 78V52H118V78Z" fill="#fffaf0"/><path d="M96 52V40H122V52" fill="#fffaf0"/><path d="M40 52H126" stroke-width="3.400"/>
        <g fill="#7cc3e6" stroke-width="1.8"><circle cx="58" cy="65" r="4.500"/><circle cx="75" cy="65" r="4.500"/><circle cx="92" cy="65" r="4.500"/><circle cx="108" cy="65" r="4.500"/></g>
        <path d="M8 76H172Q166 98 154 110H28Q12 100 8 76Z" fill="url(#stHull)"/><path d="M14 90H168" stroke="#fff" stroke-width="3"/><path d="M21 102H160Q158 107 154 110H28Q24 107 21 102Z" fill="#c4472a"/>
      </g>${wake(20, 168, 111)}` }
  };

  // where each ship sails: from x to x along one line, back and forth (map units; below 0 and past 2688 is the sea beyond the picture)
  const ROUTES = [
    { ship: 'tall', y: 1000, a: -640, b: -190, s: 1.5, sec: 80, at: .55 },
    { ship: 'sail', y: 1690, a: 70, b: 400, s: 1, sec: 70, at: .3 },
    { ship: 'sail', y: 175, a: 2290, b: 2590, s: .9, sec: 64, at: .5 },
    { ship: 'steam', y: 1735, a: 2190, b: 2600, s: 1.05, sec: 76, at: .6 },
    { ship: 'sail', y: 560, a: -420, b: -150, s: .85, sec: 66, at: .2 },
    { ship: 'steam', y: -520, a: 300, b: 2300, s: 1.3, sec: 210, at: .3 },   // above and below the island: the sea a phone shows
    { ship: 'tall', y: 2230, a: 350, b: 2300, s: 1.5, sec: 230, at: .35 }
  ];
  const CLOUDS = [   // y, size, seconds to cross, how solid over the sea, where it starts
    { y: 330, w: 620, sec: 210, o: .8, at: .07 }, { y: 1290, w: 640, sec: 240, o: .85, at: .12 }, { y: 1640, w: 560, sec: 200, o: .75, at: .84 },
    { y: 740, w: 520, sec: 190, o: .75, at: .86 }, { y: 420, w: 560, sec: 230, o: .75, at: .52 }, { y: 1080, w: 600, sec: 220, o: .8, at: .68 },
    { y: 1480, w: 520, sec: 205, o: .8, at: .4 }, { y: -430, w: 720, sec: 250, o: .6, at: .45 }, { y: 2080, w: 780, sec: 270, o: .8, at: .6 }
  ];

  // one soft cloud, made from round puffs and fine noise
  function cloud(seed) {
    const w = 320, h = 160, c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'), im = g.createImageData(w, h), d = im.data;
    const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453; return s - Math.floor(s); };
    const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
      return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };
    const puffs = Array.from({ length: 9 }, (_, i) => { const t = (i + .5) / 9; return [55 + t * 210, 98 - Math.sin(t * Math.PI) * 26 * (.6 + hash(i, 1)), 20 + Math.sin(t * Math.PI) * 27 * (.6 + hash(i, 2) * .6)]; });
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let f = 0; for (const [px, py, r] of puffs) { const q = ((x - px) ** 2 + ((y - py) * 1.25) ** 2) / (r * r); if (q < 4) f += Math.exp(-q * 1.5); }
      if (f < .03) continue;
      const n = noise(x / 26, y / 26) * .5 + noise(x / 12, y / 12) * .3 + noise(x / 5, y / 5) * .2;
      let a = (f * (.45 + n) - .22) / .75; a = Math.max(0, Math.min(1, a)); a = a * a * (3 - 2 * a);
      const lit = Math.max(0, Math.min(1, (y - 60) / 70 + (n - .5) * .6)), i = (y * w + x) * 4;
      d[i] = 255 - lit * 42; d[i + 1] = 255 - lit * 28; d[i + 2] = 255 - lit * 12; d[i + 3] = a * 235;
    }
    g.putImageData(im, 0, 0); return c;
  }

  window.HPM_SKY = function (world, box) {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const layer = document.createElement('div'); layer.id = 'sky'; layer.setAttribute('aria-hidden', 'true');
    const run = (el, frames, sec, at) => { const an = el.animate(frames, { duration: sec * 1000, iterations: Infinity }); an.currentTime = sec * 1000 * at; if (still) an.pause(); };

    for (const r of ROUTES) {
      const m = SHIPS[r.ship], el = document.createElement('div'); el.className = 'ship';
      el.style.cssText = `width:${m.w * r.s}px;height:${m.h * r.s}px;margin:${-m.h * r.s}px 0 0 ${-m.w * r.s / 2}px`;
      el.innerHTML = `<svg viewBox="0 0 ${m.w} ${m.h}">${m.svg}</svg>`; layer.appendChild(el);
      const P = (x, f) => `translate(${x}px, ${r.y}px) scaleX(${f})`;
      run(el, [{ transform: P(r.a, 1), offset: 0, easing: 'ease-in-out' }, { transform: P(r.b, 1), offset: .48 }, { transform: P(r.b, -1), offset: .5, easing: 'ease-in-out' }, { transform: P(r.a, -1), offset: .98 }, { transform: P(r.a, 1), offset: 1 }], r.sec * 2, r.at / 2);
    }

    const art = [1, 2, 3].map(cloud), X0 = -1000, X1 = 3500;
    CLOUDS.forEach((k, i) => {
      const src = art[i % 3], c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0);
      c.className = 'cloud'; c.style.cssText = `width:${k.w}px;height:${k.w / 2}px;margin:${-k.w / 4}px 0 0 ${-k.w / 2}px`; layer.appendChild(c);
      const overIsland = k.y > box[1] && k.y < box[3], thin = overIsland ? .2 : k.o, at = (x) => Math.max(0, Math.min(1, (x - X0) / (X1 - X0)));
      const F = (x, o) => ({ transform: `translate(${x}px, ${k.y}px)`, opacity: o, offset: at(x) });
      run(c, [F(X0, 0), F(X0 + 350, k.o), F(box[0] - k.w * .55, k.o), F(box[0] + k.w * .1, thin), F(box[2] - k.w * .1, thin), F(box[2] + k.w * .55, k.o), F(X1 - 350, k.o), F(X1, 0)], k.sec, k.at);
    });
    world.querySelector('#fx').after(layer);
  };
})();
