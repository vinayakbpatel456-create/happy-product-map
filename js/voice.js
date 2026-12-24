// Dr. V's voice. He speaks only his own story and his point of view: the opening, his thought on entering each land,
// and his lesson when you open a product. While he talks the music drops right down and thins out, and his words
// appear as a caption at the bottom, the spoken word lit up, like a narrated story. The visitor can turn the voice off.
//
// Two ways to hear him:
// 1. Recorded clips (best: a real or natural human voice). Put audio files in audio/voice/ named after their keys
//    in voice-script.csv (intro-1.mp3, land-bath.mp3, take-colgate.mp3, ...) and run tools/make-voice-manifest.ps1.
//    Any line without a clip falls back to option 2.
// 2. The browser's own speech engine: the most natural male narrator voice the device has, young and lively, with pauses.
(function () {
  const synth = window.speechSynthesis;
  let voice = null, enabled = localStorage.getItem('hpm.voice') !== 'off', clips = {}, audio = null, watch = null, token = 0, busy = false;

  // mine.json lists the lines Vinayak recorded himself (tools/record.html): his real voice always comes first
  const list = (f) => fetch('audio/voice/' + f, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  Promise.all([list('manifest.json'), list('mine.json')]).then(([made, mine]) => { clips = { ...made, ...mine }; });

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

  // ---------- music: down the moment he starts, back up only after he has really finished ----------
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

  // ---------- caption ----------
  const cap = () => document.getElementById('caption');
  let words = [];
  function showCaption(text) {
    const el = cap(); if (!el) return;
    const story = document.getElementById('story'), card = document.getElementById('card');
    if ((story && story.classList.contains('show')) || (card && card.classList.contains('open'))) { el.classList.remove('show'); words = []; return; }   // the words are already on screen there
    words = [];
    el.innerHTML = '';
    const re = /\S+/g; let m;
    while ((m = re.exec(text))) {
      const s = document.createElement('span'); s.textContent = m[0];
      words.push({ at: m.index, el: s });
      el.appendChild(s); el.appendChild(document.createTextNode(' '));
    }
    el.classList.add('show');
  }
  function lightWord(charAt) {
    if (!words.length) return;
    let k = 0; while (k + 1 < words.length && words[k + 1].at <= charAt) k++;
    words.forEach((w, i) => { w.el.className = i < k ? 'said' : i === k ? 'now' : ''; });
  }
  function hideCaption() { const el = cap(); if (el) el.classList.remove('show'); words = []; }

  // ---------- speaking ----------
  function say(text, done, key) {
    stop(true);
    if (!enabled || !text) { done && done(); return; }
    const my = ++token, clean = text.replace(/[“”]/g, '"').replace(/’/g, "'");
    busy = true; hold(); showCaption(clean);
    const finish = () => { if (my !== token) return; busy = false; setTimeout(() => { if (my === token) hideCaption(); }, 900); done && done(); };
    if (key && clips[key]) {   // a recorded clip: light the words along with the recording
      audio = new Audio('audio/voice/' + clips[key]);
      audio.ontimeupdate = () => { if (my === token && audio && audio.duration) lightWord(clean.length * audio.currentTime / audio.duration); };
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
      lightWord(p.at);
      u.onboundary = (e) => { if (my === token && e.name !== 'sentence') lightWord(p.at + (p.s.length - p.s.trimStart().length) + e.charIndex); };
      u.onend = u.onerror = () => setTimeout(next, 320);
      synth.speak(u);
    };
    next();
  }
  function stop(keepDuck) {
    token++; busy = false;
    if (synth) synth.cancel();
    if (audio) { audio.pause(); audio = null; }
    if (!keepDuck) { clearInterval(watch); duck(false); hideCaption(); }
  }
  function set(on) { enabled = on; localStorage.setItem('hpm.voice', on ? 'on' : 'off'); if (!on) stop(); }

  window.HPM_VOICE = { say, stop: () => stop(false), set, get on() { return enabled; }, get speaking() { return busy; }, get available() { return !!synth || Object.keys(clips).length > 0; }, get voiceName() { return voice && voice.name; } };
})();
