/* Ambiances synthétisées (WebAudio), aucun fichier son. */
(function () {
  'use strict';
  let ctx, out, nodes = [], timers = [], actuel = '', actif = false;
  function init() { if (ctx) return; ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.gain.value = .5; out.connect(ctx.destination); }
  function bruit(type, freq, gain, lfo) {
    const len = ctx.sampleRate * 3, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let last = 0; for (let i = 0; i < len; i++) { last = (last + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = buf; s.loop = true; f.type = type; f.frequency.value = freq; g.gain.value = gain;
    s.connect(f).connect(g).connect(out); s.start(); nodes.push(s);
    if (lfo) { const o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.value = lfo; og.gain.value = freq * .5; o.connect(og).connect(f.frequency); o.start(); nodes.push(o); }
  }
  function ton(freq, gain, dur, type, delai) {
    const t = ctx.currentTime + (delai || 0), o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.value = freq; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(out); o.start(t); o.stop(t + dur + .1);
  }
  function bourdon(freq, gain) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = freq; g.gain.value = gain; o.connect(g).connect(out); o.start(); nodes.push(o); }
  const chaque = (min, max, fn) => { const boucle = () => { timers.push(setTimeout(() => { fn(); boucle(); }, min + Math.random() * (max - min))); }; boucle(); };
  const cloche = () => [1, 2.01, 2.76, 3.9, 5.4].forEach((r, i) => ton(110 * r, .28 / (i + 1), 6 - i));
  const ambiances = {
    vent: () => { bruit('bandpass', 420, .7, .08); },
    pluie: () => { bruit('highpass', 1800, .25); bruit('lowpass', 500, .4); },
    feu: () => { bruit('lowpass', 260, .7, .3); chaque(60, 500, () => ton(900 + Math.random() * 2500, .03 + Math.random() * .05, .04, 'square')); },
    taverne: () => { bruit('lowpass', 420, .5, .7); chaque(300, 1400, () => ton(150 + Math.random() * 200, .025, .25, 'triangle')); },
    goutte: () => { bruit('lowpass', 180, .8); chaque(700, 3200, () => { const f = 700 + Math.random() * 900; ton(f, .1, .25); ton(f * 1.5, .03, .2, 'sine', .12); }); },
    caveau: () => { bourdon(55, .14); bourdon(55.6, .14); bruit('lowpass', 140, .6, .05); },
    cloche: () => { bruit('lowpass', 220, .5, .06); cloche(); chaque(9000, 9500, cloche); },
    aube: () => { bruit('lowpass', 600, .2); [220, 277, 330].forEach(f => bourdon(f, .025)); chaque(1500, 5000, () => ton(2000 + Math.random() * 1200, .03, .15)); }
  };
  function stop() { nodes.forEach(n => { try { n.stop(); } catch (e) { } }); nodes = []; timers.forEach(clearTimeout); timers = []; }
  window.Son = {
    ambiance(n) { if (n === actuel) return; actuel = n; if (!actif) return; stop(); if (ambiances[n]) ambiances[n](); },
    bascule() { actif = !actif; if (actif) { init(); ctx.resume(); stop(); if (ambiances[actuel]) ambiances[actuel](); } else stop(); return actif; },
    fx(n) {
      if (!actif) return;
      if (n === 'mal') ton(90, .35, .3, 'sawtooth'); else if (n === 'coup') ton(160, .25, .12, 'square');
      else if (n === 'niveau') [440, 554, 659, 880].forEach((f, i) => ton(f, .12, .5, 'triangle', i * .09));
      else if (n === 'note') ton(660, .08, .3); else if (n === 'mort') { cloche(); ton(55, .3, 3, 'sawtooth'); } else if (n === 'de') [0, .07, .15, .26].forEach(t => ton(300 + Math.random() * 500, .08, .05, 'square', t));
    }
  };
})();
