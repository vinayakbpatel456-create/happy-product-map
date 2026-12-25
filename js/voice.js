// Dr. V's voice. She says very little: three lines of hello, then one line the first time you enter each land (js/story.js).
// While she talks the music drops right down. Her words are always on screen too, and the visitor can turn the voice off.
//
// Two ways to hear her:
// 1. Recorded clips (best: a real or natural human voice). Put audio files in audio/voice/ named after their keys
//    in voice-script.csv (hello-1.wav, land-food.wav, ...) and run tools/make-voice-manifest.ps1.
//    Any line without a clip falls back to option 2.
// 2. The browser's own speech engine: the most natural male narrator voice the device has, young and lively, with pauses.
(function () {
  const synth = window.speechSynthesis;
  let voice = null, enabled = localStorage.getItem('hpm.voice') !== 'off', clips = {}, audio = null, watch = null, token = 0, busy = false;

  // one voice for every line, so she always sounds like the same person
  const list = (f) => fetch('audio/voice/' + f, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  list('manifest.json').then((made) => { clips = made; });

  function pick() {
    const vs = synth ? synth.getVoices().filter((v) => /^en/i.test(v.lang)) : [];
    if (!vs.length) return null;
    const score = (v) => {
      let s = 0;
      if (/natural|neural|online/i.test(v.name)) s += 8;
      if (/andrew|brian|christopher|davis|roger|guy|steffan|ryan|thomas|prabhat/i.test(v.name)) s += 6;
      if (/google uk english male|daniel|arthur|ravi|male/i.test(v.name)) s += 3;
      if (/en-(GB|US|IN)/i.test(v.lang)) s += 1;
      if (/female|zira|susan|heera|neerja|aria|jenny|emma|ava|sonia|libby|samantha|google us english$/i.test(v.name)) s -= 10;
      return s;
    };
    return vs.sort((a, b) => score(b) - score(a))[0];
  }
  if (synth) { voice = pick(); synth.onvoiceschanged = () => { voice = pick(); }; }

  // ---------- music: down the moment she starts, back up only after she has really finished ----------
  const duck = (d) => window.HPM_MUSIC && window.HPM_MUSIC.duck(d);
  function hold() {
    clearInterval(watch);
    let quiet = 0;
    duck(true);
    watch = setInterval(() => {
      const talking = busy || (audio && !audio.paused && !audio.ended) || (synth && (synth.speaking || synth.pending));
      quiet = talking ? 0 : quiet + 1;
      if (quiet >= 4) { clearInterval(watch); duck(false); }
      else if (talking) duck(true);   // keep it down, even if the music was started mid-sentence
    }, 250);
  }

  // ---------- speaking ----------
  function say(text, done, key) {
    stop(true);
    if (!enabled || !text) { done && done(); return; }
    const my = ++token, clean = text.replace(/[“”]/g, '"').replace(/’/g, "'");
    busy = true; hold();
    const finish = () => { if (my !== token) return; busy = false; done && done(); };
    if (key && clips[key]) {   // a recorded clip
      audio = new Audio('audio/voice/' + clips[key]);
      audio.onended = audio.onerror = finish;
      audio.play().catch(() => speakSynth(clean, finish, my));
      return;
    }
    speakSynth(clean, finish, my);
  }
  function speakSynth(text, finish, my) {
    if (!synth) { finish(); return; }
    // sentence by sentence, with a breath in between: slower, like someone telling a story
    const parts = []; const re = /[^.!?:;]+[.!?:;]*\s*/g; let m;
    while ((m = re.exec(text))) parts.push({ s: m[0], at: m.index });
    if (!parts.length) parts.push({ s: text, at: 0 });
    let i = 0;
    const next = () => {
      if (my !== token) return;
      if (i >= parts.length) { finish(); return; }
      const p = parts[i++], u = new SpeechSynthesisUtterance(p.s.trim());
      if (voice) { u.voice = voice; u.lang = voice.lang; }
      u.rate = 1.02; u.pitch = 1.1; u.volume = 1;
      u.onend = u.onerror = () => setTimeout(next, 320);
      synth.speak(u);
    };
    next();
  }
  function stop(keepDuck) {
    token++; busy = false;
    if (synth) synth.cancel();
    if (audio) { audio.pause(); audio = null; }
    if (!keepDuck) { clearInterval(watch); duck(false); }
  }
  function set(on) { enabled = on; localStorage.setItem('hpm.voice', on ? 'on' : 'off'); if (!on) stop(); }

  window.HPM_VOICE = { say, stop: () => stop(false), set, get on() { return enabled; }, get speaking() { return busy; }, get available() { return !!synth || Object.keys(clips).length > 0; }, get voiceName() { return voice && voice.name; } };
})();
