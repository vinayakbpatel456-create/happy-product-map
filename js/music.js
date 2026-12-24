// Background music: an original arrangement of the traditional American folk song "House of the Rising Sun",
// whose melody and chords are in the public domain. (The Animals' 1964 recording and its arrangement are not, so neither is used here.)
// Played live with the Web Audio API: a picked guitar (Karplus-Strong string synthesis), a bass, a drawbar-style organ
// singing the melody, and drums that join in as the song builds, with a little room reverb.
// To use your own licensed track instead, put the file in audio/ and set CUSTOM_TRACK to its path, e.g. 'audio/music.mp3'.
(function () {
  const CUSTOM_TRACK = '';   // empty = play the built-in arrangement
  const EIGHTH = 0.2;        // 6/8 time: six eighths to a bar, one chord per bar

  // the 16-bar progression of the traditional song (A minor)
  const CH = {
    Am: { bass: 45, arp: [52, 57, 60, 64] },
    C: { bass: 48, arp: [52, 55, 60, 64] },
    D: { bass: 50, arp: [54, 57, 62, 66] },
    F: { bass: 41, arp: [53, 57, 60, 65] },
    E: { bass: 40, arp: [52, 56, 59, 64] }
  };
  const PROG = ['Am', 'C', 'D', 'F', 'Am', 'C', 'E', 'E', 'Am', 'C', 'D', 'F', 'Am', 'E', 'Am', 'E'];
  // the tune, bar by bar, as [midi note or 0 for rest, length in eighths]
  const MEL = [
    [[0, 2], [64, 1], [69, 2], [71, 1]],
    [[72, 4], [74, 2]],
    [[76, 3], [74, 3]],
    [[72, 4], [69, 2]],
    [[0, 2], [69, 1], [72, 2], [72, 1]],
    [[76, 3], [74, 3]],
    [[71, 6]],
    [[0, 3], [68, 1], [71, 2]],
    [[0, 2], [64, 1], [69, 2], [71, 1]],
    [[72, 4], [74, 2]],
    [[76, 3], [74, 3]],
    [[72, 4], [69, 2]],
    [[69, 2], [72, 1], [71, 3]],
    [[68, 2], [71, 1], [64, 3]],
    [[69, 6]],
    [[0, 6]]
  ];

  let ctx = null, master = null, bus = null, verb = null, timer = null, step = 0, nextT = 0, on = false, fileAudio = null, noiseBuf = null;
  const strings = new Map();
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function setup() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3.5; comp.attack.value = 0.01; comp.release.value = 0.2;
    master.connect(comp).connect(ctx.destination);
    bus = ctx.createGain(); bus.connect(master);
    // a small room: a short burst of decaying noise used as a reverb impulse
    verb = ctx.createConvolver();
    const len = ctx.sampleRate * 1.8, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    verb.buffer = ir;
    const wet = ctx.createGain(); wet.gain.value = 0.22; bus.connect(verb).connect(wet).connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.6, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  }

  // a plucked string: Karplus-Strong synthesis, made once per note and reused
  function stringBuf(m) {
    if (strings.has(m)) return strings.get(m);
    const sr = ctx.sampleRate, N = Math.round(sr / hz(m)), len = Math.round(sr * 2.4), out = ctx.createBuffer(1, len, sr), d = out.getChannelData(0);
    const ring = new Float32Array(N); for (let i = 0; i < N; i++) ring[i] = Math.random() * 2 - 1;
    let p = 0, last = 0;
    const damp = m < 48 ? 0.997 : 0.9955;
    for (let i = 0; i < len; i++) {
      const q = (p + 1) % N, v = damp * 0.5 * (ring[p] + ring[q]);
      ring[p] = v; d[i] = 0.7 * v + 0.3 * last; last = v; p = q;
    }
    strings.set(m, out); return out;
  }
  function pluck(t, m, vol, dur = 2.2) {
    const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    s.buffer = stringBuf(m); f.type = 'lowpass'; f.frequency.value = 3800;
    s.connect(f).connect(g).connect(bus);
    g.gain.setValueAtTime(vol, t); g.gain.setTargetAtTime(0, t + dur * 0.7, 0.12);
    s.start(t); s.stop(t + dur + 0.6);
  }
  function organ(t, m, dur, vol) {   // drawbar-style organ: a few harmonics with a slow vibrato
    const g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    lfo.frequency.value = 5.6; lg.gain.value = 4; lfo.connect(lg);
    g.connect(bus);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.03); g.gain.setValueAtTime(vol, t + dur * 0.85); g.gain.linearRampToValueAtTime(0, t + dur);
    [[1, 1], [2, 0.5], [3, 0.32], [4, 0.18], [6, 0.08]].forEach(([h, a]) => {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.frequency.value = hz(m) * h; lg.connect(o.detune); og.gain.value = a; o.connect(og).connect(g);
      o.start(t); o.stop(t + dur + 0.05);
    });
    lfo.start(t); lfo.stop(t + dur + 0.05);
  }
  function bass(t, m, dur, vol) {
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = hz(m - 12); f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(220, t + dur);
    o.connect(f).connect(g).connect(bus);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function kick(t, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    o.connect(g).connect(bus); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.start(t); o.stop(t + 0.32);
  }
  function hit(t, vol, freq, len) {   // snare and hi-hat: filtered noise
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; f.type = freq > 4000 ? 'highpass' : 'bandpass'; f.frequency.value = freq;
    s.connect(f).connect(g).connect(bus); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    s.start(t); s.stop(t + len + 0.02);
  }

  // one eighth-note step of the song; the arrangement builds over four passes, then keeps cycling the fuller ones
  function playStep(t, s) {
    const bar = Math.floor(s / 6) % 16, e = s % 6, rawPass = Math.floor(s / 96), pass = rawPass < 4 ? rawPass : 2 + (rawPass % 2);
    const c = CH[PROG[bar]], arp = [c.bass, c.arp[1], c.arp[2], c.arp[3], c.arp[2], c.arp[1]];
    pluck(t, arp[e], e === 0 ? 0.55 : 0.36, e === 0 ? 2.2 : 1.1);   // the picked broken chord, every pass
    if (pass >= 1 && (e === 0 || e === 3)) bass(t, c.bass, EIGHTH * 2.6, e === 0 ? 0.32 : 0.22);
    if (pass >= 1) {   // the melody, on the organ
      let at = 0;
      for (const [m, len] of MEL[bar]) { if (at === e && m) organ(t, m, len * EIGHTH * 0.98, pass >= 3 ? 0.1 : 0.075); at += len; }
    }
    if (pass >= 3 && e === 0) c.arp.forEach((m) => organ(t, m - 12, EIGHTH * 5.8, 0.022));   // sustained organ chords at full strength
    if (pass >= 2) {   // drums
      if (e === 0) kick(t, 0.75); if (e === 3) hit(t, 0.32, 1800, 0.18);
      if (pass >= 3 && e === 5) kick(t, 0.4);
      hit(t, e % 3 === 0 ? 0.09 : 0.05, 7500, 0.05);
    }
  }
  function schedule() {
    while (nextT < ctx.currentTime + 0.35) { playStep(nextT, step); step++; nextT += EIGHTH; }
  }

  async function start() {
    if (on) return; on = true;
    if (fileAudio === null) fileAudio = CUSTOM_TRACK ? Object.assign(new Audio(CUSTOM_TRACK), { loop: true, volume: 0.5 }) : false;
    if (fileAudio) { fileAudio.play().catch(() => {}); return; }
    if (!ctx) { setup(); Object.values(CH).forEach((c) => [c.bass, ...c.arp].forEach(stringBuf)); }   // make every string once, before the first note
    await ctx.resume();
    if (!on) return;
    step = 0; nextT = ctx.currentTime + 0.1;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(master.gain.value, ctx.currentTime); master.gain.linearRampToValueAtTime(level, ctx.currentTime + 1);
    schedule(); timer = setInterval(schedule, 60);
  }
  function stop() {
    if (!on) return; on = false;
    if (fileAudio) { fileAudio.pause(); return; }
    if (!ctx) return;
    clearInterval(timer);
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(master.gain.value, ctx.currentTime); master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.5);
  }
  // quieter while Dr. V is speaking, back up after
  let level = 0.65;   // the loved mix, untouched; only the overall volume is a little lower
  function duck(d) {
    level = d ? 0.07 : 0.65;   // nearly silent while Dr. V speaks
    if (fileAudio) { fileAudio.volume = d ? 0.05 : 0.4; return; }
    if (!ctx || !on) return;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(master.gain.value, ctx.currentTime); master.gain.linearRampToValueAtTime(level, ctx.currentTime + (d ? 0.25 : 1.2));
  }

  document.addEventListener('visibilitychange', () => { if (!ctx) return; document.hidden ? ctx.suspend() : on && ctx.resume(); });
  window.HPM_MUSIC = { _dbg: () => ({ state: ctx && ctx.state, gain: master && master.gain.value, step }), start, stop, duck, toggle: () => (on ? stop() : start()), get on() { return on; } };
})();
