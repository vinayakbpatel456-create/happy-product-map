// Background music: a slow, quiet arrangement of the traditional American folk song "House of the Rising Sun",
// whose melody and chords are in the public domain. (The Animals' 1964 recording and its arrangement are not, so neither is used here.)
// Played live with the Web Audio API: a sparse picked guitar (Karplus-Strong), a warm pad, a soft bass and, every other pass,
// the tune on a felt piano, all in a long reverb. No drums. While Dr. V speaks it thins out and drops right down.
// To use your own licensed track instead, put the file in audio/ and set CUSTOM_TRACK to its path, e.g. 'audio/music.mp3'.
(function () {
  const CUSTOM_TRACK = '';   // empty = play the built-in arrangement
  const EIGHTH = 0.34;       // 6/8 time, slow and unhurried: six eighths to a bar, one chord per bar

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
    const len = ctx.sampleRate * 3.2, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    verb.buffer = ir;
    const wet = ctx.createGain(); wet.gain.value = 0.38; bus.connect(verb).connect(wet).connect(master);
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
    s.buffer = stringBuf(m); f.type = 'lowpass'; f.frequency.value = 2200;
    s.connect(f).connect(g).connect(bus);
    g.gain.setValueAtTime(vol, t); g.gain.setTargetAtTime(0, t + dur * 0.7, 0.12);
    s.start(t); s.stop(t + dur + 0.6);
  }
  // a soft felt-piano note: a sine with a touch of overtone, gentle attack, long natural fade
  function piano(t, m, dur, vol) {
    const g = ctx.createGain(), f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 1800; g.connect(f).connect(bus);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.setTargetAtTime(0, t + 0.05, Math.max(0.5, dur * 0.55));
    [[1, 1], [2, 0.22], [3, 0.06]].forEach(([h, a]) => {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.frequency.value = hz(m) * h; og.gain.value = a; o.connect(og).connect(g);
      o.start(t); o.stop(t + dur * 2.4 + 0.5);
    });
  }
  // a warm pad under each bar: two slightly detuned soft waves that swell in and out
  function pad(t, notes, dur, vol) {
    const g = ctx.createGain(), f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 700; g.connect(f).connect(bus);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.4); g.gain.linearRampToValueAtTime(0, t + dur * 1.15);
    notes.forEach((m) => [-6, 6].forEach((dt) => {
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = hz(m); o.detune.value = dt;
      o.connect(g); o.start(t); o.stop(t + dur * 1.2);
    }));
  }
  function bass(t, m, dur, vol) {   // a round, quiet low note
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = hz(m - 12);
    o.connect(g).connect(bus);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.04); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.start(t); o.stop(t + dur + 0.05);
  }

  // one eighth-note step. Calm on purpose: no drums, no lead instrument pushing forward.
  // While Dr. V speaks (ducked), the music thins to the pad and one soft note a bar, so his voice has all the room.
  function playStep(t, s) {
    const bar = Math.floor(s / 6) % 16, e = s % 6, pass = Math.floor(s / 96);
    const c = CH[PROG[bar]], arp = [c.bass, c.arp[1], c.arp[2], c.arp[3], c.arp[2], c.arp[1]];
    if (e === 0) pad(t, c.arp.slice(0, 3).map((m) => m - 12), EIGHTH * 6, ducked ? 0.035 : 0.05);
    if (ducked) { if (e === 0) pluck(t, c.bass, 0.12, 2.4); return; }
    if (e === 0 || e % 2 === 0) pluck(t, arp[e], e === 0 ? 0.2 : 0.11, e === 0 ? 2.4 : 1.6);   // a sparse broken chord
    if (e === 0) bass(t, c.bass, EIGHTH * 5, 0.09);
    if (pass % 2 === 1) {   // every other pass, the old tune drifts in softly on the piano
      let at = 0;
      for (const [m, len] of MEL[bar]) { if (at === e && m) piano(t, m, len * EIGHTH, 0.07); at += len; }
    }
  }
  function schedule() {
    while (nextT < ctx.currentTime + 0.35) { playStep(nextT, step); step++; nextT += EIGHTH; }
  }

  async function start() {
    if (on) return; on = true;
    if (fileAudio === null) fileAudio = CUSTOM_TRACK ? Object.assign(new Audio(CUSTOM_TRACK), { loop: true, volume: 0.18 }) : false;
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
  let level = 0.22, ducked = false;   // background level: quiet, patient, never in the way
  function duck(d) {
    ducked = d; level = d ? 0.07 : 0.22;   // far quieter and thinner under Dr. V's voice
    if (fileAudio) { fileAudio.volume = d ? 0.03 : 0.18; return; }
    if (!ctx || !on) return;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(master.gain.value, ctx.currentTime); master.gain.linearRampToValueAtTime(level, ctx.currentTime + (d ? 0.3 : 1.8));   // dip quickly, come back slowly
  }

  document.addEventListener('visibilitychange', () => { if (!ctx) return; document.hidden ? ctx.suspend() : on && ctx.resume(); });
  window.HPM_MUSIC = { _dbg: () => ({ state: ctx && ctx.state, gain: master && master.gain.value, step }), start, stop, duck, toggle: () => (on ? stop() : start()), get on() { return on; } };
})();
