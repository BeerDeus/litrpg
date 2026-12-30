/* Personnages : corps cousu d'un seul tenant (os + peau), visages et habits dessinés à l'encre. */
import { T, mat, lum, maille, groupe, lueur, alea, toile } from './outils.js';
const PI = Math.PI, { sin, cos, abs, min, max, sign, sqrt } = Math;
const V = (a = 0, b = 0, c = 0) => Array.isArray(a) ? new T.Vector3(...a) : new T.Vector3(a, b, c);
const lisse = (a, b, x) => { const k = min(1, max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const teintes = {}, teinte = (h, k = 1) => { const c = teintes[h] || (teintes[h] = new T.Color(h).toArray()); return c.map(v => min(1, v * k)); };

/* ---------- Couture : nappes, tubes, fusion ---------- */
const OS = ['bassin', 'tronc', 'tete', 'bg', 'ag', 'mg', 'bd', 'ad', 'md', 'jg', 'kg', 'pg', 'jd', 'kd', 'pd', 'pan', 'pag', 'pad', 'queue', 'queue2'], IDX = Object.fromEntries(OS.map((n, i) => [n, i])), BLANC = [.985, .015];
function geometrie(p, uv, c, j, w, ix) {
  const g = new T.BufferGeometry(), f = (n, a, k) => g.setAttribute(n, new T.Float32BufferAttribute(a, k));
  f('position', p, 3); f('uv', uv, 2); f('color', c, 3); g.setAttribute('skinIndex', new T.Uint16BufferAttribute(j, 4)); f('skinWeight', w, 4); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/* f(u,v) -> { p:[xyz], uv, c:[rgb], w:[[os,poids]] } ; ferme : soude le premier et le dernier bord */
export function nappe(nu, nv, f, ferme) {
  const p = [], uv = [], c = [], J = [], W = [], ix = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const s = f(i / nu, j / nv), w = s.w || [['tete', 1]], t = w.reduce((a, x) => a + x[1], 0) || 1; p.push(...s.p); uv.push(...(s.uv || BLANC)); c.push(...(s.c || [1, 1, 1]));
    for (let k = 0; k < 4; k++) { J.push(w[k] ? IDX[w[k][0]] : 0); W.push(w[k] ? w[k][1] / t : 0); }
    if (i < nu && j < nv) { const a = j * (nu + 1) + i, b = a + nu + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  const g = geometrie(p, uv, c, J, W, ix), N = g.attributes.normal;
  if (ferme) for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu, v = V(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, ...v); N.setXYZ(b, ...v); }
  return g;
}
const S = (v, k) => sign(v) * Math.pow(abs(v), k);
/* Anneaux { c:[xyz], r:[rx,rz], k, X, Z, f(a), w, col, v } du haut vers le bas. */
export function tube(an, o = {}) {
  const { n = 12, a0 = -PI, a1 = PI, uv, col = 0xffffff, w } = o, l = [0]; for (let i = 1; i < an.length; i++) l.push(l[i - 1] + V(an[i].c).distanceTo(V(an[i - 1].c)) + 1e-6);
  return nappe(n, an.length - 1, (u, v) => {
    const j = Math.round(v * (an.length - 1)), q = an[j], A = q.a ? q.a[0] : a0, B = q.a ? q.a[1] : a1, a = A + (B - A) * u, X = q.X || [1, 0, 0], Z = q.Z || [0, 0, 1], m = q.f ? q.f(a) : 1, x = q.r[0] * S(sin(a), q.k || 1) * m, z = q.r[1] * S(cos(a), q.k || 1) * m, t = q.v ?? l[j] / l[l.length - 1], P = [0, 1, 2].map(i => q.c[i] + X[i] * x + Z[i] * z), ww = q.w || w;
    return { p: P, uv: uv && [(uv[0] + (uv[2] - uv[0]) * u) / 512, 1 - (uv[1] + (uv[3] - uv[1]) * t) / 512], c: teinte(q.col ?? col, q.t ?? 1), w: typeof ww === 'function' ? ww(P, a) : ww };
  }, !o.ouvert && abs(a1 - a0 - 2 * PI) < .01);
}
/* Tube le long d'une courbe : pts [xyz], r(t) -> [largeur, épaisseur], normale n (référence). */
export function serpent(pts, r, o = {}) {
  const C = new T.CatmullRomCurve3(pts.map(p => V(p)), false, 'centripetal'), m = o.m || 7, an = [];
  for (let i = 0; i <= m; i++) { const t = i / m, P = C.getPoint(t), D = C.getTangent(t), N = o.n ? V(typeof o.n === 'function' ? o.n(P, t) : o.n) : V(0, 0, 1); N.addScaledVector(D, -N.dot(D)); if (N.lengthSq() < 1e-6) N.set(1, 0, 0).addScaledVector(D, -D.x); N.normalize(); const X = N.clone().cross(D), q = r(t); an.push({ c: P.toArray(), r: q, X: X.toArray(), Z: N.toArray(), k: o.k, w: o.poids ? o.poids(t) : o.w, col: o.col, t: typeof o.t === 'function' ? o.t(t) : o.t ?? 1 }); }
  return tube(an, { n: o.n2 || 6, col: o.col, uv: o.uv });
}
/* Géométrie three quelconque -> pièce rigide sur un os. */
export function piece(geo, os, o = {}) {
  const g = geo.index ? geo : geo.clone(), { p = [0, 0, 0], r = [0, 0, 0], e = 1, col = 0xffffff, t = 1 } = o, M = new T.Matrix4().compose(V(p), new T.Quaternion().setFromEuler(new T.Euler(...r)), Array.isArray(e) ? V(e) : V(e, e, e)); g.applyMatrix4(M);
  const n = g.attributes.position.count, c = teinte(col, t); if (!g.index) g.setIndex([...Array(n).keys()]);
  g.setAttribute('color', new T.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => c[i % 3]), 3)); if (!o.uv) g.setAttribute('uv', new T.Float32BufferAttribute(Array.from({ length: n * 2 }, (_, i) => BLANC[i % 2]), 2));
  g.setAttribute('skinIndex', new T.Uint16BufferAttribute(Array.from({ length: n * 4 }, (_, i) => i % 4 ? 0 : IDX[os]), 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(Array.from({ length: n * 4 }, (_, i) => i % 4 ? 0 : 1), 4)); return g;
}
export function fondre(l) {
  const g = new T.BufferGeometry(), noms = ['position', 'normal', 'uv', 'color', 'skinIndex', 'skinWeight'].filter(n => l.every(x => x.attributes[n])); let d = 0; const ix = [];
  for (const x of l) { const I = x.index ? x.index.array : [...Array(x.attributes.position.count).keys()]; for (const i of I) ix.push(i + d); d += x.attributes.position.count; }
  for (const n of noms) { const k = l[0].attributes[n].itemSize, A = n === 'skinIndex' ? Uint16Array : Float32Array, b = new A(d * k); let o = 0; for (const x of l) { b.set(x.attributes[n].array, o); o += x.attributes[n].array.length; } g.setAttribute(n, new T.BufferAttribute(b, k)); }
  g.setIndex(ix); l.forEach(x => x.dispose()); return g;
}
/* Matière : aplats bornés (pas de blanc brûlé sous les projecteurs). */
export function etoffe(couleur = 0xffffff, o = {}) {
  const { borne = .62, ...r } = o, m = mat(couleur, { vertexColors: true, ...r }), av = m.onBeforeCompile;
  m.onBeforeCompile = s => { av(s); s.uniforms.uBorne = { value: borne }; s.fragmentShader = 'uniform float uBorne;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'float mx=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b)); if(mx>uBorne) outgoingLight*=(uBorne+(mx-uBorne)*.22)/mx;\n #include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'etoffe'; return m;
}
const cernes = {};
export const cerne = (e, c = 0x020308) => cernes[e + '|' + c] || (cernes[e + '|' + c] = (() => { const m = new T.MeshBasicMaterial({ color: c, side: T.BackSide }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n transformed += normalize(normal) * ${e.toFixed(4)};`); }; m.customProgramCacheKey = () => 'cerne' + e; return m; })());

/* ---------- Dessin ---------- */
/* Trait d'encre effilé (points, largeur). */
function trait(g, P, l, c = 'rgba(4,5,14,.75)', deux) {
  const C = new T.SplineCurve(P.map(p => new T.Vector2(...p))), n = 14, a = [], b = []; for (let i = 0; i <= n; i++) { const t = i / n, p = C.getPoint(t), d = C.getTangent(t), e = l * .5 * (deux ? sin(PI * min(1, max(0, t * .96 + .02))) : (1 - t * .92) * lisse(0, .12, t + .03)); a.push([p.x - d.y * e, p.y + d.x * e]); b.unshift([p.x + d.y * e, p.y - d.x * e]); }
  g.fillStyle = c; g.beginPath(); a.concat(b).forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.fill();
}
const poly = (g, c, ...P) => { g.fillStyle = c; g.beginPath(); P.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.fill(); };
const rect = (g, c, x, y, l, h) => { g.fillStyle = c; g.fillRect(x, y, l, h); };
const rond = (g, c, x, y, rx, ry = rx) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
const hex = (h, k = 1) => { const c = [16, 8, 0].map(d => min(255, max(0, (h >> d & 255) * k)) | 0); return `rgb(${c})`; };
const OMB = 'rgba(3,4,16,.34)', ENC = 'rgba(3,4,12,.8)', CLA = 'rgba(210,225,255,.16)';
const page = (cle, dessin) => { const k = JSON.stringify(cle); return pages[k] || (pages[k] = toile(512, 512, dessin)); }, pages = {};
/* pose un repère en mètres dans une zone de la planche */
const zone = (g, [x0, y0, x1, y1], ox, l, h, f) => { g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip(); g.translate(x0 + (x1 - x0) * ox, y0); g.scale((x1 - x0) / l, (y1 - y0) / h); f(g); g.restore(); };
const ZT = [0, 0, 344, 256], ZM = [348, 0, 510, 256], ZJ = [0, 260, 250, 510];

const TORSE = {
  simple(g, c) { trait(g, [[0, .02], [.004, .3], [0, .55]], .005); trait(g, [[-.1, .2], [-.05, .27], [-.02, .29]], .012, OMB); trait(g, [[.12, .16], [.06, .25], [.03, .28]], .012, OMB); },
  combat(g, c) {
    for (const s of [-1, 1]) { poly(g, hex(c.h, .6), [s * .02, 0], [s * .1, .05], [s * .075, .3], [s * .1, .56], [s * .24, .56], [s * .2, .3], [s * .24, 0]); trait(g, [[s * .02, .03], [s * .095, .07], [s * .078, .3], [s * .1, .56]], .006, c.or); trait(g, [[s * .02, .2], [s * .06, .25], [s * .075, .34]], .012, OMB); }
    rect(g, c.or, -.003, 0, .006, .56); for (let i = 0; i < 4; i++) trait(g, [[-.07, .3 + i * .05], [0, .315 + i * .05], [.07, .3 + i * .05]], .006, OMB, 1);
  },
  maille(g, c) { for (let i = -24; i < 24; i++) trait(g, [[i * .02, 0], [i * .0195, .56]], .004, OMB); trait(g, [[-.11, .2], [-.04, .28], [.02, .3]], .014, OMB); trait(g, [[.12, .24], [.05, .33], [0, .36]], .014, OMB); rect(g, OMB, -.5, .5, 1, .004); },
  chemise(g, c) {
    rect(g, '#aab4c6', -.5, 0, 1, .56); for (const s of [-1, 1]) { poly(g, hex(c.h), [s * .5, 0], [s * .075, 0], [s * .008, .24], [s * .008, .56], [s * .5, .56]); trait(g, [[s * .075, 0], [s * .008, .24], [s * .008, .56]], .008, ENC); poly(g, '#c4cddb', [0, .03], [s * .08, -.01], [s * .09, .05], [s * .035, .085]); trait(g, [[0, .03], [s * .035, .085], [s * .09, .05]], .005, ENC); trait(g, [[s * .15, .2], [s * .1, .32], [s * .11, .4]], .012, OMB); }
    poly(g, c.or, [-.02, .035], [.02, .035], [.014, .065], [.026, .25], [0, .285], [-.026, .25], [-.014, .065]); trait(g, [[-.018, .068], [.014, .062]], .006, ENC); trait(g, [[.012, .07], [.018, .24]], .012, OMB);
    for (let i = 0; i < 4; i++) rond(g, ENC, .022, .33 + i * .055, .006); rect(g, '#d8dee8', .1, .17, .065, .045); rect(g, '#2f55a8', .1, .17, .065, .013); rect(g, ENC, .108, .19, .02, .018); trait(g, [[.03, .05], [.1, .1], [.132, .17]], .008, '#2f55a8');
  },
  tailleur(g, c) {
    rect(g, '#aeb6c8', -.5, 0, 1, .56); for (const s of [-1, 1]) { poly(g, hex(c.h), [s * .5, 0], [s * .05, 0], [0, .27], [0, .56], [s * .5, .56]); poly(g, hex(c.h, 1.25), [s * .06, 0], [s * .125, .03], [s * .115, .09], [s * .09, .085], [0, .27]); trait(g, [[s * .125, .03], [s * .115, .09], [s * .09, .085], [0, .27]], .006, ENC); trait(g, [[s * .15, .25], [s * .1, .34], [s * .115, .5]], .01, OMB); rect(g, ENC, s > 0 ? .06 : -.14, .43, .08, .005); }
    trait(g, [[0, .26], [.004, .56]], .007, ENC); for (const y of [.31, .37]) rond(g, c.or, .02, y, .009); poly(g, '#b8485a', [-.05, -.01], [.05, -.01], [.02, .06], [.045, .15], [0, .12], [-.03, .16], [-.02, .06]); trait(g, [[-.02, .06], [.02, .055]], .008, ENC); rect(g, '#d8dee8', -.15, .19, .06, .035); rect(g, '#2f55a8', -.15, .19, .06, .01);
  },
  apparat(g, c) {
    rect(g, '#b8b0a4', -.5, 0, 1, .56); for (const s of [-1, 1]) { poly(g, '#17151f', [s * .5, 0], [s * .075, 0], [s * .012, .2], [s * .012, .56], [s * .5, .56]); trait(g, [[s * .078, 0], [s * .014, .2], [s * .014, .54]], .008, c.or); for (let i = 0; i < 4; i++) rond(g, c.or, s * .045, .24 + i * .062, .0095); trait(g, [[s * .14, .24], [s * .09, .36], [s * .1, .5]], .012, 'rgba(120,130,190,.3)'); }
    poly(g, '#7a2030', [-.035, .02], [.035, .02], [.045, .1], [.012, .2], [-.012, .2], [-.045, .1]); trait(g, [[-.02, .03], [-.01, .12], [0, .19]], .01, 'rgba(0,0,0,.5)'); trait(g, [[.02, .03], [.012, .12]], .008, 'rgba(255,200,190,.3)'); poly(g, c.or, [0, .055], [.014, .075], [0, .095], [-.014, .075]);
  },
  chantier(g, c) { trait(g, [[0, 0], [0, .56]], .01, ENC); trait(g, [[.006, 0], [.006, .56]], .004, '#c9b070'); for (const s of [-1, 1]) { poly(g, hex(c.h, 1.35), [0, -.01], [s * .09, -.01], [s * .1, .05], [s * .02, .085]); trait(g, [[0, .03], [s * .02, .085], [s * .1, .05]], .006, ENC); trait(g, [[s * .14, .3], [s * .07, .4], [s * .03, .43]], .014, OMB); } },
  fleurs(g, c) { const r = alea(9); for (let i = 0; i < 60; i++) { const x = (r() - .5) * .95, y = r() * .56, C = ['#d08a9a', '#c9b070', '#8aa0d0'][i % 3]; for (let k = 0; k < 5; k++) rond(g, C, x + cos(k * 1.257) * .012, y + sin(k * 1.257) * .012, .008); rond(g, '#3a1c30', x, y, .005); } rect(g, hex(c.h, 1.4), -.018, 0, .036, .56); trait(g, [[-.02, 0], [-.02, .56]], .006, ENC); trait(g, [[.02, 0], [.02, .56]], .006, ENC); for (let i = 0; i < 6; i++) rond(g, '#d8d0c4', 0, .05 + i * .09, .008); for (const s of [-1, 1]) { rect(g, hex(c.h, 1.2), s > 0 ? .06 : -.16, .38, .1, .1); trait(g, [[s * .06, .38], [s * .16, .38]], .01, ENC, 1); trait(g, [[0, .03], [s * .06, .07], [s * .1, 0]], .008, ENC); } },
  tactique(g, c) { rect(g, OMB, -.5, .1, 1, .46); for (const s of [-1, 1]) { rect(g, '#141a2c', s > 0 ? .07 : -.12, 0, .05, .14); for (let i = 0; i < 3; i++) { rect(g, '#1a2238', s > 0 ? .012 + i * .001 : -.13, .36, .115, .13); trait(g, [[s * .015, .375], [s * .125, .375]], .02, '#26304e', 1); trait(g, [[s * .012, .36], [s * .013, .49]], .006, ENC); } } poly(g, '#1c2740', [-.14, .09], [.14, .09], [.15, .32], [.13, .345], [-.13, .345], [-.15, .32]); trait(g, [[-.14, .09], [-.15, .32], [-.13, .345], [.13, .345], [.15, .32], [.14, .09]], .007, ENC, 1); rect(g, '#0c1120', -.085, .13, .17, .055); g.fillStyle = '#c8d4f0'; g.font = 'bold .044px sans-serif'; g.textAlign = 'center'; g.fillText('OFFICE', 0, .173); trait(g, [[-.13, .1], [.13, .1]], .006, CLA, 1); },
  capuche(g, c) { trait(g, [[0, 0], [0, .56]], .008, ENC); for (const s of [-1, 1]) { trait(g, [[s * .035, .03], [s * .04, .1], [s * .034, .17]], .009, '#d8d4cc', 1); trait(g, [[s * .02, .36], [s * .13, .36], [s * .16, .48]], .008, ENC, 1); trait(g, [[s * .14, .18], [s * .08, .26]], .014, OMB); } rect(g, hex(c.h, .6), -.5, .52, 1, .04); poly(g, '#e0b83a', [-.03, .23], [0, .19], [.03, .23], [.018, .27], [-.018, .27]); },
  chale(g, c) { for (let i = 0; i < 9; i++) trait(g, [[-.3 + i * .08, 0], [-.2 + i * .06, .3], [-.24 + i * .07, .56]], .012, OMB); }
};
const MANCHE = {
  simple(g) { for (const [x, y, a] of [[-.05, .24, 1], [.02, .27, -1], [-.03, .32, 1], [.04, .36, -1], [-.06, .46, 1], [.03, .5, -1]]) trait(g, [[x - .05 * a, y - .02], [x, y], [x + .05 * a, y - .012]], .009, OMB, 1); trait(g, [[-.02, .02], [-.05, .1], [-.04, .2]], .012, OMB); },
  or(g, c) { MANCHE.simple(g); rect(g, c.or, -.2, .455, .4, .008); rect(g, c.or, -.2, .475, .4, .003); trait(g, [[0, 0], [0, .455]], .006, c.or); },
  bande(g, c) { MANCHE.simple(g); rect(g, '#c8d0dc', -.2, .16, .4, .028); rect(g, '#8a92a4', -.2, .172, .4, .004); },
  ecusson(g, c) { MANCHE.simple(g); poly(g, c.or, [-.03, .08], [.03, .08], [.03, .13], [0, .155], [-.03, .13]); }
};
const JAMBE = {
  simple(g, c) { trait(g, [[0, .02], [.006, .4], [0, .86]], .006, OMB); for (const [x, y, a] of [[-.05, .07, 1], [.05, .1, -1], [-.04, .42, 1], [.05, .45, -1], [-.03, .49, 1], [.04, .72, -1], [-.05, .77, 1], [.02, .8, -1]]) trait(g, [[x - .07 * a, y - .03], [x, y], [x + .06 * a, y - .01]], .013, OMB, 1); trait(g, [[.03, .1], [.028, .4]], .014, CLA, 1); },
  bottes(g, c) { JAMBE.simple(g); rect(g, '#0a0c16', -.3, .5, .6, .4); rect(g, c.or, -.3, .5, .6, .009); for (const y of [.58, .67, .76]) { rect(g, '#23294a', -.3, y, .6, .018); rect(g, c.or, -.018, y - .004, .036, .026); } trait(g, [[.05, .53], [.045, .84]], .014, CLA, 1); poly(g, '#1b2446', [-.05, .38], [.05, .38], [.06, .45], [0, .52], [-.06, .45]); trait(g, [[-.05, .38], [-.06, .45], [0, .52], [.06, .45], [.05, .38], [-.05, .38]], .006, c.or); },
  travail(g, c) { JAMBE.simple(g); rect(g, '#b8c0cc', -.3, .62, .6, .032); rect(g, '#7a8294', -.3, .636, .6, .004); rect(g, hex(c.b, .72), -.075, .36, .15, .15); trait(g, [[-.075, .36], [.075, .36], [.075, .51], [-.075, .51], [-.075, .36]], .005, ENC, 1); rect(g, hex(c.b, 1.25), .09, .14, .1, .14); trait(g, [[.09, .165], [.19, .165]], .006, ENC, 1); },
  tactique(g, c) { JAMBE.simple(g); rect(g, '#0a0d18', -.3, .6, .6, .3); rect(g, '#10162a', -.055, .36, .11, .12); trait(g, [[-.05, .37], [.05, .37]], .01, CLA, 1); rect(g, '#141c34', .08, .14, .12, .15); }
};
const MANTEAU = {
  /* x : 0 et l = bords du devant ; y : du col à l'ourlet */
  simple(g, c, l, h) { for (const s of [0, 1]) { const X = x => s ? l - x : x; trait(g, [[X(.006), 0], [X(.006), h]], .012, ENC); trait(g, [[X(.12), .3], [X(.1), .42], [X(.13), .6]], .014, OMB); trait(g, [[X(.2), h * .5], [X(.18), h * .8], [X(.2), h]], .02, OMB); trait(g, [[X(.09), h * .55], [X(.07), h]], .014, OMB); trait(g, [[X(.3), .1], [X(.24), .28], [X(.2), .36]], .016, OMB); } trait(g, [[l / 2, .1], [l / 2, h]], .01, ENC); },
  chasse(g, c, l, h) {
    MANTEAU.simple(g, c, l, h); for (const s of [0, 1]) { const X = x => s ? l - x : x; poly(g, hex(c.m, .55), [X(0), 0], [X(.09), 0], [X(.075), .2], [X(.03), .34], [X(0), .4]); trait(g, [[X(.09), 0], [X(.075), .2], [X(.03), .34], [X(.02), h]], .008, c.or); rect(g, c.or, X(0) - (s ? .01 : 0), 0, .01, h); trait(g, [[X(.05), .58], [X(.16), .63]], .012, ENC, 1); trait(g, [[X(.05), .588], [X(.16), .638]], .005, c.or, 1); for (let i = 0; i < 3; i++) trait(g, [[X(.05), .4 + i * .035], [X(.12), .39 + i * .035]], .009, c.or); }
    rect(g, c.or, 0, h - .034, l, .007); rect(g, c.or, 0, h - .018, l, .012); trait(g, [[l / 2, .12], [l / 2 - .06, .22], [l / 2, .3], [l / 2 + .06, .22], [l / 2, .12]], .01, c.or);
  },
  revers(g, c, l, h) {
    MANTEAU.simple(g, c, l, h); for (const s of [0, 1]) { const X = x => s ? l - x : x; poly(g, hex(c.m, 1.35), [X(0), 0], [X(.13), .02], [X(.135), .1], [X(.1), .095], [X(.12), .13], [X(.0), .42]); trait(g, [[X(.13), .02], [X(.135), .1], [X(.1), .095], [X(.12), .13], [X(.0), .42]], .008, ENC); trait(g, [[X(.05), .6], [X(.17), .58]], .02, ENC, 1); trait(g, [[X(.05), .592], [X(.17), .572]], .006, CLA, 1); for (let i = 0; i < 3; i++) { rond(g, ENC, X(.05), .44 + i * .11, .014); rond(g, c.or || '#2a1a1e', X(.05), .438 + i * .11, .01); } }
  },
  apparat(g, c, l, h) {
    MANTEAU.simple(g, c, l, h); for (const s of [0, 1]) { const X = x => s ? l - x : x; poly(g, c.or, [X(0), 0], [X(.05), 0], [X(.05), h], [X(0), h]); poly(g, hex(c.m, .9), [X(.012), 0], [X(.04), 0], [X(.04), h], [X(.012), h]); for (let y = .05; y < h; y += .07) poly(g, c.or, [X(.026), y - .022], [X(.038), y], [X(.026), y + .022], [X(.014), y]); trait(g, [[X(.09), .54], [X(.2), .56]], .02, c.or, 1); trait(g, [[X(.09), .55], [X(.2), .57]], .006, ENC, 1); trait(g, [[X(.08), .12], [X(.13), .16], [X(.18), .12]], .007, c.or, 1); trait(g, [[X(.08), .14], [X(.13), .18], [X(.18), .14]], .005, c.or, 1); rond(g, c.or, X(.13), .22, .02); rond(g, '#7a2030', X(.13), .22, .012); }
    for (let x = 0; x < l; x += .06) poly(g, c.or, [x, h], [x + .03, h - .07], [x + .06, h]); rect(g, c.or, 0, h - .085, l, .008); rect(g, c.or, 0, h - .012, l, .012);
  },
  gilet(g, c, l, h) {
    MANTEAU.simple(g, c, l, h); const B = y => { rect(g, '#d8b020', 0, y - .012, l, .07); rect(g, '#c8d0dc', 0, y, l, .046); for (let x = 0; x < l; x += .02) rect(g, 'rgba(90,100,130,.35)', x, y, .003, .046); }; B(.3); B(.44); for (const x of [.16, l - .16, l / 2 - .13, l / 2 + .13]) { rect(g, '#d8b020', x - .032, 0, .064, .3); rect(g, '#c8d0dc', x - .021, 0, .042, .3); }
    for (const s of [0, 1]) { const X = x => s ? l - x : x; rect(g, '#d8b020', X(0) - (s ? .016 : 0), 0, .016, h); trait(g, [[X(.06), .39], [X(.16), .39]], .01, ENC, 1); } rect(g, '#e6e2d4', .06, .2, .075, .055); g.fillStyle = '#1a1e2c'; g.font = 'bold .03px sans-serif'; g.fillText(c.nom || 'GANTS', .064, .238, .066); rect(g, '#d8b020', 0, h - .014, l, .014);
    g.font = 'bold .075px sans-serif'; g.textAlign = 'center'; g.fillStyle = '#c8d0dc'; g.fillText('OB', l / 2, .24);
  },
  blouse(g, c, l, h) { MANTEAU.simple(g, c, l, h); for (const s of [0, 1]) { const X = x => s ? l - x : x; poly(g, hex(c.m, 1.12), [X(0), 0], [X(.12), .02], [X(.13), .1], [X(.0), .32]); trait(g, [[X(.12), .02], [X(.13), .1], [X(.0), .32]], .007, ENC); trait(g, [[X(.07), .56], [X(.2), .56], [X(.2), .72], [X(.07), .72], [X(.07), .56]], .007, ENC, 1); if (s) { trait(g, [[X(.07), .22], [X(.16), .22], [X(.16), .32], [X(.07), .32], [X(.07), .22]], .007, ENC, 1); rect(g, '#2f55a8', X(.1), .19, .009, .06); rect(g, '#a03040', X(.12), .2, .009, .05); } } },
  funebre(g, c, l, h) { MANTEAU.simple(g, c, l, h); for (const s of [0, 1]) { const X = x => s ? l - x : x; for (let i = 0; i < 12; i++) rond(g, '#8a80b8', X(.03), .1 + i * .06, .009); poly(g, hex(c.m, 1.7), [X(0), 0], [X(.12), 0], [X(.1), .12], [X(0), .3]); trait(g, [[X(.12), 0], [X(.1), .12], [X(0), .3]], .007, '#8a80b8'); } for (let i = 0; i < 16; i++) { const x = (i + .5) * l / 16; trait(g, [[x, h], [x + .01, h * .75], [x, h * .55]], .02, 'rgba(0,0,0,.5)'); } }
};

/* ---------- Visage ---------- */
/* Repère du visage : mm, x=0 au nez, y vers le haut depuis la base du cou. */
function dessinVisage(g, o) {
  const f = o.visage, P = hex(o.peau), omb = `rgba(${o.peauO || '70,20,40'},`, a = o.age || 30; g.fillStyle = P; g.fillRect(0, 0, 512, 512); g.translate(256, 512); g.scale(512 / 176, -512 / 250);
  const d = g.createLinearGradient(0, 50, 0, 90); d.addColorStop(0, omb + '.55)'); d.addColorStop(1, omb + '0)'); g.fillStyle = d; g.fillRect(-90, 0, 180, 90);
  for (const s of [-1, 1]) { poly(g, omb + '.24)', [s * 90, 60], [s * 46, 60], [s * 52, 92], [s * 64, 124], [s * 90, 150]); if (a > 17) poly(g, omb + (a > 40 ? '.2)' : '.1)'), [s * 66, 132], [s * 42, 114], [s * 37, 96], [s * 46, 84], [s * 60, 100]); const j = g.createRadialGradient(s * 36, 134, 0, s * 36, 134, 22); j.addColorStop(0, `rgba(220,70,70,${f.joue || .12})`); j.addColorStop(1, 'rgba(220,70,70,0)'); g.fillStyle = j; g.fillRect(-90, 90, 180, 90); }
  /* orbites, nez, bouche */
  for (const s of [-1, 1]) { rond(g, omb + '.14)', s * 32, 170, 22, 13); if (f.cernes) { trait(g, [[s * 18, 158], [s * 32, 150], [s * 47, 156]], 7, `rgba(60,20,60,${f.cernes})`, 1); trait(g, [[s * 20, 154], [s * 32, 146], [s * 44, 151]], 2, `rgba(50,15,45,${f.cernes})`, 1); } }
  poly(g, omb + '.3)', [3, 176], [9, 170], [7, 146], [13, 128], [3, 122], [5, 146]); poly(g, 'rgba(255,240,220,.3)', [-3, 172], [1, 172], [2, 134], [-3, 130]); trait(g, [[-9, 126], [-4, 121], [0, 122], [5, 121], [10, 126]], 2.6, omb + '.8)', 1); for (const s of [-1, 1]) rond(g, 'rgba(40,8,16,.75)', s * 5.5, 124, 2.6, 1.4);
  const w = f.bouche || 17, r = f.sourire || 0, B = 101; if (f.levres) { poly(g, f.levres, [-w, B + r * 4], [-5, B + 5.5], [0, B + 4], [5, B + 5.5], [w, B + r * 4], [7, B - 6.5], [-7, B - 6.5]); trait(g, [[-6, B - 3.5], [6, B - 3.5]], 2, 'rgba(255,220,220,.35)', 1); }
  trait(g, [[-w, B + r * 5], [-w * .5, B - r * 1.5], [0, B + .4 - r * 1.5], [w * .5, B - r * 1.5 + (f.coin || 0) * 2], [w, B + r * 5 + (f.coin || 0) * 5]], 3, 'rgba(44,8,18,.95)', 1); trait(g, [[-9, B - 10], [0, B - 11.5], [9, B - 10]], 2.6, omb + '.5)', 1); if (r > .4) for (const s of [-1, 1]) trait(g, [[s * (w + 2), B + 9], [s * (w + 4), B + 2], [s * (w + 1), B - 3]], 1.6, omb + '.7)', 1);
  if (a > 40) for (const s of [-1, 1]) { trait(g, [[s * 12, 126], [s * 22, 114], [s * 25, 101]], a > 55 ? 3 : 2, omb + '.75)'); trait(g, [[s * 50, 166], [s * 60, 170]], 1.8, omb + '.7)'); trait(g, [[s * 50, 162], [s * 61, 160]], 1.8, omb + '.7)'); if (a > 55) { trait(g, [[s * 18, 156], [s * 32, 148], [s * 46, 154]], 2.6, omb + '.65)', 1); trait(g, [[s * 25, 98], [s * 28, 84]], 2.4, omb + '.6)'); trait(g, [[s * 52, 140], [s * 44, 122]], 1.8, omb + '.5)'); } if (a > 70) { trait(g, [[s * 8, 90], [s * 12, 74]], 2, omb + '.6)'); trait(g, [[s * 40, 130], [s * 34, 108], [s * 36, 92]], 2, omb + '.6)'); trait(g, [[s * 6, 112], [s * 7, 105]], 1.4, omb + '.6)'); } }
  if (a > 55) for (const y of [208, 216]) trait(g, [[-30, y], [0, y + 3], [30, y]], 2, omb + '.5)', 1);
  if (f.taches) { const q = alea(4); for (let i = 0; i < 34; i++) rond(g, 'rgba(150,70,40,.5)', (q() - .5) * 84, 128 + q() * 18, 1.1 + q() * .8, 1.3); }
  if (f.barbe) { const q = alea(8); g.save(); g.beginPath(); g.moveTo(-70, 135); g.quadraticCurveTo(-50, 118, -26, 114); g.lineTo(-14, 113); g.lineTo(0, 116); g.lineTo(14, 113); g.lineTo(26, 114); g.quadraticCurveTo(50, 118, 70, 135); g.lineTo(70, 40); g.lineTo(-70, 40); g.closePath(); g.clip(); g.fillStyle = f.barbeC || `rgba(20,14,22,${.06 + f.barbe * .4})`; g.fillRect(-90, 40, 180, 100); for (let i = 0; i < 420 * min(1, f.barbe * 2); i++) { const x = (q() - .5) * 140, y = 45 + q() * 90; trait(g, [[x, y], [x + x * .02, y - 4 - f.barbe * 4]], 1 + f.barbe * .7, f.barbeT || 'rgba(16,10,18,.5)'); } g.restore(); poly(g, P, [-w, B + 3], [0, B + 6], [w, B + 3], [8, B - 7], [-8, B - 7]); trait(g, [[-w, B + r * 5], [0, B - r * 1.5], [w, B + r * 5]], 3, 'rgba(44,8,18,.95)', 1); }
  if (f.cicatrice) { trait(g, [[44, 196], [40, 172], [46, 140]], 2.6, 'rgba(250,200,190,.75)', 1); trait(g, [[46, 194], [42.5, 172], [48, 142]], 1.2, omb + '.7)', 1); }
  /* ombre portée des cheveux */
  const fy = f.frange || 0; poly(g, omb + '.27)', [-90, 250], [-90, 168], [-66, 168], [-58, 190 + fy], [-34, 202 + fy], [-20, 197 + fy], [2, 206 + fy], [24, 198 + fy], [44, 200 + fy], [58, 188 + fy], [66, 168], [90, 168], [90, 250]);
}
/* Les yeux : trois images (ouvert, mi-clos, clos) sur une même planche. */
function dessinYeux(g, o) {
  const f = o.visage, k = 512 / 140, { iris = 0x3a2a24, ouv = 1, incl = 0, gros = 1.22, sourcil: [se, si, sh] = [5, 0, 0] } = f, cil = f.cil || '#07060c', br = hex(o.chevS ?? o.chev, o.visage.brun || .6);
  for (let n = 0; n < 3; n++) {
    g.save(); g.beginPath(); g.rect(0, n * 170, 512, 170); g.clip(); g.translate(256, n * 170 + 85); g.scale(k, -k); const O = ouv * [1, .4, 0][n];
    for (const s of [-1, 1]) {
      g.save(); g.translate(s * 32, -3); g.scale(s, 1); g.rotate(incl); const L = 14.5 * gros, H = 8.2 * gros * O, B = 5.6 * gros * min(1, O * 1.25);
      const haut = [[-L, -2.5], [-L * .55, H * .75], [L * .1, H], [L * .7, H * .62], [L, 1]], bas = [[L, 1], [L * .45, -B], [-L * .3, -B * .95], [-L, -2.5]];
      if (O > .05) {
        const C = new Path2D(), h = new T.SplineCurve(haut.map(p => new T.Vector2(...p))).getPoints(12), b = new T.SplineCurve(bas.map(p => new T.Vector2(...p))).getPoints(12); [...h, ...b].forEach((p, i) => i ? C.lineTo(p.x, p.y) : C.moveTo(p.x, p.y)); C.closePath(); g.save(); g.clip(C); g.fillStyle = '#e4e2ea'; g.fillRect(-30, -20, 60, 40);
        const R = 7.2 * gros, ix = -.6 + (f.louche || 0) * s, iy = .6, d = g.createLinearGradient(0, iy + R, 0, iy - R); d.addColorStop(0, hex(iris, .2)); d.addColorStop(.5, hex(iris, .75)); d.addColorStop(1, hex(iris, 1.55)); rond(g, hex(iris, .15), ix, iy, R + .7); rond(g, d, ix, iy, R); rond(g, '#04040a', ix, iy + .2, R * .42, R * .5); g.fillStyle = 'rgba(30,24,50,.42)'; g.fillRect(-30, H - 3.6 * O, 60, 20); rond(g, '#fff', ix - 2.5 * s, iy + 2.7, 1.6, 1.9); rond(g, 'rgba(255,255,255,.55)', ix + 2.6 * s, iy - 3, .8); g.restore();
      }
      const cl = O > .05 ? haut : [[-L, -3], [-L * .4, -4.4], [L * .3, -4], [L, -.5]]; trait(g, cl, .1, cil); { const C = new T.SplineCurve(cl.map(p => new T.Vector2(...p))), A = [], D = []; for (let i = 0; i <= 14; i++) { const t = i / 14, p = C.getPoint(t); A.push([p.x, p.y - .3]); D.unshift([p.x + t * 1.2, p.y + (f.cils || 2.6) * (.25 + .75 * sin(PI * min(1, t * .75 + .1)))]); } poly(g, cil, ...A, [L + 3.4, 2.6 + (O ? 0 : -2)], ...D); }
      if (f.longs) for (const [x, y] of [[L * .75, H * .7], [L * .95, 1.5]]) trait(g, [[x, y], [x + 3, y + 1.6], [x + 5, y + 3.6]], 1.6, cil);
      if (O > .05) trait(g, bas.map(p => [p[0], p[1] - .2]), 1.2, 'rgba(40,12,24,.7)', 1); trait(g, [[-L * .7, H + 3], [0, H + 5.2], [L * .9, H + 2.6]], 1.2, 'rgba(60,16,32,.55)', 1);
      g.restore(); trait(g, [[s * 15, 14.5 + sh - si * 7], [s * 28, 18.5 + sh], [s * 42, 17 + sh + si * 3], [s * 51, 12 + sh + si * 4]], se, br);
    }
    g.restore();
  }
}
/* Profil de la tête : [y, demi-largeur, avant, arrière] */
const TETE = [[.052, .004, .078, .066], [.056, .017, .083, .04], [.066, .03, .0865, .01], [.082, .0425, .087, -.02], [.1, .0525, .086, -.045], [.122, .0615, .084, -.062], [.146, .0675, .083, -.08], [.17, .0715, .083, -.094], [.2, .0735, .085, -.102], [.225, .071, .082, -.1], [.25, .063, .072, -.09], [.272, .047, .052, -.068], [.286, .025, .026, -.038], [.292, .002, -.002, -.006]];
const table = (tb, y) => { let i = 0; const d = tb[1][0] > tb[0][0] ? 1 : -1; while (i < tb.length - 2 && (tb[i + 1][0] - y) * d < 0) i++; const a = tb[max(0, i - 1)], b = tb[i], c = tb[i + 1], e = tb[min(tb.length - 1, i + 2)], t = min(1, max(0, (y - b[0]) / (c[0] - b[0]))); return b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - e[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + e[k]) * t * t * t)); };
function pointTete(y, a, J = 1) {
  const [, w, av, ar] = table(TETE, y), m = 1 + (J - 1) * lisse(.17, .08, y), x = w * m * sin(a), c = cos(a), z = c > 0 ? av * Math.pow(c, .82) : -ar * c, n = c > 0 ? Math.exp(-((x / .0095) ** 2)) * (.021 * lisse(.19, .13, y) * lisse(.112, .126, y)) + Math.exp(-((x / .017) ** 2)) * .006 * lisse(.115, .125, y) * lisse(.145, .13, y) : 0;
  const o = c > 0 ? -.0045 * Math.exp(-(((abs(x) - .031) / .017) ** 2) - ((y - .166) / .012) ** 2) + .003 * Math.exp(-((x / .016) ** 2) - ((y - .1) / .009) ** 2) : 0; return [x, y, z + n + o];
}
function geoTete(J, K = 1) {
  const g = nappe(56, 34, (u, v) => { const q = (u - .5) * 2, a = sign(q) * PI * (abs(q) * .55 + .45 * q * q * abs(q)), y = .292 - (.292 - .052) * v, p = pointTete(y, a, J), uv = [p[0] / .176 + .5, p[1] / .25]; p[1] = max(y, .15 - (.15 - y) * K); return { p, uv }; }, true);
  const N = g.attributes.normal, P = g.attributes.position; for (let i = 0; i < N.count; i++) { const a = V(N.getX(i), N.getY(i), N.getZ(i)), b = V(P.getX(i) * 1.05, (P.getY(i) - .15) * .55, P.getZ(i) + .035).normalize(); a.lerp(b, .82).normalize(); N.setXYZ(i, ...a); } return g;
}
function geoYeux(n, J) {
  const g = nappe(22, 8, (u, v) => { const x = (u - .5) * .14, y = .192 - .0465 * v, [, w] = table(TETE, y), p = pointTete(y, Math.asin(max(-.995, min(.995, x / (w || 1)))), 1); return { p: [x, y, p[2] + .0012 + max(0, abs(x) - w * .985) * -.4], uv: [u, 1 - (n * 170 + v * 170) / 512] }; });
  const N = g.attributes.normal, P = g.attributes.position; for (let i = 0; i < N.count; i++) N.setXYZ(i, ...V(P.getX(i) * .8, (P.getY(i) - .15) * .4, .1).normalize()); return g;
}

/* ---------- Cheveux ---------- */
/* Coordonnées de coiffure : [azimut°, élévation°, rayon] ; azimut 0 = front, + = à droite de l'image. Sous 0°, on tombe droit. */
const CR = [0, .19, -.012], CX = [.078, .108, .098];
const sph = ([az, el, r = 1]) => { const a = az * PI / 180, e = el * PI / 180; return el >= 0 ? [CR[0] + sin(a) * cos(e) * CX[0] * r, CR[1] + sin(e) * CX[1] * r, CR[2] + cos(a) * cos(e) * CX[2] * r] : [sin(a) * CX[0] * r, CR[1] + el * .0019, CR[2] + cos(a) * CX[2] * r]; };
function coiffure(o) {
  const l = [], r = alea(o.graine || 5), c = o.chev, q = (a, b) => a + (b - a) * r(), h = o.hautT, W = [['tete', 1]];
  const meche = (P, la, ep, x = {}) => { const k = q(.82, 1.12) * (x.t || 1), b = x.bout ?? 0; l.push(serpent(P.map(p => p.length === 4 ? p.slice(0, 3) : sph(p)).map(p => [p[0], p[1] + h, p[2]]), t => { const s = (t < .4 ? .62 + .38 * sin(t / .4 * PI / 2) : 1) * (1 - (1 - b) * Math.pow(max(0, (t - .4) / .6), 1.7)); return [max(.0004, la * s), max(.0004, ep * (.4 + .6 * s))]; }, { m: x.m || 8, k: 1.18, n: p => [p.x, p.y - h - .17, p.z + .012], n2: 8, col: c, t: t => k * (x.plat ? 1 : .72 + .28 * lisse(.05, .3, t) + (o.reflet ?? .55) * Math.exp(-(((t - .4) / .1) ** 2)) - .22 * lisse(.7, 1, t)), w: W, poids: x.poids })); };
  const calotte = (lim, R = 1.03) => l.push(nappe(28, 9, (u, v) => { const az = (u - .5) * 360, L = lim(abs(az)), p = sph([az, 90 - (90 - L) * v, R]); return { p: [p[0], p[1] + h, p[2]], c: teinte(c, .62), w: W }; }, true));
  const bord = f => a => a < 38 ? f : a < 70 ? f + (12 - f) * (a - 38) / 32 : a < 100 ? 12 - (a - 70) * .5 : -3 - (a - 100) * .55;
  const s = o.coupe;
  if (s === 'court') {
    const { vol = 1, frange = 6, raie = -18, fou = 1 } = o.tignasse || {}; calotte(bord(31));
    for (let a = 62; a <= 298; a += 17) { const d = q(-6, 6), n = a > 110 && a < 250; meche([[a, 74, 1.06], [a + d, 42, 1.14 * vol], [a + d * 2, 12, 1.15 * vol], [a + d * 2, n ? -34 : -8, n ? 1.02 : 1.06]], .03, .014); }
    for (let a = 0; a < 360; a += 27) { const d = q(-14, 14); meche([[a, 80, 1.06], [a + d, 62, 1.16 * vol], [a + d * 1.6, 40, 1.22 * vol], [a + d * 2, 24, 1.26 * vol + q(0, .08) * fou]], .032, .016, { t: 1.05 }); }
    for (let i = 0; i < 9; i++) { const a = -64 + i * 16 + q(-3, 3), d = a < raie ? -1 : 1, F = frange + abs(a - raie) * .02 + q(-6, 6); meche([[a * .5 + raie * .5, 80, 1.08], [a * .8 + raie * .1, 58, 1.24 * vol], [a + d * 4, 34, 1.25 * vol], [a + d * 11, F + 9, 1.14], [a + d * 15 + q(-4, 4) * fou, F, 1.1]], .024, .012, { t: 1.08 }); }
    for (let i = 0; i < 4 * fou; i++) { const a = q(-90, 90); meche([[a, 84, 1.05], [a, 72, 1.24 * vol], [a + q(-20, 20), 58, 1.36 * vol], [a + q(-30, 30), 46, 1.42 * vol]], .015, .009, { t: 1.15 }); }
  } else if (s === 'plaque') {
    const R = o.raie ?? -34, H = o.haut2 ?? 1; calotte(bord(34));
    for (let i = 0; i < 15; i++) { const a = R + 2 + i * 8 + q(-2, 2), k = 1 - i / 22; meche([[a, 29 - max(0, a - 30) * .3, 1.02], [a + 8, 48 - max(0, a) * .16, 1 + .3 * k * H], [a + 34, 62 - i, 1 + .36 * k * H], [a + 72, 44 - i, 1 + .24 * k * H], [a + 104, 14 - i * 2, 1.09]], .024, .013, { m: 11, t: q(.82, 1.2) }); }
    for (let i = 0; i < 6; i++) { const a = R - 4 - i * 9; meche([[R + i * 2, 58 + i * 3, 1.05], [a, 44 - i * 2, 1.13], [a - 16, 22, 1.13], [a - 34, -8, 1.06]], .024, .011, { t: q(.85, 1.12) }); }
    for (let a = 74; a <= 286; a += 15) { const d = a < 180 ? 1 : -1; meche([[a, 66, 1.06], [a + d * 6, 34, 1.12], [a + d * 14, 6, 1.1], [a + d * 20, a > 110 && a < 250 ? -34 : -16, 1.02]], .026, .012, { t: q(.85, 1.1) }); }
  } else if (s === 'carre' || s === 'long') {
    const B = s === 'long' ? -150 : -44, R = o.raie ?? 14; calotte(bord(30)); for (let a = 48; a <= 312; a += 15) { const d = a < 180 ? 1 : -1; meche([[a * .6 + 72 * (a > 180 ? 1 : 0) * .99 + R * .2, 84, 1.06], [a, 50, 1.2], [a, 8, 1.26], [a - d * 2, B * .5, 1.24], [a - d * 5, B + q(-3, 3), 1.12]], .03, .015, { bout: .55, m: 10 }); }
    for (const [a, F] of [[-52, -30], [-40, -4], [-26, 8], [-10, 17], [30, 14], [42, -2], [54, -30]]) meche([[R, 82, 1.07], [R + (a - R) * .55, 56, 1.24], [a, 30, 1.24], [a + sign(a - R) * 7, F, 1.14]], .025, .012, { bout: .2 });
  } else if (s === 'queue') {
    calotte(bord(31)); const N = [0, .262, -.125, 1]; for (let a = 46; a <= 314; a += 14) { const b = a > 180 ? a - 360 : a, k = abs(b); meche([[b, k < 80 ? 27 - (k - 46) * .4 : 13 - (k - 80) * .38, 1.03], [b * .6 + sign(b) * 72, k < 90 ? 44 : 26, 1.13], N], .026, .011, { bout: .5 }); }
    for (let i = 0; i < 7; i++) { const a = -48 + i * 16; meche([[a, 30, 1.03], [a * .9, 54, 1.18], [a * .7, 96, 1.15], N], .026, .012, { bout: .5 }); }
    for (const [a, F, x] of [[-34, 6, 1], [-22, 14, .9], [-10, 20, .8], [14, 22, .8], [27, 10, 1]]) { const d = a < 4 ? -1 : 1; meche([[4, 60, 1.08], [a * .5, 54, 1.22], [a * .9, 34, 1.24], [a + d * 6, F, 1.12]], .017 * x, .01, { t: 1.1 }); }
    for (const d of [-1, 1]) { meche([[d * 40, 44, 1.05], [d * 52, 26, 1.2], [d * 58, -10, 1.2], [d * 56, -50, 1.14], [d * 50, -84, 1.1]], .015, .009, { m: 11 }); meche([[d * 48, 42, 1.05], [d * 62, 20, 1.18], [d * 68, -14, 1.17], [d * 66, -38, 1.1]], .013, .008); }
    l.push(piece(new T.TorusGeometry(.022, .009, 6, 12), 'queue', { p: [0, .268 + h, -.135], r: [.5, 0, 0], col: o.orN ?? 0xd8b060 }));
    for (let i = 0; i < 11; i++) { const a = i / 11 * 2 * PI, x = cos(a) * .035, z = sin(a) * .026, L = q(.44, .62); meche([[x * .3, .266, -.13, 1], [x, .285, -.185 + z, 1], [x * 1.5, .2, -.235 + z * 1.4, 1], [x * 1.8, .2 - L * .5, -.225 + z * 1.6, 1], [x * 1.2 + q(-.03, .03), .22 - L, -.17 + z, 1]], .026, .014, { m: 12, poids: t => t < .2 ? [['queue', 1]] : [['queue', 1 - lisse(.2, .75, t)], ['queue2', lisse(.2, .75, t)]] }); }
  } else if (s === 'chignon') {
    const N = [0, .29, -.085, 1]; calotte(bord(31)); for (let a = 0; a < 360; a += 15) { const b = a > 180 ? a - 360 : a, k = abs(b); meche([[b, k < 44 ? 29 : k < 90 ? 28 - (k - 44) * .4 : 10 - (k - 90) * .4, 1.03], [b, k < 60 ? 62 : 44, 1.17], [b * .9, 74, 1.13], N], .026, .012, { bout: .5 }); }
    for (let i = 0; i < 9; i++) { const a = i / 9 * 2 * PI, R = .044, P = d => [cos(a + d) * R, .318 + sin((a + d) * 2) * .006, -.09 + sin(a + d) * R, 1]; meche([P(0), P(.6), P(1.2), P(1.9)], .026, .02, { bout: .7 }); } l.push(piece(new T.SphereGeometry(.042, 12, 9), 'tete', { p: [0, .322 + h, -.09], e: [1, .8, 1], col: c, t: .8 }));
    for (const d of [-1, 1]) meche([[d * 44, 40, 1.04], [d * 58, 24, 1.16], [d * 64, -8, 1.14], [d * 60, -34, 1.1]], .012, .007); for (const [a, F] of [[-46, -6], [-37, 4], [-27, 10], [-16, 14], [-5, 17], [30, 8], [40, -4]]) meche([[13, 66, 1.1], [13 + (a - 13) * .5, 52, 1.24], [a, 30, 1.24], [a + sign(a - 13) * 9, F, 1.12]], .018, .01);
  } else if (s === 'ras') { calotte(bord(30), 1.045); for (let a = 0; a < 360; a += 24) for (const e of [30, 52, 72]) if (a < 60 || a > 300 || e < 60) meche([[a, e, 1.03], [a + 4, e - 8, 1.07], [a + 6, e - 18, 1.06]], .02, .008); }
  else if (s === 'capuche') for (const [a, F] of [[-44, -20], [-30, 4], [-14, 14], [18, 12], [34, 2], [46, -22]]) meche([[a * .3, 70, 1.03], [a * .8, 44, 1.14], [a, 20, 1.14], [a * 1.1, F, 1.08]], .018, .009);
  return l;
}

/* ---------- Corps ---------- */
const HOMME = [[1.505, .056, .05, .05], [1.485, .092, .062, .062], [1.462, .132, .078, .075], [1.43, .162, .095, .088], [1.37, .17, .118, .096], [1.3, .168, .122, .094], [1.2, .148, .108, .084], [1.1, .137, .1, .078], [1.02, .142, .1, .084], [.94, .154, .102, .098], [.86, .15, .096, .098], [.82, .11, .07, .07]];
const FEMME = [[1.505, .047, .044, .046], [1.485, .078, .056, .056], [1.462, .114, .07, .066], [1.43, .142, .088, .078], [1.37, .153, .12, .084], [1.32, .148, .13, .082], [1.24, .13, .108, .072], [1.12, .112, .09, .064], [1.03, .134, .096, .078], [.94, .157, .1, .098], [.86, .152, .094, .098], [.82, .11, .07, .07]];
/* Mains : a = fermeture (0 ouverte, 1 poing), L = longueur des doigts */
function mainGeo(s, x, y, a, col, L = 1, os = s < 0 ? 'mg' : 'md') {
  const w = [[os, 1]], l = [tube([[.02, .017, .021], [0, .017, .024], [-.03, .0165, .033], [-.062, .015, .037], [-.082, .012, .034], [-.088, .004, .02]].map(([d, rx, rz]) => ({ c: [x, y + d, 0], r: [rx, rz], k: .85 })), { n: 10, col, w })];
  [[.0265, .068], [.009, .076], [-.0085, .071], [-.025, .056]].forEach(([z, lo], i) => { let t = a * .5 + .1 + i * .035, p = [x, y - .076, z]; const P = [p]; for (const [f, k] of [[.42, 1.25], [.32, 1.35], [.26, 1.1]]) { p = [p[0] - s * sin(t) * lo * f * L * 1.15, p[1] - cos(t) * lo * f * L * 1.15, p[2] + (z * .12 * (1 - a)) * f]; P.push(p); t += a * k + .08; } l.push(serpent(P, u => [.0092 * (1 - u * .35) * (u > .97 ? .35 : 1), .0092 * (1 - u * .35) * (u > .97 ? .35 : 1)], { m: 8, col, w, n: [0, 0, 1], n2: 7 })); });
  const b = 1 - a; l.push(serpent([[x, y - .02, .02], [x - s * .008, y - .045, .038], [x - s * (.014 + a * .02), y - .068, .044 + b * .008 - a * .008], [x - s * (.02 + a * .03), y - .094 + a * .008, .044 + b * .012 - a * .02]], u => [.0112 * (1 - u * .3) * (u > .97 ? .35 : 1), .0112 * (1 - u * .3) * (u > .97 ? .35 : 1)], { m: 7, col, w, n: [s, 0, 0], n2: 7 })); return l;
}
/* IK deux os : place le bout (main, pied) à la cible ; pole = direction du coude/genou. */
function plier(g, A, B, E, cible, pole, sens, orient) {
  g.updateMatrixWorld(true); const a = A.getWorldPosition(V()), l1 = B.position.length(), l2 = E.position.length(), c = V(cible), d = c.clone().sub(a), D = min(d.length(), (l1 + l2) * .999); d.normalize(); const ca = (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), p = V(pole); p.addScaledVector(d, -p.dot(d)).normalize(); const u = d.clone().multiplyScalar(ca).addScaledVector(p, sqrt(max(0, 1 - ca * ca))), co = a.clone().addScaledVector(u, l1), av = a.clone().addScaledVector(d, D).sub(co).normalize();
  const Y = u.clone().negate(), Z = av.clone().addScaledVector(u, -av.dot(u)); if (Z.lengthSq() < 1e-6) Z.copy(p).negate(); Z.normalize().multiplyScalar(sens); const X = Y.clone().cross(Z).normalize(), Q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(X, Y, Z)), par = A.parent.getWorldQuaternion(new T.Quaternion()).invert();
  A.quaternion.copy(par.multiply(Q)); B.rotation.set(-sens * Math.acos(max(-1, min(1, u.dot(av)))), 0, 0);
  if (orient) { g.updateMatrixWorld(true); E.quaternion.copy(B.getWorldQuaternion(new T.Quaternion()).invert().multiply(orient)); }
}
const paume = (s, d, n) => { const Y = V(d).normalize().negate(), X = V(n).multiplyScalar(-s); X.addScaledVector(Y, -X.dot(Y)).normalize(); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(X, Y, X.clone().cross(Y))); };

/* Poses : bassin/tronc/tete, pieds [x, z, angle, hauteur], mains { p position, c coude, d doigts, n paume, f fermeture } */
const pend = (s, f = .35) => ({ p: [s * .245, .9, .05], c: [s * .5, 0, -1], d: [-s * .08, -1, .14], n: [-s, 0, -.25], f });
const POSES = {
  droit: { neutre: 1 },
  repos: { bassin: [.022, -.012, 0, 0, .06, .05], tronc: [0, -.05, -.075], tete: [.02, .06, .04], pg: [-.14, .05, -.35], pd: [.085, -.01, .16], mg: pend(-1), md: pend(1) },
  mainsDevant: { bassin: [-.02, -.01, 0, 0, -.05, -.045], tronc: [.03, .04, .06], tete: [.04, 0, -.05], pg: [-.08, 0, -.14], pd: [.13, .05, .3], mg: { p: [-.035, 1.0, .185], c: [-1, -.3, -.2], d: [.75, -.6, .1], n: [.1, .1, -1], f: .3 }, md: { p: [.035, .985, .205], c: [1, -.3, -.2], d: [-.75, -.6, .1], n: [-.1, .1, -1], f: .35 } },
  croises: { bassin: [-.025, -.012, 0, 0, -.1, -.055], tronc: [-.02, .06, .075], tete: [.03, .08, -.06], pg: [-.09, 0, -.16], pd: [.15, .04, .42], mg: { p: [.105, 1.2, .185], c: [-.8, -1, -.1], d: [.9, .28, -.28], n: [.1, .2, -1], f: .25 }, md: { p: [-.09, 1.245, .2], c: [.8, -1, -.1], d: [-.9, .3, -.3], n: [-.1, .2, -1], f: .3 } },
  poches: { bassin: [.025, -.012, 0, 0, .08, .055], tronc: [.02, -.08, -.085], tete: [.03, .1, .06], pg: [-.15, .06, -.4], pd: [.08, 0, .14], mg: { p: [-.15, .985, .045], c: [-1, 0, -.7], d: [.25, -1, .1], n: [1, 0, 0], f: .1 }, md: { p: [.15, .985, .04], c: [1, 0, -.7], d: [-.25, -1, .1], n: [-1, 0, 0], f: .1 } },
  lance: { bassin: [-.03, -.014, 0, 0, .16, -.065], tronc: [-.03, -.1, .09], tete: [-.02, -.05, -.05], queue: [.1, 0, .42], pg: [-.095, 0, -.12], pd: [.15, .07, .42], mg: { p: [-.17, 1.005, .02], c: [-1, .1, -.45], d: [.75, -.35, .5], n: [.6, -.2, -.6], f: .55 }, md: { p: [.335, 1.2, .16], c: [.7, -1, -.3], d: [.22, .12, 1], n: [-1, 0, .22], f: 1 } },
  fatigue: { bassin: [.03, -.016, -.01, 0, .12, .06], tronc: [.09, -.1, -.08], tete: [.02, .1, .12], pg: [-.15, .07, -.42], pd: [.08, 0, .1], mg: { p: [-.15, .985, .045], c: [-1, 0, -.8], d: [.28, -1, .1], n: [1, 0, 0], f: .1 }, md: { p: [.1, 1.235, .175], c: [1, -1, -.1], d: [-.75, .6, .1], n: [-.1, .1, -1], f: .85 } },
  bretelle: { bassin: [.02, -.01, 0, 0, -.12, .045], tronc: [-.02, .08, -.06], tete: [-.02, -.04, .1], pg: [-.12, .05, -.2], pd: [.09, -.02, .25], mg: { p: [-.115, 1.29, .15], c: [-1, -1, -.1], d: [.35, .85, .1], n: [.2, 0, -1], f: .9 }, md: pend(1, .3) },
  offre: { bassin: [-.026, -.012, 0, 0, .1, -.05], tronc: [-.05, -.1, .065], tete: [.02, .02, -.05], pg: [-.09, 0, -.1], pd: [.13, .07, .38], mg: { p: [-.15, .985, .04], c: [-1, 0, -.8], d: [.28, -1, .1], n: [1, 0, 0], f: .1 }, md: { p: [.3, 1.13, .26], c: [.6, -1, -.4], d: [.35, .12, 1], n: [-.25, 1, -.1], f: .16 } },
  registre: { bassin: [0, 0, 0, 0, 0, 0], tronc: [.05, 0, 0], tete: [.12, 0, .05], pg: [-.07, 0, -.08], pd: [.07, 0, .08], mg: { p: [-.17, 1.12, .22], c: [-.7, -1, -.2], d: [.55, .35, .7], n: [.75, .3, -.6], f: .3 }, md: { p: [.17, 1.12, .22], c: [.7, -1, -.2], d: [-.55, .35, .7], n: [-.75, .3, -.6], f: .3 } },
  dossier: { bassin: [.024, -.01, 0, 0, .05, .05], tronc: [0, -.05, -.07], tete: [.03, .04, .06], pg: [-.09, .05, -.2], pd: [.07, 0, .1], mg: { p: [-.05, 1.14, .195], c: [-1, -1, 0], d: [1, .12, .1], n: [.05, .1, -1], f: .15 }, md: { p: [.09, 1.24, .19], c: [1, -1, 0], d: [-.85, .5, .1], n: [-.05, .1, -1], f: .15 } },
  tablette: { bassin: [-.024, -.01, 0, 0, -.06, -.05], tronc: [.03, .05, .06], tete: [.1, -.08, -.03], pg: [-.08, 0, -.12], pd: [.12, .05, .3], mg: { p: [-.1, 1.1, .27], c: [-1, -.8, 0], d: [.6, .1, .8], n: [.1, 1, -.2], f: .3 }, md: { p: [.1, 1.24, .25], c: [1, -.7, 0], d: [-.6, -.35, .6], n: [-.3, -.9, -.2], f: .6 } },
  poings: { bassin: [.024, -.01, 0, 0, .04, .05], tronc: [-.03, 0, -.06], tete: [0, 0, .06], pg: [-.14, .02, -.35], pd: [.11, 0, .3], mg: { p: [-.17, 1.01, .03], c: [-1, .1, -.35], d: [.75, -.4, .4], n: [.6, -.2, -.6], f: .7 }, md: { p: [.29, 1.15, .18], c: [.7, -1, -.3], d: [.1, .1, 1], n: [-1, 0, .1], f: 1 } },
  garde: { bassin: [0, -.004, 0, 0, 0, 0], tronc: [-.04, 0, 0], tete: [.03, 0, 0], pg: [-.14, 0, -.25], pd: [.14, 0, .25], mg: { p: [-.165, 1.045, .125], c: [-1, 0, -.35], d: [.8, -.45, .1], n: [.1, .2, -1], f: .75 }, md: { p: [.165, 1.045, .125], c: [1, 0, -.35], d: [-.8, -.45, .1], n: [-.1, .2, -1], f: .75 } },
  canne: { bassin: [0, -.05, -.04, .1, 0, 0], tronc: [.24, 0, 0], tete: [-.2, .05, .05], pg: [-.09, .02, -.2], pd: [.09, 0, .2], mg: { p: [-.02, 1.02, .3], c: [-1, -.4, 0], d: [.35, -.2, .9], n: [.3, -.9, 0], f: .75 }, md: { p: [.03, .985, .29], c: [1, -.4, 0], d: [-.2, -.1, 1], n: [-.3, -.95, 0], f: .85 } },
  timide: { bassin: [.015, -.005, 0, 0, -.1, .04], tronc: [.03, .08, -.05], tete: [.02, .02, .12], pg: [-.07, .03, .1], pd: [.08, 0, -.12], mg: { p: [-.07, 1.13, .2], c: [-1, -.8, 0], d: [.8, .3, .4], n: [.2, .2, -1], f: .6 }, md: { p: [.05, 1.16, .21], c: [1, -.8, 0], d: [-.8, .3, .4], n: [-.2, .2, -1], f: .6 } }
};
const ANONYMES = ['repos', 'croises', 'poches', 'mainsDevant']; let suivant = 0;

/* humain(options) : userData { os, maj(t), regard, baisse, M } */
export function humain(o = {}) {
  o = { haut: 0x1a2036, bas: 0x10131f, peau: 0xcaa38c, chev: 0x0b0c14, coupe: 'court', manteau: 1, larg: 1, taille: 1, lis: 0x5f86ff, oeil: 0, acc: 0x5f86ff, accs: [], age: 30, bras: 1, ...o };
  const { haut, bas, peau, manteau, larg: L, lis, accs, acc } = o, F = o.femme ?? (o.coupe === 'chignon' || o.coupe === 'queue'), A = n => accs.includes(n), or = o.or || '#c9a13a', orN = o.orN = new T.Color(or).getHex(), nu = !!o.muet;
  o.visage = { sourcil: F ? [3.4, .1, 1] : [5, .15, 0], iris: 0x4a3428, ...(F ? { longs: 1, levres: 'rgba(150,50,60,.55)', gros: 1.34 } : {}), ...o.visage };
  const g = groupe(), P = F ? FEMME : HOMME, c = { h: haut, b: bas, m: o.manteauC ?? haut, or, nom: o.badge }, tors = o.torse || 'simple', mch = o.manche || 'simple', jmb = o.jambe || 'simple', gant = o.gants;
  const eX = (F ? .15 : .175) * L, eY = 1.425, l1 = .275 * o.bras, l2 = .243 * o.bras, cY = eY - l1, pY = cY - l2, hX = F ? .082 : .086, hT = o.hautT = 1.5;
  /* os */
  const os = {}, art = (n, p, par) => { const b = os[n] = new T.Bone(); b.name = n; b.rotation.order = 'XYZ'; b.position.set(...p); par.add(b); return b; };
  art('bassin', [0, .93, 0], g); art('tronc', [0, .1, 0], os.bassin); art('tete', [0, hT - 1.03, 0], os.tronc);
  for (const s of [-1, 1]) { const n = s < 0 ? 'g' : 'd'; art('b' + n, [s * eX, eY - 1.03, 0], os.tronc); art('a' + n, [0, -l1, 0], os['b' + n]); art('m' + n, [0, -l2, 0], os['a' + n]); art('j' + n, [s * hX, 0, 0], os.bassin); art('k' + n, [0, -.43, 0], os['j' + n]); art('p' + n, [0, -.41, 0], os['k' + n]); art('pa' + n, [s * .1, .08, .02], os.bassin); }
  art('pan', [0, .08, -.06], os.bassin); art('queue', [0, .268, -.13], os.tete); art('queue2', [0, -.2, -.08], os.queue);
  g.updateMatrixWorld(true); const sq = new T.Skeleton(OS.map(n => os[n]));
  const M = {}, vivant = [], habiller = (l, m, e, x = {}) => { const G = fondre(l), s = new T.SkinnedMesh(G, m); s.bind(sq, new T.Matrix4()); s.frustumCulled = false; if (x.ombre !== false) { s.castShadow = true; s.receiveShadow = x.recoit !== false; } g.add(s); if (e) { const k = new T.SkinnedMesh(G, cerne(e)); k.bind(sq, new T.Matrix4()); k.frustumCulled = false; k.userData.contour = true; g.add(k); } return s; };
  /* planche des habits */
  const pl = page(['corps', tors, mch, jmb, haut, bas, o.mancheC, or, F], x => {
    x.fillStyle = '#fff'; x.fillRect(0, 0, 512, 512); rect(x, hex(haut), 0, 0, 346, 258); rect(x, hex(o.mancheC ?? haut), 346, 0, 166, 258); rect(x, hex(bas), 0, 258, 254, 254);
    zone(x, ZT, .5, .95, .56, q => TORSE[tors](q, c)); zone(x, ZM, .5, .32, .56, q => MANCHE[mch](q, c)); zone(x, ZJ, .5, .46, .86, q => JAMBE[jmb](q, c));
  });
  const corps = [], ceint = o.ceinture ?? 0x0c0d16, wT = p => { const k = lisse(.98, 1.14, p[1]); return [['bassin', 1 - k], ['tronc', k]]; };
  /* tronc */
  const ys = [1.505, 1.485, 1.462, 1.43, 1.4, 1.37, 1.32, 1.26, 1.2, 1.14, 1.08, 1.02, .97], anT = (Y, d = 0) => Y.map(y => { const [, w, a, b] = table(P, y); return { c: [0, y, (a - b) / 2 * .9], r: [w * L + d, (a + b) / 2 * (1 + (L - 1) * .8) + d], k: .94, v: (1.51 - y) / .56 }; });
  corps.push(tube(anT(ys), { n: 28, uv: ZT, w: wT })); corps.push(tube(anT([1.0, .94, .88, .84, .82]).map(a => ({ ...a, v: 0 })), { n: 20, col: bas, w: [['bassin', 1]] }));
  if (ceint !== null) { corps.push(tube(anT([1.015, 1.01, .985, .98]).map((a, i) => ({ ...a, r: a.r.map(v => v + (i % 3 ? .009 : .002)) })), { n: 24, col: ceint, w: [['bassin', 1]] })); const z = table(P, 1)[2] + .012; corps.push(piece(new T.BoxGeometry(.045, .036, .012), 'bassin', { p: [0, .998, z], col: orN })); }
  /* cou */
  if (!nu) corps.push(tube([[1.575, .9, -.006], [1.55, .88, -.006], [1.53, .92, -.008], [1.51, 1.05, -.01], [1.49, 1.4, -.012]].map(([y, k, z], i) => ({ c: [0, y, z], r: [(F ? .037 : .046) * k, (F ? .039 : .049) * k], w: [['tete', [1, .8, .5, .2, 0][i]], ['tronc', [0, .2, .5, .8, 1][i]]] })), { n: 14, col: peau, t: 1 }));
  const [mG, mD] = [POSES[o.pose]?.mg?.f ?? .35, POSES[o.pose]?.md?.f ?? .35];
  for (const s of [-1, 1]) {
    const n = s < 0 ? 'g' : 'd', B = 'b' + n, Av = 'a' + n, X = s * eX, e = (F ? .78 : .87) * (.8 + L * .2) * (o.ampleur || 1), y = t => t < .52 ? eY + .036 - (l1 + .036) * t / .52 : cY - l2 * (t - .52) / .48;
    /* manche */
    corps.push(tube([[0, .001, -.06, 1], [.012, .034, -.026, .7], [.035, .05, -.013, .5], [.07, .058, -.004, .3], [.15, .0625, 0, .05], [.28, .058, 0], [.4, .051, 0], [.47, .048, 0], [.52, .049, 0], [.57, .048, 0], [.68, .049, 0], [.8, .043, 0], [.9, .0405, 0], [.945, .042, 0], [.953, .036, 0], [.956, .001, 0]].map(([t, r, dx, tr = 0]) => { const c = lisse(.44, .6, t); return { c: [X + s * dx, y(t), 0], r: [r * e, r * e * 1.06], v: t, w: [['tronc', tr], [B, (1 - tr) * (1 - c)], [Av, c]], f: a => 1 + .035 * sin(a * 2 + t * 40) * lisse(.25, .5, t) }; }), { n: 14, uv: ZM }));
    if (gant !== undefined) corps.push(tube([[.07, .038], [.065, .043], [.0, .034], [-.003, .001]].map(([d, r]) => ({ c: [X, pY + d, 0], r: [r * e * 1.06, r * e * 1.14] })), { n: 12, col: gant, w: [['a' + n, 1]] }));
    corps.push(...mainGeo(s, X, pY, s < 0 ? mG : mD, gant ?? (nu ? peau : peau), o.doigts || 1));
    /* jambe */
    if (!o.tronque) {
      const q = o.fuseau || 1; corps.push(tube([[.94, .06, 0], [.9, .092, .0], [.82, .09, .002], [.72, .08, .006], [.6, .067, .008], [.53, .0595, .009], [.49, .058, .008], [.45, .0565, .002], [.37, .058, -.006], [.27, .052, -.008], [.17, .045, -.004], [.11, .046, 0], [.085, .043, .002]].map(([Y, r, z]) => { const k = lisse(.56, .43, Y); return { c: [s * (hX + (Y > .8 ? 0 : 0)), Y, z], r: [r * q * (F ? .95 : 1) * (.9 + .1 * L), r * q * 1.06], v: (.95 - Y) / .86, t: .55 + .45 * lisse(manteau ? .85 : 1, manteau ? .55 : .7, Y), w: [['j' + n, 1 - k], ['k' + n, k]], f: a => 1 + .03 * sin(a * 2 + Y * 34) * lisse(.6, .4, Y) }; }), { n: 14, uv: ZJ }));
      const cs = o.chaussure ?? 0x0b0c14, x = s * hX, w = [['p' + n, 1]], pied = (d, z0, z1, h, k) => tube([[-.062, .3, .4], [-.058, .85, .8], [-.03, 1, 1], [.03, 1, .92], [.075, 1.08, .66], [.115, 1.08, .55], [.15, .9, .48], [.168, .5, .4], [.172, .1, .3]].map(([z, rx, ry]) => ({ c: [x, d + h * ry, z], r: [.041 * rx * k, h * ry], X: [1, 0, 0], Z: [0, 1, 0], k: .8 })), { n: 12, col: cs, w }); corps.push(pied(.018, 0, 0, .043, 1));
      corps.push(tube([[-.069, .01], [-.066, .8], [-.05, 1.06], [.03, 1.02], [.1, 1.16], [.15, .98], [.176, .45], [.182, .01]].map(([z, rx]) => ({ c: [x, .012, z], r: [.043 * rx, .012], X: [1, 0, 0], Z: [0, 1, 0], k: .5 })), { n: 8, col: o.semelle ?? 0x23263a, w })); corps.push(tube([[.135, .049], [.12, .052], [.075, .048], [.05, .044]].map(([y, r]) => ({ c: [x, y, .002], r: [r, r * 1.12] })), { n: 12, col: cs, w: [['k' + n, .4], ['p' + n, .6]] }));
    }
  }
  accessoires(o, corps, { A, F, L, eX, eY, pY, orN, P, hX });
  M.h = M.p = M.b = habiller(corps, etoffe(0xffffff, { map: pl, lis, lisF: .32 }), .0062).material;
  /* manteau */
  if (manteau) {
    const H = 1.0 - .55 * manteau, st = o.coupeM || 'simple', la = 1.15, hT2 = 1.5 - H, ev = o.evase ?? .2, ferm = o.ferme ?? .1, d = o.epais ?? .016, Y = [1.505, 1.485, 1.462, 1.43, 1.39, 1.34, 1.28, 1.2, 1.12, 1.05]; for (let i = 1; i <= 8; i++) Y.push(1.05 - (1.05 - H) * i / 8);
    const pm = page(['manteau', st, c.m, or, H, o.badge], x => { x.fillStyle = hex(c.m); x.fillRect(0, 0, 512, 512); zone(x, [0, 0, 512, 512], 0, la, hT2, q => MANTEAU[st](q, c, la, hT2)); });
    const an = Y.map(y => { const [, w, a, b] = table(P, max(y, .95)), q = max(0, 1.02 - y), k = lisse(1.03, H, y), o1 = y > 1.2 ? ferm + (o.col1 ?? .42) * lisse(1.16, 1.5, y) : ferm + (o.col2 ?? .3) * lisse(1.02, H, y); return { c: [0, y, (a - b) / 2 * .9 - k * .008], r: [w * L + d + q * ev + .014 * lisse(1, .88, y), (a + b) / 2 * (1 + (L - 1) * .8) + d + q * ev * .9 + .03 * lisse(1, .84, y)], k: .96, a: [o1, 2 * PI - o1], v: (1.5 - y) / hT2, t: .5 + .5 * lisse(H - .1, 1.2, y), f: t => 1 + k * (.045 * sin(t * 7 + 1) + .025 * sin(t * 12)) }; });
    const wM = p => { const k = lisse(.98, .6, p[1]), s = lisse(-.05, .05, p[0]), z = lisse(-.02, -.12, p[2]); return p[1] > .98 ? wT(p) : [['bassin', 1.001 - k], ['pan', k * .8 * z], [p[0] < 0 ? 'jg' : 'jd', k * .6 * (1 - z)], [p[0] < 0 ? 'pag' : 'pad', k * .4 * (1 - z)]]; };
    const poil = [], l = [tube(an, { n: 44, uv: [0, 0, 512, 512], w: wM, ouvert: true })];
    const col = (R, y0, h, ou, ev2, cc, m = 1) => l.push(tube([[0, 1.3, 0], [.3, 1.02, .2], [.7, 1, .7], [1, 1 + ev2, 1], [1.02, .97 + ev2, 1], [.6, .9, .6], [.1, .9, .1]].map(([t, k], i) => ({ c: [0, y0 + h * t, -.008 - h * t * .12], r: [R * k, R * k * .98] })).reverse(), { n: 26, a0: ou, a1: 2 * PI - ou, ouvert: true, col: cc, w: [['tronc', 1]] }));
    if (o.col === 'montant') { col((F ? .066 : .078) * (.6 + .4 * L), 1.472, o.colH || .095, .62, .16, hexN(c.m, .62)); } else if (o.col === 'fourrure') { const r = alea(3); for (let k = 0; k < 3; k++) for (let i = 0; i < 40; i++) { const a = .45 + ((i + k / 3) / 40) * (2 * PI - .9), R = .1 + k * .022, y = 1.5 - k * .012 - lisse(1.3, .4, min(a, 2 * PI - a)) * .11 + r() * .012, x = sin(a), z = cos(a), e = .8 + r() * .5; poil.push(serpent([[x * R * .8, y - .01, z * R * .8], [x * R * 1.15, y + .024 * e, z * R * 1.1], [x * R * 1.45, y + .008, z * R * 1.35], [x * R * 1.62, y - .028 * e, z * R * 1.46]], t => [.0145 * (1 - t * .92), .011 * (1 - t * .9)], { m: 5, n2: 5, col: 0xa89e8e, t: t => .42 + .62 * t, w: [['tronc', 1]], n: [x, .5, z] })); } } else if (o.col !== 'nul') col((F ? .07 : .08) * (.6 + .4 * L), 1.475, .062, .5, .28, hexN(c.m, 1.25));
    M.m = habiller(l, etoffe(0xffffff, { map: pm, lis, lisF: .4, side: T.DoubleSide }), .0068).material; if (poil.length) habiller(poil, etoffe(0xffffff, { lis, lisF: .15 }), 0);
  }
  /* tête */
  const tete = os.tete, vis = o.visage;
  if (o.sansVisage) { const m = habiller([(() => { const q = geoTete(.92), P = q.attributes.position, C = q.attributes.color; for (let i = 0; i < C.count; i++) { const k = 1 - .72 * lisse(.12, .235, P.getY(i)); C.setXYZ(i, k, k, k); } q.translate(0, hT, 0); return q; })()], etoffe(o.sansVisage, { lis, lisF: .9 }), .006); M.v = m.material; }
  else {
    const carr = o.machoire ?? (F ? .95 : 1.08), pv = page(['visage', o.peau, vis, o.age, o.chev, o.graine], x => dessinVisage(x, o)), G = geoTete(carr, o.menton); G.translate(0, hT, 0); const mv = M.p = etoffe(0xffffff, { map: pv, lis, lisF: .28, vertexColors: false }); habiller([G], mv, .005, { recoit: false });
    corps.length = 0; const oreilles = [-1, 1].map(s => piece(new T.SphereGeometry(.02, 10, 8), 'tete', { p: [s * .0725, hT + .152, -.012], r: [0, s * .5, s * .12], e: [.42, 1.35, .85], col: peau, t: .85 })); if (!['carre', 'capuche', 'long'].includes(o.coupe)) habiller(oreilles, M.b, .004);
    const pe = page(['yeux', vis, o.chev, o.chevS], x => dessinYeux(x, o)), me = new T.MeshBasicMaterial({ map: pe, transparent: true, depthWrite: false, color: vis.eclat || 0x9a96a4 });
    const P3 = [0, 1, 2].map(n => { const m = new T.Mesh(geoYeux(n, carr), me); m.visible = !n; tete.add(m); return m; }); vivant.push((t, p) => { const c = (t + p * 1.7) % 4.3, d = (t + p) % 11, b = c < .16 ? c / .16 : d < .14 ? d / .14 : -1, k = b < 0 ? 0 : b < .25 || b > .75 ? 1 : 2; P3.forEach((m, i) => { m.visible = i === k; }); });
    if (o.oeil) for (const s of [-1, 1]) { maille(new T.SphereGeometry(.009, 8, 6), lum(o.oeil), [s * .032, .165, .083], [0, 0, 0], { dans: tete, ombre: false, e: [1.5, .7, .6] }); lueur(o.oeil, .16, .8, [s * .032, .165, .1], tete); }
  }
  const ch = o.coupe === 'nu' ? [] : coiffure(o); if (ch.length) M.c = habiller(ch, etoffe(0xffffff, { lis, lisF: .75, side: T.FrontSide }), .0045, { recoit: false }).material; M.c = M.c || M.b;
  M.a = lum(acc); coiffes(o, os, { A, hT, habiller, lis, vivant, c, M, orN });
  maille(new T.CircleGeometry(.38, 20), new T.MeshBasicMaterial({ color: 0, transparent: true, opacity: .5, depthWrite: false }), [0, .012, 0], [-PI / 2, 0, 0], { dans: g, ombre: false });
  /* pose */
  const ps = POSES[o.pose] || POSES[ANONYMES[suivant++ % (manteau ? 4 : 2)]]; let pd = null;
  if (!ps.neutre) {
    const [x, y, z, rx, ry, rz] = ps.bassin; os.bassin.position.set(x, .93 + y, z); os.bassin.rotation.set(rx, ry, rz); os.tronc.rotation.set(...ps.tronc); os.tete.rotation.set(...ps.tete); if (ps.queue) os.queue.rotation.set(...ps.queue); const e = L * (F ? .94 : 1);
    for (const s of [-1, 1]) { const n = s < 0 ? 'g' : 'd', f = ps['p' + n], m = ps['m' + n], b = 1 + (o.bras - 1) * .5; plier(g, os['j' + n], os['k' + n], os['p' + n], [f[0], .1, f[1]], [s * .12 + sin(f[2]) * .4, 0, 1], -1, new T.Quaternion().setFromEuler(new T.Euler(0, f[2], 0))); plier(g, os['b' + n], os['a' + n], os['m' + n], [m.p[0] * e, o.bras > 1 && m.p[1] < 1 ? m.p[1] - .1 : m.p[1], m.p[2] * (o.prof || 1)], m.c, 1, paume(s, m.d, m.n)); }
  }
  if (o.jambes) { for (const n of ['jg', 'jd']) os[n].scale.set(1.12, o.jambes, 1.12); os.bassin.position.y -= (1 - o.jambes) * .9; }
  tenus(o, os, { A, lis, orN, g, M });
  for (const n of OS) os[n].userData.r = os[n].rotation.clone();
  tete.scale.setScalar(o.tete || (F ? 1.1 : 1.08)); g.scale.setScalar(o.taille); g.userData.os = os; g.userData.M = M;
  g.children.concat(tete.children).forEach(m => { if (m.isSkinnedMesh) m.geometry.addEventListener('dispose', () => sq.dispose()); });
  const ph = alea((o.graine || 1) + suivant)() * 9, R = n => os[n].userData.r, vent = o.vent ?? 1;
  g.userData.maj = t => {
    const s = sin(t * 1.45 + ph), l = sin(t * .43 + ph); os.tronc.scale.set(1 + s * .006, 1 + s * .004, 1 + s * .013); os.tronc.rotation.set(R('tronc').x + s * .008, R('tronc').y + l * .02, R('tronc').z + sin(t * .31 + ph) * .012);
    tete.rotation.set(R('tete').x + sin(t * .5 + ph) * .022 + (g.userData.baisse || 0), R('tete').y + sin(t * .35 + ph) * .08 + (g.userData.regard || 0), R('tete').z + sin(t * .27 + ph) * .02);
    for (const n of ['bg', 'bd']) os[n].rotation.x = R(n).x - s * .012; for (const n of ['ag', 'ad']) os[n].rotation.x = R(n).x + sin(t * .7 + ph) * .012;
    os.pan.rotation.x = .05 + sin(t * 1.1 + ph) * .05 * vent; os.pag.rotation.z = -.02 + sin(t * 1.3 + ph) * .035 * vent; os.pad.rotation.z = .02 + sin(t * 1.3 + ph + .8) * .035 * vent; os.pag.rotation.x = sin(t * .9 + ph) * .05 * vent; os.pad.rotation.x = sin(t * .9 + ph + 1) * .05 * vent;
    os.queue.rotation.set(R('queue').x + sin(t * 1.2 + ph) * .05, 0, R('queue').z + sin(t * .8 + ph) * .09 * vent); os.queue2.rotation.set(sin(t * 1.2 + ph - .7) * .1, 0, sin(t * .8 + ph - .9) * .16 * vent); vivant.forEach(f => f(t, ph));
  };
  g.userData.maj(0); return g;
}
const hexN = (h, k) => { const c = [16, 8, 0].map(d => min(255, (h >> d & 255) * k) | 0); return c[0] << 16 | c[1] << 8 | c[2]; };

/* Pièces cousues au corps (espace du mannequin). */
function accessoires(o, l, { A, F, L, eX, eY, pY, orN, P, hX }) {
  const T1 = [['tronc', 1]], b = (os, p, d, col, r) => l.push(piece(new T.BoxGeometry(...d), os, { p, col, r }));
  if (A('epauliere')) { const s = -1, x = s * eX; for (let i = 0; i < 3; i++) l.push(tube([[.0565, .001], [.05, .055], [.03, .083], [-.005, .094], [-.03, .09], [-.031, .08]].map(([y, r]) => ({ c: [x + s * (.004 + i * .006), eY + .018 + y - i * .045, 0], r: [r * (1 - i * .07), r * (1 - i * .05)], k: .9 })), { n: 14, col: i % 2 ? 0x16224c : 0x22357a, w: [[s < 0 ? 'bg' : 'bd', 1]] }), tube([[-.024, .094], [-.034, .096], [-.036, .09]].map(([y, r]) => ({ c: [x + s * (.004 + i * .006), eY + .018 + y - i * .045, 0], r: [r * (1 - i * .07), r * (1 - i * .05)], k: .9 })), { n: 14, col: orN, w: [[s < 0 ? 'bg' : 'bd', 1]] })); b('bg', [x - .1, eY + .03, 0], [.012, .05, .05], orN, [0, 0, .3]); }
  if (A('sangles')) { b('bassin', [-.15 * L, .955, .06], [.05, .085, .06], 0x1c2036, [0, -.5, 0]); b('bassin', [-.15 * L, .985, .063], [.056, .03, .066], 0x2a3158, [0, -.5, 0]); b('jd', [.17, .76, .02], [.03, .11, .075], 0x1c2036); b('jd', [.18, .79, .02], [.016, .014, .08], orN); l.push(tube([[.81, .098], [.785, .097]].map(([y, r]) => ({ c: [hX, y, .003], r: [r, r * 1.05] })), { n: 14, col: 0x0c0f1e, w: [['jd', 1]] })); }
  if (A('epaulettes')) for (const s of [-1, 1]) { const n = s < 0 ? 'bg' : 'bd', x = s * eX; l.push(tube([[.064, .001], [.056, .06], [.035, .086], [.014, .09], [.01, .08]].map(([y, r]) => ({ c: [x, eY + y - .004, 0], r: [r, r], k: .85 })), { n: 16, col: orN, w: [[n, .8], ['tronc', .2]] })); for (let i = 0; i < 12; i++) { const a = i / 11 * PI - PI / 2, X = s * cos(a) * .085, Z = sin(a) * .085; l.push(serpent([[x + X, eY + .02, Z], [x + X * 1.08, eY - .02, Z * 1.08], [x + X * 1.03, eY - .06, Z * 1.03]], t => [.008 * (1 - t * .4), .008 * (1 - t * .4)], { m: 3, n2: 5, col: orN, w: [[n, 1]] })); } }
  if (A('sac')) { l.push(piece(new T.BoxGeometry(.27, .34, .13, 3, 3, 2), 'tronc', { p: [0, 1.26, -.17], col: o.sacC ?? 0x3a4a3a })); b('tronc', [0, 1.45, -.165], [.28, .06, .14], hexN(o.sacC ?? 0x3a4a3a, .7)); for (const s of [-1, 1]) l.push(serpent([[s * .1, 1.45, -.1], [s * .115 * L, 1.485, .0], [s * .115 * L, 1.42, .1], [s * .115 * L, 1.3, .137], [s * .125 * L, 1.16, .105], [s * .15 * L, 1.1, 0]], () => [.019, .006], { m: 12, k: .6, col: hexN(o.sacC ?? 0x3a4a3a, .75), w: T1, n: p => [p.x * .3, .3, p.z] })); }
  if (A('besace')) { b('bassin', [.215, .84, .05], [.1, .19, .22], 0x3a2a24, [0, 0, .06]); b('bassin', [.225, .895, .055], [.106, .1, .226], 0x523a30, [0, 0, .06]); b('bassin', [.281, .87, .055], [.004, .06, .018], 0xa8a49c, [0, 0, .06]); b('bassin', [.281, .87, .055], [.004, .018, .06], 0xa8a49c, [0, 0, .06]); l.push(serpent([[-.1, 1.47, -.03], [-.09, 1.475, .06], [-.02, 1.36, .145], [.06, 1.2, .14], [.15, 1.05, .12], [.215, .93, .06]], () => [.019, .006], { m: 14, k: .6, col: 0x2a1c18, w: undefined, poids: t => t < .6 ? [['tronc', 1]] : [['bassin', lisse(.6, 1, t)], ['tronc', 1 - lisse(.6, 1, t)]], n: p => [p.x * .3, .2, p.z] })); }
  if (A('echarpe')) { const C = new T.Color(o.acc).getHex(); for (const [y, R, e, t] of [[1.475, .092, .034, .85], [1.512, .08, .036, 1]]) l.push(tube(Array.from({ length: 21 }, (_, i) => { const a = i / 20 * 2 * PI, x = sin(a), z = cos(a); return { c: [x * R * 1.12, y + sin(a * 2 + y * 9) * .008 - z * .012, z * R - .004], r: [e * (1 + .12 * sin(a * 5)), e * .8], X: [0, 1, 0], Z: [x, 0, z], t: t * (.92 + .12 * sin(a * 5)) }; }), { n: 9, col: C, w: T1 })); for (const [x, L2, c2] of [[.045, .3, .95], [.012, .22, .8]]) l.push(serpent([[x, 1.49, .1], [x + .012, 1.42, .152], [x + .02, 1.3, .163], [x + .012, 1.45 - L2, .15]], t => [.032 * (1 + t * .15), .009], { m: 8, k: .7, col: C, t: t => c2 * (t > .86 ? 1.4 : 1), w: T1, n: [0, 0, 1] })); }
  if (A('gants-ceinture')) { for (const s of [0, 1]) l.push(piece(new T.BoxGeometry(.045, .12, .022), 'bassin', { p: [.12 + s * .025, .93, .1], r: [.05, .3, .15 + s * .2], col: 0x6a5a3a, t: 1 - s * .25 })); }
  if (A('thermos')) { l.push(piece(new T.CylinderGeometry(.034, .034, .19, 12), 'bassin', { p: [-.2 * L, .9, .02], col: 0x5a7a6a }), piece(new T.CylinderGeometry(.03, .036, .05, 12), 'bassin', { p: [-.2 * L, 1.015, .02], col: 0xa8b0bc })); }
  if (A('radio')) { b('tronc', [.105, 1.35, .135], [.04, .075, .03], 0x0a0c16); l.push(piece(new T.CylinderGeometry(.004, .004, .1, 5), 'tronc', { p: [.118, 1.43, .135], col: 0x0a0c16 })); }
  if (A('tablier')) l.push(tube([1.0, .9, .78, .66, .6].map(y => ({ c: [0, y, .02], r: [.17 * L + (1 - y) * .1, .125 + (1 - y) * .1] })), { n: 14, a0: -1.1, a1: 1.1, ouvert: true, col: o.tablierC ?? 0x8a8478, w: [['bassin', 1]] }));
  if (A('jupe')) l.push(tube([1.0, .94, .86, .76, .66, .58, .57].map((y, i) => ({ c: [0, y, .0], r: [(i > 5 ? .1 : .148 + (1 - y) * (o.jupeE ?? .06)) * L, i > 5 ? .08 : .112 + (1 - y) * (o.jupeE ?? .06)], f: a => 1 + .02 * sin(a * 9) * (1 - y) * 3 })), { n: 26, col: o.jupeC ?? o.bas, w: p => { const k = lisse(.95, .6, p[1]); return [['bassin', 1 - k * .7], [p[0] < 0 ? 'jg' : 'jd', k * .7]]; } }));
  if (A('chale')) l.push(tube([[1.52, .062], [1.49, .1], [1.45, .185], [1.38, .235], [1.26, .262], [1.14, .275], [1.12, .26]].map(([y, r]) => ({ c: [0, y, .005], r: [r * L, r * .72 + .02], f: a => 1 + .035 * sin(a * 8) * lisse(1.48, 1.2, y) })), { n: 34, col: o.chaleC ?? 0x5a3a58, w: T1 }));
  if (A('capuche-bas')) for (const [y, R, e] of [[1.47, .1, .036], [1.505, .085, .03]]) l.push(tube(Array.from({ length: 17 }, (_, i) => { const a = i / 16 * 2 * PI, x = sin(a), z = cos(a); return { c: [x * R * 1.1, y - lisse(0, 1, z) * .02, z * R - .012], r: [e, e * .9], X: [0, 1, 0], Z: [x, 0, z] }; }), { n: 8, col: o.haut, w: T1 }));
}
/* Ce qui se porte sur la tête. */
function coiffes(o, os, { A, hT, habiller, lis, vivant, c, M, orN }) {
  const l = [], W = [['tete', 1]], an = (t, z = -.012, X = 1, Z = 1.2) => t.map(([y, r]) => ({ c: [0, hT + y, z], r: [r * X, r * Z] }));
  if (A('casque')) { const k = o.casqueC ?? 0xc8961c; l.push(tube(an([[.338, .001], [.336, .03], [.322, .066], [.295, .09], [.26, .1015], [.232, .104], [.228, .098]]), { n: 26, col: k, w: W })); l.push(tube([[.236, 1], [.23, 1.16], [.224, 1.17], [.222, 1]].map(([y, r]) => ({ c: [0, hT + y, -.012 + .012 * (r > 1)], r: [.106 * r, .125 * r], f: a => 1 + (r > 1 ? .13 * Math.pow(max(0, cos(a)), 2) : 0) })), { n: 28, col: k, t: .85, w: W })); for (const x of [-.03, 0, .03]) l.push(serpent([[x, hT + .262, .117], [x, hT + .32, .072], [x, hT + .345 - abs(x) * .3, -.012], [x, hT + .32, -.1], [x, hT + .27, -.13]], () => [.008, .006], { m: 10, col: k, t: 1.15, w: W, n: p => [0, p.y - hT - .2, p.z] })); if (!o.oeil) { l.push(piece(new T.CylinderGeometry(.026, .022, .035, 12), 'tete', { p: [0, hT + .272, .13], r: [PI / 2, 0, 0], col: 0x1a1c28 })); maille(new T.CircleGeometry(.021, 14), lum(0xfff3d0), [0, .272, .1485], [0, 0, 0], { dans: os.tete, ombre: false }); os.lampe = lueur(0xfff0c0, .26, .75, [0, .272, .165], os.tete); } l.push(serpent([[-.076, hT + .22, 0], [-.07, hT + .12, .02], [-.03, hT + .062, .05], [.03, hT + .062, .05], [.07, hT + .12, .02], [.076, hT + .22, 0]], () => [.005, .003], { m: 14, col: 0x14141c, w: W, n: [0, 0, 1] })); }
  if (A('chapeau')) { l.push(tube([[.235, .5, .5], [.24, .82, .82], [.222, 1, 1], [.214, 1.005, 1.005], [.226, .8, .8], [.23, .5, .5]].map(([y, r]) => ({ c: [0, hT + y, 0], r: [.36 * r, .35 * r], f: a => 1 + .03 * sin(a * 2 + .6), k: 1 })), { n: 44, col: o.chapeauC ?? 0x17121f, w: W })); l.push(tube([[.47, .001], [.468, .07], [.455, .092], [.44, .096], [.36, .102], [.27, .115], [.232, .125]].map(([y, r]) => ({ c: [0, hT + y, -.012], r: [r * .98, r * 1.1], f: a => 1 - (y > .43 ? .12 * Math.pow(abs(cos(a)), 6) : 0) })), { n: 26, col: o.chapeauC ?? 0x17121f, w: W })); l.push(tube([[.282, .1165], [.278, .121], [.246, .1245], [.242, .12]].map(([y, r]) => ({ c: [0, hT + y, -.012], r: [r, r * 1.12] })), { n: 26, col: 0x5a4a98, w: W })); }
  if (A('casquette')) { l.push(tube(an([[.318, .001], [.316, .05], [.306, .09], [.285, .108], [.262, .1], [.25, .088], [.222, .087]]), { n: 26, col: o.cassC ?? 0x141c36, w: W })); l.push(nappe(14, 3, (u, v) => { const a = (u - .5) * 2.5, R = 1 + v * .55 * Math.pow(max(0, cos(a * 1.15)), .7); return { p: [sin(a) * .087 * R, hT + .228 - v * .026 * cos(a), -.012 + cos(a) * .105 * R], c: teinte(0x090c18), w: W }; })); l.push(piece(new T.OctahedronGeometry(.02), 'tete', { p: [0, hT + .27, .112], e: [1, 1.1, .4], col: orN })); l.push(tube([[.236, .0885], [.234, .0905], [.226, .0905], [.224, .0885]].map(([y, r]) => ({ c: [0, hT + y, -.012], r: [r, r * 1.2] })), { n: 26, col: orN, w: W })); }
  if (o.coupe === 'capuche') { const k = o.capC ?? o.manteauC ?? o.haut; l.push(tube([[.345, .012, -.03, .2], [.335, .055, -.03, .75], [.305, .088, -.028, 1.0], [.25, .108, -.022, .95], [.18, .113, -.02, .86], [.11, .108, -.018, .85], [.05, .104, -.012, .8], [.0, .125, -.005, .62], [-.03, .15, 0, .5]].map(([y, r, z, ou], i) => ({ c: [0, hT + y, z], r: [r, r * 1.16], a: [ou, 2 * PI - ou], w: i > 6 ? [['tronc', 1]] : W, t: 1 })), { n: 34, col: k, w: W, ouvert: true })); }
  if (l.length) habiller(l, etoffe(0xffffff, { lis, lisF: .6, side: T.DoubleSide }), .006, { recoit: false });
  if (A('lunettes')) { const q = [-1, 1].map(s => piece(new T.TorusGeometry(.0195, .0022, 6, 20), 'tete', { p: [s * .032, hT + .163, .093], r: [0, s * .22, 0], e: [1.1, .82, 1], col: 0x10121c })); q.push(piece(new T.CylinderGeometry(.002, .002, .024, 5), 'tete', { p: [0, hT + .167, .098], r: [0, 0, PI / 2], col: 0x10121c })); for (const s of [-1, 1]) { q.push(serpent([[s * .052, hT + .167, .088], [s * .068, hT + .168, .055], [s * .0755, hT + .168, .0]], () => [.0022, .0022], { m: 4, n2: 5, col: 0x10121c, w: W, n: [0, 1, 0] })); maille(new T.CircleGeometry(.0185, 16), new T.MeshBasicMaterial({ color: 0xa8ccff, transparent: true, opacity: .16, depthWrite: false }), [s * .032, .163, .0935], [0, s * .22, 0], { dans: os.tete, ombre: false, e: [1.1, .82, 1] }); } habiller(q, M.b, 0); }
  if (A('clope')) habiller([serpent([[.012, hT + .1, .092], [.026, hT + .096, .117], [.041, hT + .091, .142]], () => [.0042, .0042], { m: 4, col: 0xd8d2c4, w: W, n: [0, 1, 0] }), serpent([[.012, hT + .1, .092], [.02, hT + .098, .106]], () => [.0045, .0045], { m: 2, col: 0xb8803a, w: W, n: [0, 1, 0] })], M.b, .002);
  if (A('barbiche')) { const b = []; for (let i = 0; i < 9; i++) { const a = (i - 4) * .22; b.push(serpent([[sin(a) * .05, hT + .078 + abs(a) * .02, .078 * cos(a)], [sin(a) * .045, hT + .06, .085 * cos(a)], [sin(a) * .03, hT + .038 + abs(a) * .012, .08 * cos(a)]], t => [.012 * (1 - t * .85), .008 * (1 - t * .8)], { m: 5, col: o.chev, t: t => .8 + t * .4, w: W, n: [sin(a), 0, cos(a)] })); } habiller(b, M.c, .003); }
}
/* Objets en main (posés une fois la pose prise). */
function tenus(o, os, { A, lis, orN, g, M }) {
  g.updateMatrixWorld(true); const dansMain = (n, s) => { const G = groupe([-s * .034, -.08, 0], [0, 0, 0], os[n]); return G; }, poser = (dans, l, e = .005, m) => { const G = fondre(l), x = new T.Mesh(G, m || etoffe(0xffffff, { lis, lisF: .6 })); x.castShadow = true; dans.add(x); const k = new T.Mesh(G, cerne(e)); k.userData.contour = true; dans.add(k); return x; }, P = (geo, x) => piece(geo, 'bassin', x);
  /* groupe vertical ancré à la main */
  const vertical = (n, s, inc = [0, 0]) => { const G = dansMain(n, s); g.updateMatrixWorld(true); G.quaternion.copy(os[n].getWorldQuaternion(new T.Quaternion()).invert().multiply(new T.Quaternion().setFromEuler(new T.Euler(inc[0], 0, inc[1])))); G.userData.y = G.getWorldPosition(V()).y; return G; };
  if (A('lance')) {
    const G = vertical('md', 1, [.02, -.045]), y = G.userData.y, b = 1.02, l = [P(new T.CylinderGeometry(.0125, .0125, y + b - .06, 9), { p: [0, (b - y + .06) / 2, 0], col: 0x141c3a }), P(new T.ConeGeometry(.017, .09, 8), { p: [0, -y + .045, 0], r: [PI, 0, 0], col: orN })]; for (const [q, h, r] of [[-.24, .16, .0155], [.0, .2, .0155], [b - .02, .1, .022], [b + .035, .03, .034]]) l.push(P(new T.CylinderGeometry(r, r * .9, h, 10), { p: [0, q, 0], col: q === .0 ? 0x2a3f86 : orN }));
    for (const s of [-1, 1]) l.push(serpent([[0, b + .02, 0], [s * .05, b + .035, 0], [s * .085, b + .09, 0], [s * .078, b + .17, 0]], t => [.014 * (1 - t * .85), .007], { m: 7, col: orN, w: [['bassin', 1]], n: [0, 0, 1] })); for (const [x, c2] of [[-.02, 0xa8323e], [.012, 0x8a2430]]) l.push(serpent([[0, b - .03, .02], [x * 2, b - .14, .035], [x * 3.2, b - .26, .03], [x * 2.4, b - .37, .035]], t => [.016 * (1 - t * .5), .004], { m: 8, k: .8, col: c2, w: [['bassin', 1]], n: [0, 0, 1] })); poser(G, l);
    const lame = new T.Shape(); lame.moveTo(0, .47); lame.quadraticCurveTo(.03, .3, .047, .15); lame.lineTo(.03, .11); lame.lineTo(.036, .06); lame.lineTo(.012, 0); lame.lineTo(-.012, 0); lame.lineTo(-.036, .06); lame.lineTo(-.03, .11); lame.lineTo(-.047, .15); lame.quadraticCurveTo(-.03, .3, 0, .47); const E = new T.ExtrudeGeometry(lame, { depth: .004, bevelEnabled: true, bevelThickness: .011, bevelSize: .007, bevelSegments: 1, curveSegments: 6 }); E.translate(0, b + .04, -.002);
    maille(E, mat(0x6f86c8, { lis: 0xcfe0ff, lisF: .7, lueur: 0x1c3a9a, lueurF: .55 }), [0, 0, 0], [0, 0, 0], { dans: G, contour: .005 }); maille(new T.PlaneGeometry(.007, .3), lum(0xa8ccff), [0, b + .22, .0165], [0, 0, 0], { dans: G, ombre: false }); lueur(0x4f7dff, .55, .38, [0, b + .22, 0], G);
  }
  if (A('balai')) { const G = vertical('md', 1, [.06, -.1]), y = G.userData.y; poser(G, [P(new T.CylinderGeometry(.011, .011, y + .28, 8), { p: [0, (.44 - y) / 2, 0], col: 0x8a5a34 }), P(new T.BoxGeometry(.3, .045, .06), { p: [0, .16 - y, 0], col: 0x7a3a3a }), P(new T.BoxGeometry(.31, .11, .07), { p: [0, .085 - y, 0], col: 0xb89a58 })]); }
  if (A('canne')) { const G = vertical('md', 1, [.05, 0]), y = G.userData.y; poser(G, [P(new T.CylinderGeometry(.012, .009, y, 8), { p: [0, -y / 2, 0], col: 0x4a3026 }), serpent([[0, -.02, 0], [0, .035, 0], [0, .05, .03], [0, .035, .07], [0, .01, .075]], () => [.014, .014], { m: 9, col: 0x5a3a2c, w: [['bassin', 1]], n: [1, 0, 0] })]); }
  const milieu = (dy = 0, dz = 0) => { const a = os.mg.getWorldPosition(V()), b = os.md.getWorldPosition(V()), m = a.add(b).multiplyScalar(.5); m.y += dy; m.z += dz; return groupe(os.tronc.worldToLocal(m).toArray(), [0, 0, 0], os.tronc); };
  if (A('registre')) { const G = milieu(.075, .085); G.rotation.x = .82; G.scale.setScalar(.88); const l = []; for (const s of [-1, 1]) l.push(P(new T.BoxGeometry(.205, .012, .3), { p: [s * .1, 0, 0], r: [0, 0, s * .16], col: 0x3a2350 }), P(new T.BoxGeometry(.185, .03, .275), { p: [s * .095, .02, 0], r: [0, 0, s * .16], col: 0x8a8292 })); l.push(P(new T.BoxGeometry(.03, .016, .302), { p: [0, -.014, 0], col: orN })); poser(G, l); const e = toile(256, 256, q => { q.fillStyle = '#8c8494'; q.fillRect(0, 0, 256, 256); const r = alea(3); for (let i = 0; i < 17; i++) for (let k = 0; k < 2; k++) { let x = 10 + k * 130; while (x < 100 + k * 130) { const w = 5 + r() * 16; q.fillStyle = r() > .93 ? '#a02030' : '#1c1626'; q.fillRect(x, 12 + i * 14, w, 2.4); x += w + 5; } } }); for (const s of [-1, 1]) { const m = maille(new T.PlaneGeometry(.18, .27), new T.MeshToonMaterial({ map: e, emissive: 0x6a50c8, emissiveIntensity: .1 }), [s * .093, .037, 0], [-PI / 2, s * .16, 0], { dans: G, ombre: false }); m.rotation.set(-PI / 2, 0, 0); m.rotateY(s * .16); } lueur(0x8a70ff, .7, .22, [0, .1, 0], G); }
  if (A('dossier')) { const G = milieu(.01, .0); G.rotation.set(-.06, 0, .1); G.position.z -= .025; poser(G, [P(new T.BoxGeometry(.22, .29, .022), { col: 0x8a6a3a }), P(new T.BoxGeometry(.2, .28, .014), { p: [.006, .012, .006], col: 0xb0b4c0 }), P(new T.BoxGeometry(.22, .29, .006), { p: [0, 0, .016], col: 0xa88446 }), P(new T.BoxGeometry(.09, .035, .003), { p: [0, .05, .021], col: 0xc8ccd8 })]); }
  if (A('tablette')) { const G = groupe([0, 0, 0], [0, 0, 0], os.tronc), m = os.mg.getWorldPosition(V()); m.x += .07; m.y += .13; m.z += .05; G.position.copy(os.tronc.worldToLocal(m)); G.rotation.set(-.75, .1, 0); poser(G, [P(new T.BoxGeometry(.2, .28, .014), { col: 0x1a2034 }), P(new T.BoxGeometry(.06, .02, .02), { p: [0, .135, .01], col: 0xa8b0c4 })]); maille(new T.PlaneGeometry(.18, .25), lum(0x3560b8), [0, -.005, .009], [0, 0, 0], { dans: G, ombre: false }); lueur(0x5f9cff, .5, .3, [0, .05, .06], G); }
  if (A('stylo')) { const G = dansMain('md', 1); poser(G, [P(new T.CylinderGeometry(.0045, .003, .13, 7), { p: [0, -.03, .02], r: [.5, 0, 0], col: 0x18244a })], .002); }
  if (A('peluche')) { const G = milieu(.02, .04), q = 0x9a7a5a; poser(G, [P(new T.SphereGeometry(.07, 12, 9), { p: [0, -.02, 0], e: [1, 1.1, .85], col: q }), P(new T.SphereGeometry(.058, 12, 9), { p: [0, .085, .01], col: q }), ...[-1, 1].flatMap(s => [P(new T.ConeGeometry(.024, .055, 6), { p: [s * .036, .142, 0], r: [0, 0, -s * .3], col: q }), P(new T.SphereGeometry(.028, 8, 6), { p: [s * .055, -.09, .03], e: [1, 1, 1.4], col: q }), P(new T.SphereGeometry(.008, 6, 5), { p: [s * .022, .095, .062], col: 0x08080c })]), P(new T.SphereGeometry(.024, 8, 6), { p: [0, .072, .058], col: 0xb8a48c })], .004); }
}

const chantier = { haut: 0x2c3650, bas: 0x28324e, torse: 'chantier', manche: 'bande', jambe: 'travail', coupeM: 'gilet', manteauC: 0xb85a14, ferme: .06, col: 'nul', col1: .5, col2: .12, evase: .03, epais: .02, chaussure: 0x2e2218, lis: 0xffc890, ceinture: 0x18141a, manteau: .36 };
export const PERSOS = {
  'Inès': { femme: true, pose: 'lance', age: 29, haut: 0x14204a, torse: 'combat', manche: 'or', jambe: 'bottes', manteau: .92, manteauC: 0x1b2f78, coupeM: 'chasse', col: 'montant', colH: .1, bas: 0x10162c, peau: 0xb98468, chev: 0x1d1a26, coupe: 'queue', gants: 0x0c0f1c, or: '#c99a3c', acc: 0xd8b060, accs: ['lance', 'epauliere', 'sangles'], lis: 0x6f9cff, taille: 1, graine: 3, menton: .93, visage: { iris: 0xc88a20, sourcil: [3.6, .55, -1], incl: .1, ouv: .92, longs: 1, levres: 'rgba(140,44,54,.5)', bouche: 14, cicatrice: 1, joue: .1, brun: .5 } },
  'Yanis': { pose: 'fatigue', age: 33, haut: 0x6a655f, torse: 'maille', bas: 0x181b28, manteau: 1.02, manteauC: 0x4e1c28, coupeM: 'revers', mancheC: 0x4e1c28, or: '#8a6a4a', peau: 0x9a6848, chev: 0x141016, coupe: 'court', tignasse: { vol: 1.1, frange: 2, raie: 16, fou: 1.6 }, acc: 0x8a5a22, accs: ['echarpe', 'besace'], col: 'large', lis: 0xffb070, taille: 1.05, graine: 11, chaussure: 0x1c1210, visage: { iris: 0x5a3820, ouv: .66, incl: -.06, cernes: .6, sourcil: [5.4, -.35, 0], barbe: .15, bouche: 17, sourire: .12, coin: .5 } },
  'Mado': { ...chantier, femme: true, pose: 'croises', age: 61, badge: 'MADO', peau: 0xb4826a, chev: 0x9a9aa8, chevS: 0x6a6a74, coupe: 'carre', raie: 20, reflet: .35, accs: ['clope', 'gants-ceinture', 'thermos'], larg: 1.2, taille: .95, graine: 7, machoire: 1.14, visage: { iris: 0x4a6a80, ouv: .78, incl: -.04, sourcil: [4, .25, -1], cernes: .25, bouche: 16, sourire: -.15, longs: 0, levres: 'rgba(130,60,60,.35)', joue: .16, brun: .7 } },
  'Théo': { ...chantier, pose: 'bretelle', age: 19, badge: 'THEO', peau: 0xc08c70, chev: 0x8a4a20, coupe: 'court', tignasse: { vol: 1.02, frange: 10, raie: -10, fou: .4 }, accs: ['casque', 'sac'], sacC: 0x34503e, larg: .9, taille: .99, gants: 0x4a3c24, graine: 5, machoire: 1, menton: .92, visage: { iris: 0x3a7a4a, gros: 1.38, ouv: 1.12, sourcil: [4.4, -.5, 3], taches: 1, joue: .26, bouche: 16, sourire: .8, brun: .8 } },
  'Bertrand': { pose: 'offre', age: 45, haut: 0x17151f, torse: 'apparat', manche: 'or', mancheC: 0x9c968a, bas: 0x15151f, manteau: 1.12, manteauC: 0x9c968a, coupeM: 'apparat', col: 'fourrure', ferme: .5, col1: .2, col2: .1, evase: .26, or: '#c49a40', peau: 0xb8886c, chev: 0x8a6830, coupe: 'plaque', accs: ['epaulettes', 'barbiche'], lis: 0xffe0a0, larg: 1.1, taille: 1.1, graine: 9, machoire: 1.12, visage: { iris: 0x3a72a8, ouv: .8, incl: .07, sourcil: [4.6, .35, 1], barbe: .5, barbeC: 'rgba(110,76,30,.55)', barbeT: 'rgba(70,46,18,.7)', bouche: 19, sourire: .7, coin: .9, brun: .75 } },
  'Le Commis': { pose: 'registre', muet: 1, haut: 0x0e0b14, manteau: 1.62, manteauC: 0x15101e, coupeM: 'funebre', col: 'montant', colH: .13, ferme: .0, col1: .16, col2: .0, evase: .15, bas: 0x08070c, peau: 0x1a1622, chev: 0x0a080e, coupe: 'nu', sansVisage: 0x9088a4, gants: 0x9088a4, doigts: 1.45, bras: 1.12, accs: ['chapeau', 'registre'], or: '#8a80b8', lis: 0x9a86ff, taille: 1.26, larg: .84, tete: .95, vent: 1.6, graine: 13 },
  'Le guichetier': { pose: 'mainsDevant', age: 48, haut: 0x2c3858, torse: 'chemise', mancheC: 0x78829a, manteau: 0, bas: 0x1e2436, or: '#8a2c3a', peau: 0xb8886e, chev: 0x3a2c2c, coupe: 'plaque', haut2: .45, accs: ['lunettes'], graine: 4, larg: 1.04, visage: { iris: 0x4a4038, ouv: .62, sourcil: [4.4, -.4, 2], cernes: .3, sourire: -.35, bouche: 14 } },
  'La guichetière': { femme: true, pose: 'dossier', age: 36, haut: 0x28345a, torse: 'tailleur', manteau: 0, bas: 0x1e2740, peau: 0xb88064, chev: 0x6a3a22, coupe: 'chignon', accs: ['lunettes', 'jupe', 'dossier'], graine: 6, taille: .97, menton: .94, visage: { iris: 0x5a7a48, ouv: .85, sourcil: [3.2, -.1, 3], longs: 1, levres: 'rgba(170,40,56,.75)', bouche: 14, sourire: .15 } },
  "L'évaluateur": { pose: 'tablette', age: 58, haut: 0x46507a, torse: 'chemise', manteau: .85, manteauC: 0x78829a, mancheC: 0x78829a, coupeM: 'blouse', ferme: .3, bas: 0x20263a, or: '#28407a', peau: 0xb48c78, chev: 0x8a8a96, coupe: 'plaque', haut2: .6, accs: ['lunettes', 'tablette', 'stylo'], graine: 8, taille: 1.03, larg: .96, visage: { iris: 0x5a7a9a, ouv: .7, incl: .05, sourcil: [5, .4, 0], sourire: -.1, brun: .8 } },
  'La concierge': { femme: true, pose: 'poings', age: 66, haut: 0x4a2440, torse: 'fleurs', manteau: 0, bas: 0x3a3440, peau: 0xb88a74, chev: 0x8c8a9a, coupe: 'chignon', reflet: .35, accs: ['jupe', 'tablier', 'balai'], jupeC: 0x3a1a30, jupeE: .16, tablierC: 0x6e7a94, taille: .9, larg: 1.24, chaussure: 0x5a2a3a, machoire: 1.12, graine: 12, visage: { iris: 0x4a3a30, ouv: .8, sourcil: [3.6, .5, 0], longs: 0, levres: 'rgba(170,50,60,.6)', bouche: 15, sourire: -.3, joue: .3, brun: .7 } },
  'Le garde': { pose: 'garde', age: 38, haut: 0x223058, torse: 'tactique', manche: 'ecusson', jambe: 'tactique', manteau: 0, bas: 0x141b30, gants: 0x0a0c16, peau: 0xa87858, chev: 0x2a1e18, coupe: 'ras', accs: ['casquette', 'radio'], larg: 1.16, taille: 1.07, lis: 0x6f9cff, machoire: 1.16, graine: 10, visage: { iris: 0x3a3a48, ouv: .68, incl: .05, sourcil: [6, .6, -2], barbe: .2, sourire: -.3, bouche: 18 } },
  'La vieille': { femme: true, pose: 'canne', age: 82, haut: 0x33202f, torse: 'chale', manteau: 1, manteauC: 0x33202f, col: 'nul', ferme: .02, col1: .1, col2: .03, peau: 0xa8826c, chev: 0xa8a8b4, coupe: 'capuche', capC: 0x33203a, reflet: .3, accs: ['chale', 'canne'], chaleC: 0x43283e, taille: .88, lis: 0xffb868, graine: 14, visage: { iris: 0x9ab0c0, ouv: .6, incl: -.1, sourcil: [3, -.4, 1], longs: 0, sourire: .3, bouche: 14, levres: 'rgba(120,60,60,.3)', brun: .9 } },
  "L'enfant": { pose: 'timide', age: 8, haut: 0x7c2428, torse: 'capuche', manteau: 0, coupe: 'court', tignasse: { vol: 1.08, frange: 4, raie: 6, fou: 1 }, chev: 0x5a3620, bas: 0x2c3a5e, peau: 0xc49478, accs: ['peluche', 'capuche-bas'], taille: .74, tete: 1.42, menton: .78, jambes: .74, larg: .92, ampleur: 1.15, ceinture: null, chaussure: 0x9a9aa4, machoire: 1.08, graine: 15, visage: { iris: 0x5a3a20, gros: 1.5, ouv: 1.12, sourcil: [3.4, -.7, 5], joue: .35, bouche: 11, sourire: -.2, frange: 4 } }
};
