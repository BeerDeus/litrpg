/* Ambiances et bruitages synthétisés (WebAudio), aucun fichier son.
   Son.ambiance(nom) · Son.bascule() · Son.fx(nom) · Son.actif. Un nom inconnu ne fait rien. */
(function () {
  'use strict';
  let ctx, maitre, echo, bruits, actif = false, voulue = 'silence', scene = null, dodo = 0;
  const H = (a, b) => a + Math.random() * (b - a), un = l => l[Math.random() * l.length | 0], midi = n => 440 * Math.pow(2, (n - 69) / 12);

  /* ---------- Socle ---------- */
  function init() {
    if (ctx) return; ctx = new (window.AudioContext || window.webkitAudioContext)();
    maitre = ctx.createGain(); maitre.gain.value = 0; const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -14; lim.knee.value = 10; lim.ratio.value = 8; lim.attack.value = .004; lim.release.value = .22; maitre.connect(lim).connect(ctx.destination);
    const sr = ctx.sampleRate; bruits = {};
    for (const n of ['blanc', 'rose', 'brun']) {
      const N = sr * 5 | 0, F = sr * .25 | 0, b = ctx.createBuffer(2, N, sr);
      for (let c = 0; c < 2; c++) {
        const d = b.getChannelData(c), x = new Float32Array(N + F); let l = 0, p0 = 0, p1 = 0, p2 = 0, max = 0;
        for (let i = 0; i < N + F; i++) { const w = Math.random() * 2 - 1; if (n === 'brun') { l = (l + .02 * w) / 1.02; x[i] = l; } else if (n === 'rose') { p0 = .99765 * p0 + w * .099; p1 = .963 * p1 + w * .2965; p2 = .57 * p2 + w * 1.0527; x[i] = p0 + p1 + p2 + w * .1848; } else x[i] = w; }
        /* raccord en fondu : la boucle ne s'entend pas */
        for (let i = 0; i < N; i++) { d[i] = i < F ? x[i] * Math.sin(i / F * Math.PI / 2) + x[N + i] * Math.cos(i / F * Math.PI / 2) : x[i]; max = Math.max(max, Math.abs(d[i])); }
        for (let i = 0; i < N; i++) d[i] /= max;
      } bruits[n] = b;
    }
    const R = sr * 2.8 | 0, ir = ctx.createBuffer(2, R, sr); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let l = 0; for (let i = 0; i < R; i++) { const k = i / R; l += ((Math.random() * 2 - 1) - l) * (.75 - .6 * k); d[i] = l * Math.pow(1 - k, 2.6) * Math.min(1, i / (sr * .012)); } }
    echo = ctx.createConvolver(); echo.buffer = ir; const e = ctx.createGain(); e.gain.value = .9; echo.connect(e).connect(maitre);
  }
  const gain = (v, vers) => { const g = ctx.createGain(); g.gain.value = v; if (vers) g.connect(vers); return g; };
  const filtre = (type, f, q, vers) => { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q || .7; if (vers) x.connect(vers); return x; };
  function pan(v, vers) { if (!ctx.createStereoPanner) return vers; const p = ctx.createStereoPanner(); p.pan.value = v; p.connect(vers); return p; }
  /* sortie d'un son bref : part directe + part d'écho, débranchée à la fin */
  function sortie(s, o) { const g = gain(1, o.vers || maitre), t = [g]; if (o.echo) { const e = gain(o.echo, o.versEcho || echo); g.connect(e); t.push(e); } const p = o.pan ? pan(o.pan, g) : g; if (p !== g) t.push(p); s.addEventListener('ended', () => t.forEach(x => x.disconnect())); return p; }
  let niveau = 1; const env = (p, t, g, a, d) => { g *= niveau; p.setValueAtTime(0, t); p.linearRampToValueAtTime(g, t + a); p.setTargetAtTime(0, t + a, d / 4); };
  /* note : { a attaque, d chute, vib, vers glisse, type, echo, pan, lp } */
  function note(t, f, g, o = {}) {
    const { a = .006, d = .5, type = 'sine' } = o, s = ctx.createOscillator(), e = ctx.createGain(); s.type = type; s.frequency.setValueAtTime(f, t); if (o.glisse) s.frequency.exponentialRampToValueAtTime(o.glisse, t + (o.dg || d)); if (o.detune) s.detune.value = o.detune;
    env(e.gain, t, g, a, d); const out = sortie(s, o); let c = s.connect(e); if (o.lp) c = c.connect(filtre('lowpass', o.lp, .6)); c.connect(out); s.start(t); s.stop(t + a + d * 1.9); return s;
  }
  /* souffle : bouffée de bruit filtré */
  function souffle(t, g, o = {}) {
    const { a = .003, d = .1, type = 'bandpass', f = 1000, q = 1, n = 'blanc' } = o, s = ctx.createBufferSource(), e = ctx.createGain(), k = filtre(type, f, q); s.buffer = bruits[n]; s.loop = true;
    if (o.glisse) { k.frequency.setValueAtTime(f, t); k.frequency.exponentialRampToValueAtTime(o.glisse, t + (o.dg || a + d)); } env(e.gain, t, g, a, d); s.connect(k).connect(e).connect(sortie(s, o)); s.start(t, H(0, 4)); s.stop(t + a + d * 1.9); return s;
  }
  const partiels = (t, f, g, l, o = {}) => l.forEach(([r, k, d]) => note(t, f * r, g * k, { d, a: .003, ...o }));
  const CLOCHE = [[.5, .5, 7], [1, 1, 5.5], [1.19, .55, 4], [1.5, .35, 3], [2, .6, 2.6], [2.74, .3, 1.8], [3.76, .2, 1.1], [5.1, .12, .6]];
  const cloche = (t, f = 131, g = .2, o) => { partiels(t, f, g, CLOCHE, { echo: .4, ...o }); souffle(t, g * .5, { f: f * 14, q: 2, d: .05, ...o }); };
  /* fêlée : partiels désaccordés qui grincent et s'éteignent trop tôt */
  const felee = (t, f, g, o) => { partiels(t, f, g, [[.5, .4, 4], [.507, .4, 3.6], [1, .8, 2.6], [1.031, .8, 2.4], [1.26, .5, 1.6], [2.08, .5, 1.1], [2.17, .45, 1], [3.31, .3, .5]], { echo: .5, ...o }); note(t, f * 1.015, g * .25, { type: 'sawtooth', d: .9, lp: f * 6, echo: .4, ...o }); };
  const verre = (t, f, g, o) => partiels(t, f, g, [[1, 1, .7], [2.32, .5, .4], [4.25, .25, .2]], o);
  const bois = (t, f, g, o) => { souffle(t, g, { f, q: 7, d: .07, ...o }); souffle(t, g * .7, { f: f * 2.4, q: 5, d: .035, ...o }); note(t, f * .5, g * .35, { d: .06, ...o }); };
  const peau = (t, f, g, o) => { note(t, f * 2.2, g, { glisse: f, dg: .09, d: .5, a: .002, ...o }); note(t, f * 5.2, g * .22, { glisse: f * 3.4, dg: .05, a: .002, ...o, d: .09, type: 'triangle' }); souffle(t, g * .4, { type: 'lowpass', f: 1000, ...o, d: .06 }); };

  /* ---------- Une ambiance : un bus, ses sources, ses minuteurs ---------- */
  function ouvrir(nom) {
    const bus = gain(0, maitre), res = gain(1, echo), src = [], aux = [bus, res], rythmes = []; bus.gain.setValueAtTime(0, ctx.currentTime); bus.gain.linearRampToValueAtTime(1, ctx.currentTime + 1.2); let min = [];
    const S = {
      vers: bus, versEcho: res,
      n: (t, f, g, o) => note(t, f, g, { vers: bus, versEcho: res, ...o }), s: (t, g, o) => souffle(t, g, { vers: bus, versEcho: res, ...o }), o: (o = {}) => ({ vers: bus, versEcho: res, ...o }),
      /* oscillation lente d'un paramètre */
      lfo(p, f, k) { const l = ctx.createOscillator(), g = gain(k); l.frequency.value = f; l.connect(g).connect(p); l.start(ctx.currentTime); src.push(l); aux.push(g); },
      nappe(n, type, f, q, g, o = {}) { const s = ctx.createBufferSource(), k = filtre(type, f, q), e = gain(g); s.buffer = bruits[n]; s.loop = true; s.connect(k).connect(e).connect(bus); if (o.echo) { const x = gain(o.echo, res); e.connect(x); aux.push(x); } s.start(0, H(0, 4)); src.push(s); aux.push(k, e); if (o.f) S.lfo(k.frequency, o.f[0], o.f[1]); if (o.g) S.lfo(e.gain, o.g[0], o.g[1]); return { k, e }; },
      ton(f, g, type = 'sine', o = {}) { const s = ctx.createOscillator(), e = gain(g); s.type = type; s.frequency.value = f; let c = s; if (o.lp) { const k = filtre('lowpass', o.lp, o.q || .7); c = s.connect(k); aux.push(k); } c.connect(e); const p = o.pan ? pan(o.pan, bus) : bus; e.connect(p); if (o.echo) { const x = gain(o.echo, res); e.connect(x); aux.push(x); } s.start(); src.push(s); aux.push(e); if (p !== bus) aux.push(p); if (o.g) S.lfo(e.gain, o.g[0], o.g[1]); if (o.v) S.lfo(s.frequency, o.v[0], o.v[1]); return { s, e }; },
      /* fn(t) après un délai au hasard, encore et encore */
      hasard(a, b, fn, d) { rythmes.push({ proch: ctx.currentTime + (d ?? H(a * .3, b * .7)), pas: () => H(a, b), fn }); },
      mesure(p, fn, d = .15) { let i = 0; rythmes.push({ proch: ctx.currentTime + d, pas: () => p, fn: t => fn(t, i++) }); }
    };
    AMB[nom](S);
    const tic = () => { const t = ctx.currentTime; rythmes.forEach(r => { let k = 0; while (r.proch < t + .45 && k++ < 8) { if (r.proch > t - .3) r.fn(Math.max(r.proch, t + .02)); r.proch += r.pas(); } }); };
    const marche = () => { if (!min.length && rythmes.length) { tic(); min.push(setInterval(tic, 160)); } }, arret = () => { min.forEach(clearInterval); min = []; };
    if (!document.hidden) marche();
    return { nom, marche, arret, fermer(d = 1) { arret(); const t = ctx.currentTime; for (const g of [bus, res]) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + d); } src.forEach(s => { try { s.stop(t + d + .05); } catch (e) { } }); if (src[0]) src[0].onended = () => aux.forEach(x => x.disconnect()); else setTimeout(() => aux.forEach(x => x.disconnect()), d * 1000 + 100); } };
  }

  /* murmure d'une foule : quelques voix sans mots */
  function voix(S, n, g, f = [95, 215], lp = 1100) {
    for (let i = 0; i < n; i++) {
      const p = H(-.8, .8), b = H(...f), v = S.ton(b, 0, 'sawtooth', { lp: H(.5, 1) * lp, q: 3.5, pan: p, echo: .35 }); let suite = 0;
      S.hasard(.17, .3, t => { if (suite-- <= 0) { suite = H(4, 14) | 0; v.e.gain.setTargetAtTime(0, t, .08); return; } v.s.frequency.setTargetAtTime(b * H(.88, 1.2), t, .05); v.e.gain.setTargetAtTime(g * H(.25, 1), t, .03); v.e.gain.setTargetAtTime(g * .12, t + .1, .05); }, H(0, 2));
    }
  }
  const goutte = (S, t, g, e = .7) => { const f = H(650, 1500); S.n(t, f, g, { glisse: f * 1.5, dg: .05, d: .11, a: .002, echo: e, pan: H(-.7, .7) }); if (Math.random() < .4) S.n(t + H(.09, .16), f * 1.3, g * .5, { glisse: f * 1.9, dg: .04, d: .08, a: .002, echo: e }); };
  const accord = (S, t, notes, g, d, o = {}) => notes.forEach((n, i) => { for (const k of [-6, 6]) S.n(t, midi(n), g / notes.length, { type: 'sawtooth', a: d * .3, d: d * 1.5, detune: k + H(-2, 2), lp: 520 + i * 130, echo: .5, pan: (i % 2 ? 1 : -1) * k / 14, ...o }); });

  const AMB = {
    silence() { },
    vent(S) { S.nappe('rose', 'bandpass', 380, .8, .34, { f: [.07, 170], g: [.11, .1] }); S.nappe('blanc', 'bandpass', 1250, 6, .028, { f: [.053, 420], g: [.09, .018] }); S.nappe('brun', 'lowpass', 160, .6, .28); S.hasard(5, 11, t => S.s(t, H(.06, .13), { n: 'rose', f: H(280, 420), glisse: H(600, 900), q: 1.2, a: H(1.2, 2), d: H(2, 4), pan: H(-.7, .7) })); },
    pluie(S) { S.nappe('blanc', 'highpass', 2600, .5, .032, { g: [.09, .008] }); S.nappe('rose', 'bandpass', 900, .5, .13, { g: [.06, .03] }); S.nappe('brun', 'lowpass', 240, .7, .2); S.hasard(.05, .22, t => S.s(t, H(.01, .05), { f: H(1600, 5200), q: 6, d: H(.015, .05), pan: H(-1, 1) })); S.hasard(.5, 1.7, t => goutte(S, t, H(.012, .035), .3)); },
    metro(S) {
      S.nappe('brun', 'lowpass', 110, .8, .42, { g: [.045, .16], echo: .15 }); S.ton(50, .035); S.ton(100, .022, 'triangle'); S.ton(100.4, .008, 'sawtooth', { lp: 2400, g: [.31, .003] });
      const neon = S.nappe('blanc', 'bandpass', 4200, 2.5, 0); S.hasard(2.5, 8, t => { let k = t; for (let i = 0; i < H(3, 11); i++) { neon.e.gain.setTargetAtTime(H(.02, .06), k, .002); neon.e.gain.setTargetAtTime(0, k + H(.01, .05), .006); S.n(k, 100, .03, { type: 'sawtooth', d: .05, lp: 3200 }); k += H(.03, .16); } });
      S.hasard(1.2, 4.5, t => goutte(S, t, H(.03, .075), .9)); S.hasard(16, 30, t => { S.s(t, .3, { n: 'brun', type: 'lowpass', f: 170, a: 3.5, d: 6, echo: .3 }); S.s(t + 1.5, .012, { f: 1900, glisse: 1500, q: 18, a: 2, d: 3, echo: .8 }); }, H(6, 12));
    },
    portail(S) { S.ton(41.2, .1); S.ton(41.65, .1); S.ton(61.9, .06, 'triangle', { g: [.19, .03] }); S.ton(82.7, .07, 'sawtooth', { lp: 520, g: [.45, .035], v: [.13, .5] }); S.nappe('brun', 'bandpass', 210, 2, .22, { f: [.12, 90], g: [.45, .1], echo: .4 }); [622, 831, 1109].forEach((f, i) => S.ton(f, .0035, 'sine', { g: [.07 + i * .043, .003], v: [.21, 3], pan: i - 1, echo: 1.2 })); S.hasard(6, 13, t => S.s(t, H(.05, .09), { n: 'rose', f: 1600, glisse: 180, q: 4, a: 1.6, d: 2.4, echo: .9, pan: H(-.8, .8) })); S.mesure(4.4, t => S.n(t, 36, .1, { a: .5, d: 2.6 })); },
    office(S) {
      S.nappe('rose', 'lowpass', 420, .6, .12, { g: [.1, .012] }); S.ton(120, .009, 'triangle'); S.ton(240.6, .004); voix(S, 4, .035, [105, 230], 900); S.hasard(9, 19, t => { S.n(t, 784, .045, { d: .9, echo: .5 }); S.n(t, 1568, .012, { d: .5, echo: .5 }); S.n(t + .42, 622, .045, { d: 1.2, echo: .5 }); }, 3);
      S.hasard(1.6, 5, t => { const p = H(-.8, .8); for (let i = 0, k = t; i < H(3, 9); i++) { S.s(k, H(.012, .03), { f: H(1800, 3000), q: 3, d: .018, pan: p, echo: .1 }); k += H(.07, .18); } }); S.hasard(6, 15, t => { S.s(t, .09, { type: 'lowpass', f: 420, d: .07, echo: .3, pan: H(-.6, .6) }); S.s(t + .02, .02, { f: 1500, d: .03 }); });
    },
    chambre(S) {
      S.nappe('brun', 'lowpass', 230, .6, .2, { g: [.05, .05] }); S.nappe('rose', 'bandpass', 700, .5, .012); const a = S.ton(50, .03), b = S.ton(100.3, .03, 'triangle'), c = S.ton(150.6, .012, 'triangle'); let on = true;
      S.hasard(11, 19, t => { on = !on; [[a, .03], [b, .03], [c, .012]].forEach(([x, g]) => x.e.gain.setTargetAtTime(on ? g : .001, t, on ? .5 : .16)); if (!on) S.s(t, .035, { type: 'lowpass', f: 300, d: .12 }); });
      S.hasard(9, 20, t => { const k = un([-1, 1]); S.s(t, .055, { n: 'rose', f: 260, glisse: 620, q: .8, a: 2.6, d: 4.2, pan: k * .6 }); }, 4); S.hasard(24, 50, t => { for (let i = 0; i < 6; i++) S.n(t + i * .62, i % 2 ? 392 : 523, .006, { a: .12, d: .6, echo: 1.2, lp: 700, pan: .6 }); });
    },
    morgue(S) { S.nappe('blanc', 'bandpass', 5200, .8, .011, { g: [.08, .004] }); S.nappe('rose', 'lowpass', 300, .7, .11); S.ton(47, .07, 'triangle', { lp: 200, g: [5.8, .02] }); S.ton(94.5, .025, 'sawtooth', { lp: 340, g: [5.8, .008] }); S.ton(100, .006, 'sawtooth', { lp: 1800 }); S.ton(2210, .0012, 'sine', { v: [.17, 5], echo: 1 }); S.hasard(7, 17, t => verre(t, H(1500, 2600), .016, S.o({ echo: 1.1, pan: H(-.7, .7) }))); S.hasard(12, 24, t => { S.s(t, .1, { type: 'lowpass', f: 240, d: .22, echo: .6 }); S.s(t + .1, .03, { f: 700, glisse: 420, q: 6, a: .05, d: .4, echo: .6 }); }); S.hasard(3, 8, t => goutte(S, t, .018, .8)); },
    traboule(S) {
      S.nappe('brun', 'lowpass', 200, .7, .2, { g: [.06, .05] }); S.nappe('rose', 'bandpass', 340, 3, .035, { f: [.05, 80], echo: .5 });
      S.hasard(7, 13, t => { const n = H(5, 11) | 0, pas = H(.5, .66), sens = un([-1, 1]), g = H(.12, .24); for (let i = 0; i < n; i++) { const k = t + i * pas + H(-.02, .02), v = g * (.35 + .65 * Math.sin((i + .6) / n * Math.PI)), p = sens * (i / n * 1.4 - .7); S.s(k, v, { type: 'lowpass', f: 520, d: .07, echo: 1.3, pan: p }); S.s(k + .055, v * .4, { f: 1400, q: 2, d: .03, echo: 1.3, pan: p }); } }, 2);
      S.hasard(2.5, 7, t => goutte(S, t, H(.015, .04), 1.1)); S.hasard(15, 30, t => { S.s(t, .02, { f: 420, glisse: 560, q: 22, a: .5, d: .6, echo: 1.2, pan: .5 }); S.s(t + 1.1, .09, { type: 'lowpass', f: 260, d: .16, echo: 1.4, pan: .5 }); });
    },
    marche(S) { S.nappe('rose', 'bandpass', 520, .5, .085, { g: [.13, .02] }); S.nappe('brun', 'lowpass', 180, .7, .14); voix(S, 7, .05, [90, 250], 1300); S.hasard(.7, 3, t => verre(t, H(1700, 4200), H(.008, .024), S.o({ echo: .35, pan: H(-.9, .9) }))); S.hasard(1.5, 5, t => bois(t, H(260, 620), H(.08, .18), S.o({ echo: .3, pan: H(-.9, .9) }))); S.hasard(6, 14, t => { for (let i = 0; i < H(3, 7); i++) verre(t + i * H(.05, .09), H(3000, 5200), .009, S.o({ echo: .3 })); }); },
    atelier(S) {
      S.nappe('brun', 'lowpass', 240, .6, .15); S.nappe('rose', 'bandpass', 900, .6, .014); const f = S.ton(587, .004, 'sawtooth', { lp: 1700, q: 5, v: [5.2, 1.8], g: [.09, .003], echo: 1 }); S.ton(293.4, .007, 'triangle', { g: [.07, .004], echo: .6 }); S.hasard(7, 14, t => { f.s.frequency.setTargetAtTime(587 * un([.94, 1.06, 1.12, .89]), t, 1.2); f.s.frequency.setTargetAtTime(587, t + 4, 1.5); });
      /* bis — tan — claque — pan */
      S.mesure(1.72, (t, i) => { if (i % 9 === 7 || i % 9 === 8) return; const h = () => H(-.012, .012); bois(t + h(), 330, .3, S.o({ echo: .25, pan: -.35 })); S.s(t + .3, .045, { f: 700, glisse: 2600, q: 1.5, a: .12, d: .12, pan: .1 }); bois(t + .56 + h(), 460, .26, S.o({ echo: .25, pan: .4 })); bois(t + .84 + h(), 210, .5, S.o({ echo: .35 })); S.s(t + .84, .06, { type: 'lowpass', f: 700, d: .05 }); bois(t + 1.12 + h(), 270, .22, S.o({ echo: .3, pan: -.2 })); }, .6);
      S.hasard(5, 12, t => S.s(t, .025, { f: H(300, 500), glisse: H(520, 800), q: 24, a: .4, d: .5, echo: .5, pan: H(-.6, .6) }));
    },
    brasier(S) { S.nappe('rose', 'bandpass', 300, 1, .3, { f: [.09, 140], g: [.13, .1] }); S.nappe('brun', 'lowpass', 120, .8, .42, { g: [.07, .12] }); S.nappe('blanc', 'bandpass', 900, 8, .03, { f: [.06, 300], g: [.17, .02], echo: .5 }); S.ton(55, .05, 'sawtooth', { lp: 170, g: [.21, .02] }); S.ton(58.3, .035, 'sawtooth', { lp: 170, g: [.16, .02] }); S.hasard(.04, .4, t => S.s(t, H(.04, .22), { f: H(900, 4200), q: 3, d: H(.008, .035), pan: H(-.9, .9) })); S.hasard(9, 15, t => felee(t, 104, .13, S.o({ pan: H(-.3, .3) })), 1.5); S.hasard(5, 12, t => S.s(t, .13, { type: 'lowpass', f: 150, n: 'brun', a: .8, d: 3 })); },
    systeme(S) {
      [[164.8, .032, -.4], [165.3, .032, .4], [246.9, .02, .2], [370, .012, -.3], [554.4, .005, .5]].forEach(([f, g, p], i) => S.ton(f, g, i < 2 ? 'triangle' : 'sine', { pan: p, g: [.05 + i * .031, g * .5], echo: .6 })); S.ton(82.4, .05); S.nappe('blanc', 'bandpass', 3400, 9, .007, { f: [.11, 1500], echo: .8 });
      S.hasard(2.2, 6, t => { const b = un([1318.5, 1480, 1975.5, 2217.5]); for (let i = 0; i < un([1, 2, 3, 4]); i++) S.n(t + i * .11, b * un([1, 1.5, .75, 1.125]), .008, { type: 'triangle', d: .16, a: .004, echo: 1, pan: H(-.7, .7) }); }); S.mesure(7.5, (t, i) => { const c = [[52, 59, 66], [50, 57, 66], [48, 59, 64], [50, 57, 64]][i % 4]; c.forEach((n, j) => S.n(t, midi(n), .025, { a: 2.4, d: 6, echo: .7, pan: (j - 1) * .5 })); });
    },
    montagne(S) {
      S.nappe('rose', 'bandpass', 420, .6, .15, { f: [.06, 150], g: [.08, .06] }); S.nappe('blanc', 'bandpass', 2100, .8, .009, { g: [.12, .005] });
      const clar = [523, 587, 659, 440, 784].map(f => [f * H(.98, 1.02), H(-.85, .85), H(.3, 1)]); S.hasard(.7, 3.2, t => { const [f, p, v] = un(clar), n = un([1, 1, 2, 3]); for (let i = 0, k = t; i < n; i++) { partiels(k, f, .075 * v * H(.5, 1), [[1, 1, .8], [1.52, .5, .5], [2.44, .6, .35], [3.9, .25, .16]], S.o({ echo: .7, pan: p, a: .002 })); S.s(k, .02 * v, { f: f * 5, q: 3, d: .02, pan: p, echo: .5 }); k += H(.22, .45); } });
      S.hasard(9, 20, t => { for (let i = 0, k = t; i < H(4, 9); i++) { const f = H(3100, 4300); S.n(k, f, .006, { glisse: f * H(.82, 1.2), dg: .07, d: .08, a: .008, echo: .5, pan: .5 }); k += H(.08, .17); } });
    },
    combat(S) {
      const N = 60 / 95, D = N / 4; S.ton(36.7, .1, 'sine'); S.ton(73.4, .05, 'sawtooth', { lp: 210, g: [N ? 95 / 240 : 1, .025] }); S.ton(77.8, .022, 'sawtooth', { lp: 260, g: [.11, .018] }); S.nappe('brun', 'lowpass', 140, .7, .16);
      const bas = [[0, 1], [3, .55], [6, .8], [10, .95], [11, .5], [14, .7]], bas2 = [[0, 1], [3, .55], [6, .8], [8, .6], [10, .95], [12, .75], [13, .6], [14, .85], [15, .95]], cord = [0, 0, 12, 0, 1, 0, 12, 0, 0, 0, 12, 0, 3, 1, 0, 1];
      S.mesure(N * 4, (t, m) => {
        const p = m % 4, fin = p === 3; (fin ? bas2 : bas).forEach(([k, v]) => peau(t + k * D, 46, .34 * v, S.o({ echo: .22 }))); [4, 12].forEach(k => { peau(t + k * D, 88, .17, S.o({ echo: .4, pan: -.3 })); S.s(t + k * D, .1, { f: 1900, q: .8, d: .13, echo: .5, pan: -.2 }); });
        for (let k = 0; k < 16; k++) { S.s(t + k * D, k % 4 ? .012 : .024, { type: 'highpass', f: 6500, d: .025, pan: k % 2 ? .4 : -.4 }); if (p > 0 || m > 3) S.n(t + k * D, midi(38 + cord[k]), (k % 4 ? .045 : .075), { type: 'sawtooth', d: .13, a: .004, lp: 420 + (m % 8) * 60, pan: .15, echo: .15 }); }
        if (p === 1) peau(t + 7 * D, 120, .1, S.o({ pan: .5, echo: .4 })); if (fin) { S.s(t, .05, { f: 300, glisse: 3200, dg: N * 4, q: 1.4, a: N * 3.7, d: .12, echo: .4 }); [10, 11, 13, 15].forEach((k, i) => peau(t + k * D, 130 - i * 14, .13, S.o({ pan: .5 - i * .3, echo: .35 }))); } if (p === 0) { [62, 63, 69].forEach((n, i) => S.n(t, midi(n), .016, { type: 'sawtooth', a: 1.4, d: 3.6, lp: 900, echo: .8, pan: i * .5 - .5 })); S.s(t, .06, { type: 'highpass', f: 3500, d: 1.2, a: .003, echo: .5 }); }
      }, .12);
    },
    titre(S) {
      S.nappe('rose', 'bandpass', 420, .7, .03, { f: [.05, 160], g: [.07, .015] }); const P = 8.4, acc = [[38, 50, 57, 60, 65], [34, 46, 53, 57, 62], [41, 48, 57, 60, 64], [36, 48, 55, 62, 64], [31, 43, 55, 58, 62], [38, 50, 53, 57, 64], [34, 46, 53, 60, 62], [33, 45, 52, 57, 61]], mel = [[[1, 77], [3.2, 76], [5.2, 72]], [[1, 74], [4.2, 69]], [[1, 72], [2.6, 76], [5.2, 79]], [[1.4, 74], [4.6, 72]], [[1, 70], [3.2, 74], [5.2, 77]], [[1.6, 76], [4.4, 69]], [[1, 74], [3.4, 77], [5.4, 81]], [[1.2, 76], [4.2, 73]]];
      const piano = (t, f, g, p) => { partiels(t, f, g, [[1, 1, 3], [2.002, .32, 1.8], [3.01, .1, .9], [4.03, .04, .5]], S.o({ echo: .8, pan: p, a: .012 })); };
      S.mesure(P, (t, i) => { const k = i % 8, a = acc[k]; accord(S, t, a.slice(1), .15, P); S.n(t, midi(a[0]), .085, { a: 1.6, d: P }); if (i) mel[k].forEach(([b, n]) => piano(t + b * P / 8 + H(0, .05), midi(n), .05 * H(.75, 1), H(-.3, .3))); if (k % 4 === 0) cloche(t + .1, 73.4, .02, S.o({ echo: 1 })); }, .3);
    }
  };

  /* ---------- Bruitages ---------- */
  const FX = {
    coup(t) { souffle(t, .28, { f: 2600, glisse: 500, q: .9, a: .02, d: .1, echo: .1 }); peau(t + .05, 62, .5, { d: .3, echo: .12 }); souffle(t + .05, .3, { type: 'lowpass', f: 1500, d: .07 }); souffle(t + .055, .1, { f: 3800, q: 1.5, d: .04 }); },
    mal(t) { peau(t, 48, .55, { d: .45 }); note(t, 155, .16, { type: 'sawtooth', glisse: 62, dg: .3, d: .3, lp: 700 }); souffle(t, .28, { type: 'lowpass', f: 600, d: .16 }); note(t + .02, 1170, .02, { a: .05, d: 1.3 }); },
    parade(t) { partiels(t, 1180, .13, [[1, 1, .7], [1.47, .8, .5], [2.09, .7, .4], [2.76, .5, .25], [4.1, .35, .12]], { echo: .35 }); souffle(t, .28, { type: 'highpass', f: 2800, d: .03 }); peau(t, 95, .22, { d: .12 }); },
    competence(t) { souffle(t, .16, { f: 300, glisse: 4800, dg: .5, q: 1.6, a: .38, d: .25, echo: .5 }); [62, 69, 74, 81, 86].forEach((n, i) => note(t + .07 * i, midi(n), .055, { type: 'triangle', d: .7, a: .01, echo: .7, pan: i % 2 ? .4 : -.4 })); peau(t + .42, 44, .42, { d: .7, echo: .4 }); souffle(t + .42, .1, { type: 'highpass', f: 3000, d: .5, echo: .5 }); },
    niveau(t) { [62, 66, 69, 74, 78, 81].forEach((n, i) => { note(t + i * .085, midi(n), .1, { type: 'triangle', d: .8, echo: .6 }); note(t + i * .085, midi(n + 12), .03, { d: .5, echo: .6 }); }); [62, 69, 74, 78].forEach((n, i) => note(t + .5, midi(n), .055, { type: 'sawtooth', a: .15, d: 2, lp: 1400, echo: .6, pan: i / 2 - .75 })); peau(t + .5, 55, .32, { d: .8, echo: .3 }); souffle(t + .1, .05, { f: 1200, glisse: 7000, q: 1, a: .4, d: .9, echo: .5 }); },
    note(t) { note(t, 880, .09, { d: .5, echo: .45 }); note(t + .015, 1320, .035, { d: .35, echo: .45 }); },
    sys(t) { souffle(t, .07, { f: 900, glisse: 5200, dg: .16, q: 2, a: .1, d: .09, echo: .3 }); note(t, 220, .09, { glisse: 440, dg: .12, d: .2, lp: 1200 }); [[0.05, 1108.7], [.12, 1661.2]].forEach(([k, f]) => { note(t + k, f, .055, { type: 'triangle', d: .28, a: .004, echo: .5 }); note(t + k, f * 2.01, .018, { d: .16, echo: .5 }); }); },
    mort(t) { felee(t, 82.4, .2, { echo: .6 }); note(t, 110, .2, { type: 'sawtooth', glisse: 27.5, dg: 3, a: .05, d: 3.2, lp: 420, echo: .3 }); peau(t, 38, .45, { d: 1.4 }); [61, 62].forEach(n => note(t + .3, midi(n), .03, { type: 'sawtooth', a: .8, d: 3, lp: 800, echo: .8, glisse: midi(n - 1), dg: 3.5 })); },
    porte(t) { souffle(t, .09, { f: 380, glisse: 620, dg: .5, q: 26, a: .25, d: .35, echo: .4 }); note(t, 92, .035, { type: 'sawtooth', glisse: 128, dg: .5, a: .15, d: .45, lp: 900, echo: .4 }); souffle(t + .62, .5, { type: 'lowpass', f: 330, d: .16, echo: .5 }); peau(t + .62, 52, .4, { d: .3, echo: .3 }); souffle(t + .66, .08, { f: 1900, q: 4, d: .03, echo: .4 }); },
    declic(t) { souffle(t, .24, { f: 3100, q: 3, d: .014, a: .001 }); note(t, 1250, .05, { d: .03, a: .001 }); souffle(t + .038, .17, { f: 1900, q: 4, d: .02, a: .001, echo: .12 }); note(t + .038, 420, .07, { d: .04, a: .001 }); },
    page(t) { souffle(t, .09, { f: 1800, glisse: 4600, q: .7, a: .09, d: .13 }); for (let i = 0; i < 7; i++) souffle(t + .03 + i * H(.022, .034), H(.02, .06), { type: 'highpass', f: H(2500, 5000), d: .014 }); souffle(t + .24, .05, { f: 900, q: .8, d: .06 }); },
    coeur(t) { peau(t, 42, .5, { d: .2 }); peau(t + .25, 52, .32, { d: .16 }); },
    cloche(t) { cloche(t, 131, .19); note(t, 65.4, .1, { d: 6, a: .01 }); },
    sms(t) { for (const k of [0, .24]) { note(t + k, 164, .06, { type: 'square', a: .008, d: .16, lp: 620 }); note(t + k, 82, .1, { a: .008, d: .17 }); } note(t + .5, 1046.5, .07, { type: 'triangle', d: .28, echo: .25 }); note(t + .6, 1396.9, .07, { type: 'triangle', d: .45, echo: .25 }); },
    victoire(t) { [[0, [50, 57, 62, 65]], [.55, [48, 55, 64, 67]], [1.1, [50, 57, 66, 69, 74]]].forEach(([k, l], j) => { l.forEach((n, i) => { for (const d of [-5, 5]) note(t + k, midi(n), .045, { type: 'sawtooth', detune: d, a: .03, d: j === 2 ? 3 : .65, lp: 1500, echo: .5, pan: i / 2.5 - .7 }); }); peau(t + k, 50, .36, { d: j === 2 ? 1.2 : .4, echo: .35 }); }); [74, 78, 81, 86].forEach((n, i) => note(t + 1.15 + i * .1, midi(n), .045, { type: 'triangle', d: 1.4, echo: .7 })); souffle(t + 1.1, .06, { type: 'highpass', f: 4000, d: 1.4, echo: .5 }); },
    de(t) { [0, .07, .15, .26].forEach((k, i) => bois(t + k, H(700, 1300), .12 - i * .02)); }
  };

  /* ---------- Commandes ---------- */
  const a = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  function jouer() { if (!actif || (scene && scene.nom === voulue)) return; if (scene) scene.fermer(1); scene = ouvrir(voulue); }
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) { scene && scene.arret(); ctx.suspend(); } else if (actif) { ctx.resume(); scene && scene.marche(); } });
  window.Son = {
    get actif() { return actif; },
    ambiance(n) { n = n || 'silence'; if (!a(AMB, n)) return; voulue = n; jouer(); },
    bascule() {
      actif = !actif; clearTimeout(dodo); if (actif) init(); if (!ctx) return actif; const t = ctx.currentTime, g = maitre.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t);
      if (actif) { ctx.resume(); g.linearRampToValueAtTime(.8, t + .4); jouer(); } else { g.linearRampToValueAtTime(0, t + .35); if (scene) { scene.fermer(.35); scene = null; } dodo = setTimeout(() => ctx.suspend(), 700); } return actif;
    },
    fx(n) { if (!actif || document.hidden || !a(FX, n)) return; niveau = { note: 1.6, sys: 2, declic: 1.9, page: 2.4, sms: 1.7, de: 2 }[n] || .9; FX[n](ctx.currentTime + .012); niveau = 1; }
  };
})();
