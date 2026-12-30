/* Objets à prendre en main. Rien n'est signalé : tourner, incliner, toucher.
   Chaque fabrique reçoit (etat, emettre) et renvoie un groupe ; userData.action sur une maille ou un groupe = réaction au toucher. */
import { T, maille, boite, cyl, groupe, toile, lueur, alea } from './outils.js';
const PI = Math.PI, V2 = (x, y) => new T.Vector2(x, y), son = n => window.Son?.fx?.(n);
const SERIF = 'Georgia,"Noto Serif",serif', SANS = '"Helvetica Neue",Arial,sans-serif', PLUME = '"Bradley Hand","Noteworthy","Segoe Print","Dancing Script",cursive';

/* ---------- Matières ---------- */
/* monde.js ne libère que `map` : le reste suit la vie de la matière. */
const lier = (m, ...tx) => { m.addEventListener('dispose', () => tx.forEach(t => t.dispose())); return m; };
const reflets = {};
/* Reflets peints : aplats nets de métal poli. [creux, ombre, ton, clair, éclat] */
const TEINTES = {
  argent: ['#0b0f1e', '#38435f', '#76839f', '#b9c6da', '#f4f8ff'], laiton: ['#170c06', '#54360f', '#94682a', '#d2a856', '#fff0bc'], cuivre: ['#160805', '#562a16', '#934f2a', '#d08654', '#ffdcb4'],
  fer: ['#07070d', '#26262f', '#4c4b55', '#86848c', '#d9d3cf'], bleui: ['#04060f', '#0c1838', '#1a3068', '#3f68b8', '#b4d4ff'], or: ['#201004', '#6d4710', '#b98527', '#efc766', '#fff6d0']
};
function reflet(n) {
  return reflets[n] || (reflets[n] = toile(256, 256, c => {
    const [a, b, m, k, e] = TEINTES[n], tache = (x, y, rx, ry, r, f, bl) => { const q = bl * 1.7 / Math.min(rx, ry), d = c.createRadialGradient(0, 0, Math.max(0, 1 - q), 0, 0, 1 + q); d.addColorStop(0, f); d.addColorStop(.5, f + '80'); d.addColorStop(1, f + '00'); c.save(); c.translate(x, y); c.rotate(r); c.scale(rx, ry); c.fillStyle = d; c.fillRect(-3, -3, 6, 6); c.restore(); }, arc = (r, w, a0, a1, f) => { c.strokeStyle = f + '55'; for (const q of [w + 5, w + 2, w - 1]) { c.lineWidth = q; c.beginPath(); c.arc(128, 128, r, a0, a1); c.stroke(); } };
    c.fillStyle = a; c.fillRect(0, 0, 256, 256); tache(128, 124, 116, 114, 0, b, 5); tache(122, 116, 96, 88, 0, m, 9); tache(84, 74, 66, 40, -.75, k, 6); tache(70, 62, 40, 13, -.78, e, 2.5); tache(176, 190, 52, 12, -.75, m, 5); tache(190, 204, 34, 5, -.75, k, 2);
    arc(119, 6, .25, 1.5, '#5f86ff'); arc(118, 4, 3.5, 5, k);
  }));
}
const metal = (n, map, bump = 0, o = {}) => new T.MeshMatcapMaterial({ matcap: reflet(n), map: map || null, bumpMap: bump ? map : null, bumpScale: bump, ...o });

const NORM = 'varying vec2 u;varying vec3 n,p;void main(){u=uv;n=normalize(normalMatrix*normal);vec4 q=modelViewMatrix*vec4(position,1.);p=q.xyz;gl_Position=projectionMatrix*q;}', LUM = 'const vec3 L=vec3(.803,.482,.353);';
/* Aplat à quatre tons + liseré, éclairé par sa propre lumière : même rendu en main et dans un décor. */
function mat(couleur, o = {}) {
  const { lis = 0x5a7dff, lisF = .55, map = null, side = T.FrontSide } = o;
  const m = new T.ShaderMaterial({
    side, uniforms: { m: { value: map }, c: { value: new T.Color(couleur) }, l: { value: new T.Color(lis) }, f: { value: lisF } }, vertexShader: NORM, defines: map ? { CARTE: 1 } : {},
    fragmentShader: `uniform sampler2D m;uniform vec3 c,l;uniform float f;varying vec2 u;varying vec3 n,p;${LUM}void main(){vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.),a=c;
    #ifdef CARTE
    a*=texture2D(m,u).rgb;
    #endif
    float d=dot(N,L),k=.3+.22*smoothstep(-.32,-.29,d)+.3*smoothstep(.17,.2,d)+.32*smoothstep(.62,.65,d);gl_FragColor=vec4(a*k*mix(vec3(.8,.88,1.25),vec3(1.06,1.,.92),smoothstep(.3,1.1,k))+l*f*pow(1.-clamp(dot(N,normalize(-p)),0.,1.),2.6),1.);}`
  }); return map ? lier(m, map) : m;
}
/* Papier, émail, plastique : aplat éclairé, reflet de vitre facultatif. */
function plat(tex, o = {}) {
  const { ecl = .72, vitre = 0, transparent = false } = o;
  return lier(new T.ShaderMaterial({
    transparent, uniforms: { m: { value: tex }, e: { value: ecl }, g: { value: vitre } }, vertexShader: NORM,
    fragmentShader: `uniform sampler2D m;uniform float e,g;varying vec2 u;varying vec3 n,p;${LUM}void main(){vec4 t=texture2D(m,u);vec3 N=normalize(n);float d=dot(N,L);vec3 c=t.rgb*e*(.66+.4*smoothstep(-.3,.95,d));
    float k=fract(u.x*.55+u.y*.32+N.x*1.5+N.y*.9+.91);float b=smoothstep(.62,.63,k)*(1.-smoothstep(.76,.77,k))+.6*smoothstep(.79,.795,k)*(1.-smoothstep(.82,.825,k));c+=vec3(.75,.86,1.)*b*g;gl_FragColor=vec4(c,t.a);}`
  }), tex);
}
/* Pellicule irisée. */
const irise = tex => lier(new T.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { m: { value: tex } }, vertexShader: NORM,
  fragmentShader: 'uniform sampler2D m;varying vec2 u;varying vec3 n,p;void main(){float a=texture2D(m,u).a;vec3 N=normalize(n);float k=(u.x+u.y)*1.1+N.x*3.4+N.y*2.6;vec3 c=.5+.5*cos(6.283*(k+vec3(0.,.33,.67)));gl_FragColor=vec4(mix(c,vec3(1.),.25)*.62,a*(.38+.34*smoothstep(.2,.9,fract(k))));}'
}), tex);
/* Gravure : n'apparaît que lorsque la face prend la lumière de biais (en haut à droite). */
function gravure(tex, l, h, p, r, dans, couleur = 0xfff0c8) {
  const m = lier(new T.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, uniforms: { m: { value: tex }, c: { value: new T.Color(couleur) } }, vertexShader: NORM,
    fragmentShader: `uniform sampler2D m;uniform vec3 c;varying vec2 u;varying vec3 n,p;${LUM}void main(){float s=smoothstep(.922,.982,dot(normalize(n),normalize(L+normalize(-p))));float a=texture2D(m,u).a,b=max(texture2D(m,u+vec2(.006,.007)).a,texture2D(m,u+vec2(.003,.0035)).a);gl_FragColor=vec4(mix(vec3(.01,.008,.02),c*(.8+.2*s),a*smoothstep(0.,.2,s)),a*(.014+s)+(1.-a)*b*s*.85);}`
  }), tex);
  return maille(new T.PlaneGeometry(l, h), m, p, r, { dans, ombre: false });
}

/* ---------- Dessin ---------- */
const encre = (l, h, f) => toile(l, h, (c, w, k) => { c.clearRect(0, 0, w, k); c.fillStyle = c.strokeStyle = '#fff'; c.lineCap = c.lineJoin = 'round'; f(c, w, k); });
/* Écrit sans jamais dépasser `max`, quelle que soit la police du téléphone. */
function ecrire(c, t, x, y, px, max, police = SERIF, style = '') { c.font = `${style} ${px}px ${police}`; const w = c.measureText(t).width; if (max && w > max) c.font = `${style} ${px * max / w}px ${police}`; c.fillText(t, x, y); }
const poly = (c, pts, f = true) => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); if (f) c.fill(); };
const trace = (c, d, plein = true) => { const p = new Path2D(d); if (plein) c.fill(p); else c.stroke(p); };
function usure(c, w, h, g, o = {}) {
  const { taches = 14, fibres = 900, bord = .3, teinte = '96,62,28' } = o, r = alea(g);
  for (let i = 0; i < taches; i++) { const x = r() * w, y = r() * h, a = w * (.04 + r() * .16), d = c.createRadialGradient(x, y, a * .2, x, y, a); d.addColorStop(0, `rgba(${teinte},${.03 + r() * .06})`); d.addColorStop(.85, `rgba(${teinte},${.02 + r() * .05})`); d.addColorStop(1, `rgba(${teinte},0)`); c.fillStyle = d; c.fillRect(x - a, y - a, a * 2, a * 2); }
  c.lineWidth = 1; for (let i = 0; i < fibres; i++) { const x = r() * w, y = r() * h, a = r() * 7, l = 3 + r() * 12; c.strokeStyle = r() > .5 ? `rgba(255,250,235,${r() * .16})` : `rgba(${teinte},${r() * .12})`; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
  for (const [x0, y0, x1, y1] of [[0, 0, w * .09, 0], [w, 0, w * .91, 0], [0, 0, 0, w * .09], [0, h, 0, h - w * .09]]) { const d = c.createLinearGradient(x0, y0, x1, y1); d.addColorStop(0, `rgba(${teinte},${bord})`); d.addColorStop(.25, `rgba(${teinte},${bord * .35})`); d.addColorStop(1, `rgba(${teinte},0)`); c.fillStyle = d; c.fillRect(0, 0, w, h); }
}
const papier = (l, h, f, fond = '#d9cfb8', g = 5, o) => toile(l, h, (c, w, k) => { c.fillStyle = fond; c.fillRect(0, 0, w, k); usure(c, w, k, g, o); f(c, w, k); });
const bois = (l, h, tons, g = 3) => toile(l, h, (c, w, k) => {
  const r = alea(g); c.fillStyle = tons[0]; c.fillRect(0, 0, w, k);
  for (let i = 0; i < k / 2.2; i++) { const y = r() * k, a = 1 + r() * 5, f = 1 + (r() * 3 | 0), q = r() * 7; c.strokeStyle = tons[1 + (r() * (tons.length - 1) | 0)]; c.globalAlpha = .12 + r() * .5; c.lineWidth = .6 + r() * 2.6; c.beginPath(); for (let x = 0; x <= w; x += w / 24) c.lineTo(x, y + Math.sin(x / w * PI * 2 * f + q) * a); c.stroke(); }
  c.globalAlpha = 1; for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * k; c.fillStyle = `rgba(8,3,2,${.2 + r() * .4})`; c.fillRect(x, y, 6 + r() * 40, 1 + r() * 1.4); }
}, { rep: [1, 1] });
/* Métal vieilli : ton clair, rayures, piqûres, bords noircis ; `f` ajoute l'ornement. */
const patine = (l, h, g, f, o = {}) => toile(l, h, (c, w, k) => {
  const { fond = '#e2e2e6', ombre = '20,14,20', force = 1, rond = true } = o, r = alea(g); c.fillStyle = fond; c.fillRect(0, 0, w, k);
  for (let i = 0; i < 26 * force; i++) { const x = r() * w, y = r() * k, a = w * (.04 + r() * .15), d = c.createRadialGradient(x, y, 0, x, y, a); d.addColorStop(0, `rgba(${ombre},${.06 + r() * .16 * force})`); d.addColorStop(1, `rgba(${ombre},0)`); c.fillStyle = d; c.fillRect(x - a, y - a, a * 2, a * 2); }
  f && f(c, w, k); c.lineCap = 'round';
  for (let i = 0; i < 70 * force; i++) { const x = r() * w, y = r() * k, a = r() * 7, q = w * (.01 + r() * .09); c.strokeStyle = r() > .45 ? `rgba(255,255,255,${.12 + r() * .3})` : `rgba(${ombre},${.12 + r() * .3})`; c.lineWidth = .6 + r() * 1.2; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * q * .5 + 3, y + Math.sin(a) * q * .5, x + Math.cos(a) * q, y + Math.sin(a) * q); c.stroke(); }
  for (let i = 0; i < 60 * force; i++) { c.fillStyle = `rgba(${ombre},${.2 + r() * .4})`; c.beginPath(); c.arc(r() * w, r() * k, .6 + r() * 2 * force, 0, 7); c.fill(); }
  if (rond) { const d = c.createRadialGradient(w / 2, k / 2, w * .36, w / 2, k / 2, w * .5); d.addColorStop(0, `rgba(${ombre},0)`); d.addColorStop(1, `rgba(${ombre},.5)`); c.fillStyle = d; c.fillRect(0, 0, w, k); }
});

/* Symboles, dans un carré de 100. */
const TRAITS = {
  loup(c) { trace(c, 'M1 41 L8 35 L17 31 L21 25 L21 11 L28 20 L32 22 L39 11 L40 25 L45 31 L44 33 L51 35 L50 37 L60 39 L71 38 C78 37 82 39 87 44 L91 46 L92 50 L97 56 L95 59 L99 68 C90 67 84 62 80 56 C81 61 81 65 79 69 L77 75 L75 92 L63 92 L64 89 L68 87 L68 75 L66 64 C65 68 63 71 60 73 L58 77 L55 92 L43 92 L44 89 L48 87 L49 76 L46 68 L46 61 C42 65 39 67 35 67 L33 92 L19 92 L20 89 L24 87 L25 69 L20 65 L22 61 L17 61 L20 55 L15 53 L17 47 L11 48 L2 46 Z'); c.save(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(21, 32, 1.7, 0, 7); c.fill(); c.restore(); },
  pierre(c) { c.save(); trace(c, 'M31 85 L27 56 L33 27 L44 9 L57 13 L66 34 L71 60 L70 85 Z'); trace(c, 'M8 88 L92 88 L88 93 L12 93 Z'); c.globalCompositeOperation = 'destination-out'; c.lineWidth = 2.6; trace(c, 'M47 20 L44 34 L51 45 L46 60', false); trace(c, 'M58 66 L62 78', false); c.restore(); },
  cloche(c) { trace(c, 'M14 76 C27 68 29 56 31 41 C33 25 40 17 50 17 C60 17 67 25 69 41 C71 56 73 68 86 76 Z'); c.beginPath(); c.arc(50, 82, 8.5, 0, 7); c.fill(); c.lineWidth = 5; c.beginPath(); c.arc(50, 11, 6, 0, 7); c.stroke(); c.save(); c.globalCompositeOperation = 'destination-out'; c.lineWidth = 3; trace(c, 'M25 67 L75 67', false); trace(c, 'M34 36 L66 36', false); c.restore(); },
  soir(c) { c.beginPath(); c.arc(50, 58, 23, PI, 0); c.fill(); c.fillRect(6, 62, 88, 5); c.fillRect(20, 72, 60, 4.5); c.fillRect(33, 81, 34, 4.5); c.lineWidth = 5; for (let i = 0; i < 7; i++) { const a = PI + (i + .0) * PI / 6, k = i % 2 ? 37 : 42; c.beginPath(); c.moveTo(50 + Math.cos(a) * 30, 57 + Math.sin(a) * 30); c.lineTo(50 + Math.cos(a) * k, 57 + Math.sin(a) * k); c.stroke(); } },
  main(c) { trace(c, 'M34 90 L33 72 C27 64 20 57 14 50 C10 44 17 40 22 45 L33 55 L31 24 C31 17 40 17 41 24 L43 46 L45 16 C46 9 54 9 55 16 L56 46 L60 22 C61 15 70 17 69 24 L66 50 L73 35 C76 29 84 32 82 39 L72 66 C71 74 69 80 68 90 Z'); }
};
/* passe par un calque : les symboles s'évident sans trouer le fond */
function trait(c, n, x, y, ex, ey = ex) { const s = document.createElement('canvas'), k = 4 * Math.max(1, ex / 4); s.width = s.height = 100 * k; const z = s.getContext('2d'); z.scale(k, k); z.fillStyle = z.strokeStyle = c.fillStyle; z.lineCap = z.lineJoin = 'round'; TRAITS[n](z); c.drawImage(s, x, y, 100 * ex, 100 * ey); s.width = 0; }

/* ---------- Formes ---------- */
const tour = (pts, m, o = {}) => maille(new T.LatheGeometry((pts[0][1] > pts[pts.length - 1][1] ? [...pts].reverse() : pts).map(p => V2(...p)), o.n || 64), m, o.p, o.r, o);
const COUCHE = [PI / 2, 0, 0];
const contourForme = (l, h, r) => { const s = new T.Shape(), x = l / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, PI / 2); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, PI / 2, PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, PI, PI * 1.5); return s; };
function plaque(l, h, r) { const g = new T.ShapeGeometry(contourForme(l, h, r), 8), P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) / l + .5, P.getY(i) / h + .5); return g; }
/* Carte rigide à deux faces, tranche claire et cerne d'encre. */
function carte(l, h, ep, r, fa, fb, g, tranche = 0xb8ab90) {
  const t = new T.ExtrudeGeometry(contourForme(l, h, r), { depth: ep, bevelEnabled: false, curveSegments: 8 }); t.translate(0, 0, -ep / 2); maille(t, mat(tranche, { lisF: .3 }), [0, 0, 0], [0, 0, 0], { dans: g });
  maille(plaque(l + .034, h + .034, r + .015), new T.MeshBasicMaterial({ color: 0x020308, side: T.DoubleSide }), [0, 0, 0], [0, 0, 0], { dans: g, ombre: false });
  maille(plaque(l, h, r), fa, [0, 0, ep / 2 + .002], [0, 0, 0], { dans: g, ombre: false }); maille(plaque(l, h, r), fb, [0, 0, -ep / 2 - .002], [0, PI, 0], { dans: g, ombre: false });
}
/* Feuille souple : z = f(x, y), deux faces, cerne. */
function feuille(l, h, fa, fb, f, g) {
  const geo = (w, k, z, s) => { const q = new T.PlaneGeometry(w, k, 16, 24), P = q.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, s * f(s * P.getX(i), P.getY(i)) + z); q.computeVertexNormals(); return q; };
  maille(geo(l + .034, h + .034, 0, 1), new T.MeshBasicMaterial({ color: 0x020308, side: T.DoubleSide }), [0, 0, 0], [0, 0, 0], { dans: g, ombre: false });
  maille(geo(l, h, .004, 1), fa, [0, 0, 0], [0, 0, 0], { dans: g, ombre: false }); maille(geo(l, h, .004, -1), fb, [0, 0, 0], [0, PI, 0], { dans: g, ombre: false });
}
/* n copies d'une petite pièce en un seul appel de dessin ; f(i, objet) place chacune. */
function semer(geo, m, n, f, dans) { const x = new T.InstancedMesh(geo, m, n), o = new T.Object3D(); for (let i = 0; i < n; i++) { f(i, o); o.updateMatrix(); x.setMatrixAt(i, o.matrix); } dans.add(x); return x; }
const profil = (pts, ep, bis = .012) => { const g = new T.ExtrudeGeometry(new T.Shape(pts.map(p => V2(...p))), { depth: ep, bevelEnabled: bis > 0, bevelSize: bis, bevelThickness: bis, bevelSegments: 2, curveSegments: 6 }); g.translate(0, 0, -ep / 2); return g; };

/* ---------- Montre ---------- */
function montre() {
  const g = groupe(), corps = groupe([0, 0, 0], [0, 0, 0], g), arg = metal('argent'), or = metal('or'), ta = (c, n, r0, r1, w) => { for (let i = 0; i < n; i++) { c.save(); c.rotate(i / n * PI * 2); c.fillRect(-w / 2, -r1, w, r1 - r0); c.restore(); } };
  tour([[.8, -.13], [.845, -.15], [.88, -.135], [.885, -.12], [.95, -.1], [.99, -.05], [1, 0], [.99, .05], [.95, .085], [.915, .1], [.885, .1], [.87, .06]], arg, { r: COUCHE, dans: corps, contour: .02, n: 72 });
  for (const z of [-.028, .028]) maille(new T.TorusGeometry(.997, .013, 6, 72), arg, [0, 0, z], [0, 0, 0], { dans: corps });
  /* dos : liseré ciselé, centre nu */
  maille(new T.CircleGeometry(.815, 64), metal('argent', patine(1024, 1024, 21, c => { c.save(); c.translate(512, 512); c.strokeStyle = 'rgba(10,12,28,.75)'; for (const [r, w] of [[492, 5], [478, 2], [428, 2]]) { c.lineWidth = w; c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); } c.lineWidth = 3; for (let i = 0; i < 60; i++) { c.save(); c.rotate(i * PI / 30); c.beginPath(); c.moveTo(0, -474); c.quadraticCurveTo(24, -462, 20, -434); c.quadraticCurveTo(2, -446, 0, -474); c.stroke(); c.restore(); } c.lineWidth = 1; for (let r = 8; r < 424; r += 5) { c.strokeStyle = `rgba(${r % 2 ? '255,255,255' : '10,14,34'},.07)`; c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); } c.restore(); }, { force: .55 }), .9), [0, 0, -.131], [0, PI, 0], { dans: corps });
  /* tige, couronne, bélière, chaîne */
  tour([[.13, .97], [.1, 1.02], [.085, 1.07], [.1, 1.1], [.12, 1.11]], arg, { dans: corps, contour: .014, n: 24 }); const cour = tour([[0, 1.24], [.1, 1.235], [.135, 1.2], [.14, 1.12], [.1, 1.1]], arg, { dans: corps, contour: .014, n: 24 });
  semer(boite(.018, .085, .02), arg, 18, (i, o) => { const a = i * PI / 9; o.position.set(Math.sin(a) * .14, 1.16, Math.cos(a) * .14); o.rotation.y = a; }, corps);
  maille(new T.TorusGeometry(.2, .032, 10, 36), arg, [0, 1.24, 0], [0, 0, 0], { dans: corps, contour: .012 });
  const cb = new T.CatmullRomCurve3([[0, 1.5, 0], [.2, 1.74, .06], [.5, 1.8, .02], [.76, 1.58, -.04], [.86, 1.24, 0], [.88, .92, .02]].map(p => new T.Vector3(...p))), mg = new T.TorusGeometry(.052, .015, 6, 14); mg.scale(1, 1.35, 1); const N = 19, bas = new T.Vector3(0, 1, 0);
  for (let i = 0; i <= N; i++) { const q = maille(mg, arg, cb.getPointAt(i / N).toArray(), [0, 0, 0], { dans: corps, contour: .008 }); q.quaternion.setFromUnitVectors(bas, cb.getTangentAt(i / N)); q.rotateY(i % 2 ? PI / 2 : .25); } maille(new T.CapsuleGeometry(.022, .26, 4, 10), arg, [.88, .84, .02], [0, 0, PI / 2 + .12], { dans: corps, contour: .008 });
  /* cadran d'émail */
  const cad = toile(1024, 1024, c => {
    c.fillStyle = '#efe8d6'; c.fillRect(0, 0, 1024, 1024); usure(c, 1024, 1024, 8, { taches: 8, fibres: 0, bord: 0 }); c.translate(512, 512); const d = c.createRadialGradient(0, 0, 300, 0, 0, 512); d.addColorStop(0, 'rgba(60,40,20,0)'); d.addColorStop(1, 'rgba(60,40,20,.38)'); c.fillStyle = d; c.fillRect(-512, -512, 1024, 1024);
    c.fillStyle = c.strokeStyle = '#17131f'; c.lineWidth = 2.5; for (const r of [484, 462]) { c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); } ta(c, 60, 462, 484, 4); ta(c, 12, 456, 490, 11);
    c.textAlign = 'center'; c.textBaseline = 'middle'; ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => { c.save(); c.rotate(i * PI / 6); c.translate(0, -390); c.scale(.82, 1.12); ecrire(c, t, 0, 0, 98, 190, SERIF, 'bold'); c.restore(); });
    c.lineWidth = 2; c.strokeStyle = 'rgba(40,30,50,.35)'; for (const r of [306, 298]) { c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); } c.fillStyle = '#17131f'; ecrire(c, 'Mende', 0, 165, 56, 200, SERIF, 'italic'); c.strokeStyle = 'rgba(50,36,30,.4)'; c.lineWidth = 1.6; trace(c, 'M-470 120 L-380 96 L-330 118 L-262 84 L-214 92 M-330 118 L-300 170', false);
  });
  maille(new T.CircleGeometry(.89, 64), plat(cad, { ecl: .72 }), [0, 0, .045], [0, 0, 0], { dans: corps, ombre: false });
  const bl = metal('bleui'), aig = (l, w, o, r, z) => { maille(profil([[-w * .5, -.1], [w * .5, -.1], [w * .34, o - r], [-w * .34, o - r]], .006, .003), bl, [0, 0, z], [0, 0, 0], { dans: corps, contour: .005 }); maille(new T.TorusGeometry(r, w * .3, 6, 24), bl, [0, o, z], [0, 0, 0], { dans: corps, contour: .005 }); maille(profil([[-w * .5, o + r], [w * .5, o + r], [0, l]], .006, .003), bl, [0, 0, z], [0, 0, 0], { dans: corps, contour: .005 }); };
  aig(.46, .062, .3, .058, .066); aig(.7, .042, .53, .04, .084); maille(new T.SphereGeometry(.05, 16, 10), or, [0, 0, .088], [0, 0, 0], { dans: corps, contour: .006, e: [1, 1, .5] });
  const verre = lier(new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: NORM, fragmentShader: 'varying vec2 u;varying vec3 n,p;void main(){vec3 N=normalize(n);vec2 q=u-.5;float r=length(q)*2.;float a=atan(q.y-N.y*.5,q.x-N.x*.5);float arc=smoothstep(.80,.82,r)*(1.-smoothstep(.90,.92,r))*(smoothstep(1.7,1.75,a)-smoothstep(2.7,2.75,a)+.5*(smoothstep(-1.2,-1.15,a)-smoothstep(-.6,-.55,a)));gl_FragColor=vec4(vec3(.8,.9,1.),arc*.5+.05*smoothstep(.6,1.,r));}' }));
  maille(new T.CircleGeometry(.88, 48), verre, [0, 0, .1], [0, 0, 0], { dans: corps, ombre: false }).raycast = () => { };
  /* couvercle : charnière en bas, guilloché dehors, poli dedans */
  const cha = groupe([0, -1, .108], [0, 0, 0], corps), dome = new T.LatheGeometry([[0, .1], [.2, .098], [.4, .09], [.6, .076], [.78, .056], [.9, .036]].map(p => V2(...p)).reverse(), 64), P = dome.attributes.position; for (let i = 0; i < P.count; i++) dome.attributes.uv.setXY(i, P.getX(i) / 1.8 + .5, .5 - P.getZ(i) / 1.8);
  const gui = patine(1024, 1024, 22, c => { c.save(); c.translate(512, 512); for (let k = 0; k < 72; k++) { c.save(); c.rotate(k * PI / 36); c.strokeStyle = k % 2 ? 'rgba(8,10,26,.7)' : 'rgba(255,255,255,.6)'; c.lineWidth = 3; c.beginPath(); for (let r = 165; r <= 420; r += 6) c.lineTo(Math.sin(r / 21) * r * .021, -r); c.stroke(); c.restore(); } c.strokeStyle = 'rgba(8,10,26,.85)'; for (const [r, w] of [[158, 7], [146, 2], [428, 6], [442, 2], [498, 4]]) { c.lineWidth = w; c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); } c.lineWidth = 3; for (let i = 0; i < 48; i++) { c.save(); c.rotate(i * PI / 24); c.beginPath(); c.arc(0, -470, 14, 0, 7); c.stroke(); c.restore(); } c.restore(); }, { force: .7 });
  maille(dome, metal('argent', gui, 1.6), [0, 1, 0], COUCHE, { dans: cha }); tour([[.9, .036], [.94, .034], [.985, .02], [.99, .004], [.96, 0], [.88, 0]], arg, { p: [0, 1, 0], r: COUCHE, dans: cha, contour: .016 });
  maille(new T.CircleGeometry(.9, 56), metal('argent', patine(512, 512, 23, c => { c.strokeStyle = 'rgba(10,12,28,.5)'; c.lineWidth = 3; for (const r of [236, 226]) { c.beginPath(); c.arc(256, 256, r, 0, 7); c.stroke(); } }, { force: .4 })), [0, 1, .002], [PI, 0, 0], { dans: cha });
  maille(cyl(.028, .028, .34, 12), arg, [0, 0, -.004], [0, 0, PI / 2], { dans: cha, contour: .01 });
  gravure(encre(1024, 512, c => { c.textAlign = 'center'; ecrire(c, 'rendre à l’heure', 512, 236, 104, 940, SERIF, 'italic'); ecrire(c, 'où elle fut prise', 512, 372, 104, 940, SERIF, 'italic'); }), 1.5, .75, [0, 1, -.004], [PI, 0, 0], cha);
  gravure(encre(1024, 1024, c => { trait(c, 'loup', 232, 120, 5.6); c.textAlign = 'center'; ecrire(c, '19 JUIN', 512, 850, 128, 620, SERIF, 'bold'); }), 1.42, 1.42, [0, 0, -.137], [0, PI, 0], corps);
  let ouv = 0, vis = 0; cha.userData.action = cour.userData.action = () => { vis = 1 - vis; son('declic'); };
  g.userData.maj = (t, dt) => { ouv += (vis - ouv) * (1 - Math.exp(-dt * 6)); cha.rotation.x = ouv * 2.42; corps.position.set(0, ouv * .62, -ouv * .35); }; return g;
}

/* ---------- Badge ---------- */
function badge(e) {
  const g = groupe(), nu = e.cendre >= 5, W = 1024, H = 1440;
  const r = toile(W, H, c => {
    c.fillStyle = '#dfe4ef'; c.fillRect(0, 0, W, H); c.strokeStyle = 'rgba(60,84,150,.16)'; c.lineWidth = 2; for (let i = 0; i < 46; i++) { c.beginPath(); for (let x = 0; x <= W; x += 32) c.lineTo(x, 250 + i * 27 + Math.sin(x / 90 + i * .35) * 20); c.stroke(); }
    c.fillStyle = '#131c3e'; c.fillRect(0, 0, W, 268); c.fillStyle = '#c8412f'; c.fillRect(0, 268, W, 12); c.fillStyle = '#eef2fb'; c.textAlign = 'center'; ecrire(c, 'OFFICE DES BRÈCHES', W / 2, 212, 80, 900, SANS, 'bold'); c.fillStyle = 'rgba(238,242,251,.35)'; c.fillRect(62, 238, 900, 3);
    c.save(); c.beginPath(); c.rect(302, 330, 420, 490); c.clip(); const d = c.createLinearGradient(0, 330, 0, 820); d.addColorStop(0, '#aab4cc'); d.addColorStop(1, '#7c87a4'); c.fillStyle = d; c.fillRect(302, 330, 420, 490);
    if (!nu) { c.fillStyle = '#121829'; trace(c, 'M322 820 C330 730 390 704 448 688 L450 640 L574 640 L576 688 C634 704 694 730 702 820 Z'); c.fillStyle = '#4c5671'; trace(c, 'M452 628 L572 628 L574 700 C540 730 484 730 450 700 Z'); c.fillStyle = '#66718f'; trace(c, 'M428 500 C426 600 462 664 512 672 C562 664 598 600 596 500 C594 430 430 430 428 500 Z'); c.fillStyle = '#4c5671'; trace(c, 'M428 500 C426 600 462 664 512 672 C480 640 470 590 476 480 Z'); c.fillStyle = '#0d1120'; trace(c, 'M414 548 C396 430 440 376 520 374 C604 376 632 440 610 552 L598 500 L574 470 L566 506 L540 468 L526 520 L498 470 L482 516 L460 476 L440 520 Z'); c.fillStyle = '#0a0e1b'; trace(c, 'M400 706 L450 676 L512 742 L574 676 L624 706 L560 800 L512 752 L464 800 Z'); }
    c.restore(); c.strokeStyle = '#131c3e'; c.lineWidth = 6; c.strokeRect(302, 330, 420, 490);
    c.fillStyle = '#131c3e'; if (!nu) { ecrire(c, (e.nom || '—').toUpperCase(), W / 2, 930, 96, 860, SANS, 'bold'); ecrire(c, 'VIDAL', W / 2, 1030, 96, 860, SANS, 'bold'); } c.fillStyle = '#131c3e'; c.fillRect(262, 1078, 500, 84); c.fillStyle = '#eef2fb'; ecrire(c, 'ÉQUARRISSEUR', W / 2, 1138, 52, 460, SANS, 'bold');
    c.fillStyle = '#131c3e'; ecrire(c, 'ST-1448-15', W / 2, 1236, 52, 600, 'monospace', 'bold'); const q = alea(77); for (let x = 180; x < 844;) { const w = 4 + (q() * 4 | 0) * 4; c.fillRect(x, 1272, w, 92); x += w + 5 + (q() * 3 | 0) * 5; }
    usure(c, W, H, 41, { taches: 5, fibres: 160, bord: .12, teinte: '30,34,60' });
  });
  const v = toile(W, H, c => {
    c.fillStyle = '#c9cfdf'; c.fillRect(0, 0, W, H); c.fillStyle = '#0d101b'; c.fillRect(0, 200, W, 190); c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(0, 220, W, 26); c.fillStyle = '#eceff6'; c.fillRect(70, 440, 884, 118); c.strokeStyle = '#8f99b4'; c.lineWidth = 2; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(70, 462 + i * 22); c.lineTo(954, 462 + i * 22); c.stroke(); }
    c.fillStyle = '#28314b'; [['Le porteur n’est pas un combattant.', 690], ['En cas de perte du porteur,', 800], ['retourner la carte à l’Office.', 870], ['Équipe agréée : 14 agents.', 1040]].forEach(([t, y]) => ecrire(c, t, 80, y, 50, 860, SANS)); c.fillStyle = 'rgba(40,49,75,.5)'; c.fillRect(80, 936, 864, 3); c.fillRect(80, 1110, 864, 3);
    c.save(); c.translate(512, 1262); c.strokeStyle = 'rgba(40,49,75,.4)'; c.lineWidth = 5; for (const k of [100, 88]) { c.beginPath(); c.arc(0, 0, k, 0, 7); c.stroke(); } c.fillStyle = 'rgba(40,49,75,.4)'; trace(c, 'M0 -70 L16 -18 L8 -6 L20 26 L2 74 L-14 20 L-4 4 L-16 -22 Z'); c.restore(); usure(c, W, H, 42, { taches: 6, fibres: 300, bord: .14, teinte: '30,34,60' });
  });
  carte(1.4, 1.97, .035, .09, plat(r, { ecl: .7, vitre: .1 }), plat(v, { ecl: .68, vitre: .06 }), g, 0x9aa4bc);
  maille(plaque(.3, .3, .148), irise(encre(256, 256, c => { c.beginPath(); c.arc(128, 128, 122, 0, 7); c.arc(128, 128, 108, 0, 7, true); c.fill('evenodd'); c.globalAlpha = .55; c.beginPath(); c.arc(128, 128, 102, 0, 7); c.fill(); c.globalAlpha = 1; trace(c, 'M128 34 L152 104 L140 122 L160 164 L130 224 L106 158 L120 136 L104 98 Z'); })), [.46, -.32, .022], [0, 0, 0], { dans: g, ombre: false });
  /* attache */
  maille(plaque(.36, .075, .036), new T.MeshBasicMaterial({ color: 0x03040a, side: T.DoubleSide }), [0, .9, .0215], [0, 0, 0], { dans: g, ombre: false }); maille(plaque(.36, .075, .036), new T.MeshBasicMaterial({ color: 0x03040a }), [0, .9, -.0215], [0, PI, 0], { dans: g, ombre: false });
  const arg = metal('argent'), san = mat(0x24346e, { lis: 0x7f9dff, lisF: .5 }); for (const z of [-.05, .05]) maille(boite(.26, .3, .012), san, [0, 1.03, z], [z * 1.6, 0, 0], { dans: g, contour: .008 }); maille(boite(.26, .012, .1), san, [0, .885, 0], [0, 0, 0], { dans: g }); maille(boite(.32, .11, .11), metal('argent', null, 0, { color: 0x8890a4 }), [0, 1.2, 0], [0, 0, 0], { dans: g, contour: .012 }); maille(cyl(.035, .035, .13, 16), arg, [0, 1.2, 0], COUCHE, { dans: g, contour: .008 }); maille(new T.TorusGeometry(.09, .02, 8, 24), arg, [0, 1.33, 0], [0, .5, 0], { dans: g, contour: .008 });
  return g;
}

/* ---------- Photo ---------- */
function personne(c, x, y, s, o) {
  c.save(); c.translate(x, y); c.scale(s, s); const f = (k, d) => { c.fillStyle = k; trace(c, d); }, l = (k, w, d) => { c.strokeStyle = k; c.lineWidth = w; trace(c, d, false); }; c.lineCap = c.lineJoin = 'round';
  if (o.long) { f(o.ch[0], 'M-104 -20 C-122 -140 -60 -176 0 -176 C66 -176 120 -138 104 -16 C110 60 126 120 104 176 C84 214 40 190 30 150 L-40 150 C-60 214 -104 200 -116 150 C-126 90 -106 50 -104 -20 Z'); }
  f(o.pe[1], 'M-36 60 L38 60 L42 168 C20 196 -22 196 -42 168 Z');
  f(o.ve[0], 'M-42 142 C-96 156 -168 176 -190 250 C-212 330 -222 460 -226 640 L226 640 C222 460 212 330 192 250 C170 178 98 156 44 142 C30 184 -28 184 -42 142 Z'); f(o.ve[1], 'M-42 142 C-96 156 -168 176 -190 250 C-212 330 -222 460 -226 640 L-60 640 C-110 500 -128 400 -120 300 C-112 230 -80 190 -42 142 Z'); l(o.ve[2], 7, 'M118 306 C126 400 130 500 126 640 M-122 300 C-130 400 -128 520 -118 640');
  if (o.col) { f(o.ve[2], 'M-46 138 L-74 172 L-22 238 L2 186 Z M46 138 L76 172 L26 238 L2 186 Z'); l(o.ve[2], 5, 'M4 200 L6 640'); } else { l(o.ve[2], 9, 'M-50 146 C-34 200 34 200 52 146'); }
  f(o.pe[0], 'M-82 -34 C-84 24 -66 70 -30 96 C-12 108 12 108 30 96 C66 70 84 24 82 -34 C78 -120 -78 -120 -82 -34 Z'); f(o.pe[1], 'M-82 -34 C-84 24 -66 70 -30 96 C-12 108 12 108 30 96 C-20 84 -54 40 -58 -40 Z'); f(o.pe[0], 'M80 -20 C98 -28 100 14 78 26 Z');
  /* yeux rieurs, nez, bouche */
  l('#1d1218', 6, 'M-50 -2 C-42 -14 -24 -15 -15 -3 M17 -3 C26 -15 44 -14 52 -2'); f('#1d1218', 'M-42 -6 C-38 8 -26 8 -23 -7 Z M25 -7 C28 8 40 8 44 -6 Z'); f('#ffffff', 'M-37 -4 L-32 -5 L-33 0 Z M30 -4 L35 -5 L34 0 Z'); l(o.ch[0], 7, o.long ? 'M-54 -30 C-42 -38 -26 -36 -16 -31 M18 -31 C28 -36 44 -38 56 -30' : 'M-56 -28 L-16 -33 M18 -33 L58 -28'); l(o.pe[2], 5, 'M4 8 L9 32 L-2 35'); f('#7c2c2c', 'M-26 54 C-10 60 14 60 30 52 C24 78 -16 80 -26 54 Z'); f('#fff6ec', 'M-22 56 C-8 62 14 62 26 55 C18 66 -12 68 -22 56 Z'); c.globalAlpha = .3; f('#e06050', 'M-62 28 C-52 20 -38 22 -36 30 C-40 38 -58 38 -62 28 Z M40 30 C42 22 58 20 66 28 C62 38 46 38 40 30 Z'); c.globalAlpha = 1;
  if (o.long) { f(o.ch[0], 'M-92 40 C-104 -70 -88 -140 -10 -148 C72 -152 100 -90 92 36 C84 0 78 -30 70 -56 C52 -58 24 -74 12 -104 C-10 -62 -46 -46 -72 -44 C-80 -20 -86 10 -92 40 Z'); l(o.ch[1], 6, 'M22 -126 C44 -118 62 -100 70 -78 M34 -138 C60 -128 78 -108 84 -84'); l(o.ch[1], 5, 'M96 60 C104 100 106 130 96 164'); }
  else { f(o.ch[0], 'M-88 6 C-108 -80 -92 -142 -30 -158 C-4 -170 40 -166 62 -148 C104 -128 102 -60 88 6 L80 -30 L62 -66 L56 -38 L34 -76 L20 -40 L-2 -80 L-20 -38 L-40 -72 L-52 -34 L-68 -58 L-78 -28 Z'); l(o.ch[1], 6, 'M10 -140 C34 -138 58 -122 70 -100 M-20 -134 L-6 -140'); }
  c.restore();
}
function photo(e) {
  const g = groupe(), W = 1024, H = 1420;
  const im = toile(W, H, c => {
    let d = c.createLinearGradient(0, 0, 0, 760); d.addColorStop(0, '#5f93c4'); d.addColorStop(.6, '#b9cfd8'); d.addColorStop(1, '#f2dcb0'); c.fillStyle = d; c.fillRect(0, 0, W, H); const r = alea(31);
    c.fillStyle = 'rgba(255,250,236,.85)'; for (const [x, y, k] of [[190, 190, 1], [790, 120, 1.3], [560, 330, .7]]) trace(c, `M${x - 170 * k} ${y} C${x - 120 * k} ${y - 50 * k} ${x - 60 * k} ${y - 30 * k} ${x - 40 * k} ${y - 56 * k} C${x + 10 * k} ${y - 96 * k} ${x + 70 * k} ${y - 60 * k} ${x + 80 * k} ${y - 34 * k} C${x + 130 * k} ${y - 44 * k} ${x + 170 * k} ${y - 16 * k} ${x + 190 * k} ${y} Z`);
    c.fillStyle = '#8fa6b4'; poly(c, [[0, 600], [150, 560], [420, 552], [560, 590], [800, 560], [1024, 584], [1024, 800], [0, 800]]); c.fillStyle = '#74896f'; poly(c, [[0, 668], [260, 628], [620, 650], [1024, 622], [1024, 900], [0, 900]]); d = c.createLinearGradient(0, 700, 0, H); d.addColorStop(0, '#c3a85c'); d.addColorStop(1, '#6f7036'); c.fillStyle = d; poly(c, [[0, 742], [420, 716], [1024, 752], [1024, H], [0, H]]);
    const menhir = (x, y, w, h, i) => { c.fillStyle = 'rgba(40,40,20,.35)'; poly(c, [[x - w * .5, y], [x + w * .4, y], [x - w * 1.5, y + h * .16], [x - w * 1.9, y + h * .12]]); c.fillStyle = '#a5a29a'; poly(c, [[x - w * .5, y], [x - w * .42, y - h * .62], [x - w * .16, y - h], [x + w * .2, y - h * .96], [x + w * .44, y - h * .55], [x + w * .5, y]]); c.fillStyle = '#6a6a6e'; poly(c, [[x - w * .5, y], [x - w * .42, y - h * .62], [x - w * .16, y - h], [x - w * .06, y - h * .6], [x - w * .16, y]]); c.strokeStyle = '#45454c'; c.lineWidth = 3; c.beginPath(); c.moveTo(x + w * .1, y - h * .8); c.lineTo(x + w * .2, y - h * .5); c.lineTo(x + w * .08, y - h * .3); c.stroke(); };
    menhir(108, 806, 92, 330, 0); menhir(566, 770, 50, 170, 1); menhir(300, 762, 40, 120, 2); menhir(930, 830, 120, 420, 3); menhir(742, 762, 34, 104, 4);
    c.lineCap = 'round'; for (let i = 0; i < 620; i++) { const y = 760 + r() * r() * 640, x = r() * W, l = 10 + (y - 740) * .09; c.strokeStyle = ['#e0c878', '#8a7c3a', '#5c6230', '#a99a4c'][i % 4]; c.globalAlpha = .8; c.lineWidth = 1.5 + (y - 740) * .004; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - .3) * l, y - l); c.stroke(); } c.globalAlpha = 1;
    const lui = document.createElement('canvas'); lui.width = W; lui.height = H; const k = lui.getContext('2d'); personne(k, 680, 640, 1.2, { col: 1, pe: ['#dcae88', '#b07c5e', '#8e5c44'], ch: ['#17131c', '#4a4258'], ve: ['#33507c', '#213558', '#16233e'] });
    if (e.cendre >= 3) { k.globalCompositeOperation = 'source-in'; k.fillStyle = '#e9dfc6'; k.fillRect(0, 0, W, H); c.save(); c.shadowColor = '#fff4d4'; c.shadowBlur = 26; c.drawImage(lui, 0, 0); c.restore(); } else c.drawImage(lui, 0, 0); lui.width = 0;
    personne(c, 352, 720, 1.16, { long: 1, pe: ['#eec4a0', '#c48e70', '#9c664e'], ch: ['#4a2a1e', '#8c5638'], ve: ['#b23c3c', '#7c2430', '#561722'] });
    d = c.createRadialGradient(W / 2, H * .45, 420, W / 2, H * .5, 950); d.addColorStop(0, 'rgba(60,20,10,0)'); d.addColorStop(1, 'rgba(50,20,14,.55)'); c.fillStyle = d; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(255,214,140,.09)'; c.fillRect(0, 0, W, H);
  });
  const chene = mat(0xffffff, { map: bois(512, 128, ['#5b3420', '#2c150c', '#7d4e2e', '#3d2014'], 9), lis: 0xffc890, lisF: .35 }), dor = metal('or');
  for (const [L, a, p] of [[1.9, 0, [0, -1.26, 0]], [1.9, PI, [0, 1.26, 0]], [2.52, PI / 2, [.95, 0, 0]], [2.52, -PI / 2, [-.95, 0, 0]]]) { const x = L / 2, w = .19, q = profil([[-x, 0], [x, 0], [x - w, w], [-x + w, w]], .13, .016); q.attributes.uv.array.forEach((_, i, t) => { if (i % 2) t[i] *= 2.4; else t[i] *= .5; }); maille(q, chene, p, [0, 0, a], { dans: g, contour: .014 }); }
  for (const [l, h, x, y] of [[1.55, .026, 0, 1.073], [1.55, .026, 0, -1.073], [.026, 2.17, .763, 0], [.026, 2.17, -.763, 0]]) maille(boite(l, h, .11), dor, [x, y, .02], [0, 0, 0], { dans: g });
  maille(new T.PlaneGeometry(1.54, 2.16), plat(im, { ecl: .78, vitre: .085 }), [0, 0, .02], [0, 0, 0], { dans: g, ombre: false });
  maille(boite(1.62, 2.24, .03), mat(0xffffff, { map: papier(512, 700, c => { c.strokeStyle = 'rgba(60,34,14,.5)'; c.lineWidth = 3; c.strokeRect(22, 22, 468, 656); }, '#a98a64', 6, { fibres: 1800, taches: 20 }), lisF: .15 }), [0, 0, -.06], [0, 0, 0], { dans: g, contour: .01 });
  const arg = metal('laiton'); for (const [x, y, a] of [[-.78, .55, 0], [-.78, -.55, 0], [.78, .55, 0], [.78, -.55, 0], [0, 1.09, PI / 2], [0, -1.09, PI / 2]]) { maille(boite(.17, .05, .012), arg, [x, y, -.086], [0, 0, a + .12], { dans: g, contour: .007 }); maille(new T.SphereGeometry(.022, 10, 8), arg, [x + (a ? 0 : Math.sign(x) * .05), y + (a ? Math.sign(y) * .05 : 0), -.095], [0, 0, 0], { dans: g }); }
  maille(new T.TorusGeometry(.07, .014, 8, 24, PI), arg, [0, 1.17, -.085], [0, 0, 0], { dans: g, contour: .006 });
  maille(plaque(1.3, .84, .02), plat(papier(900, 582, c => { c.strokeStyle = 'rgba(80,60,120,.18)'; c.lineWidth = 2; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(40, 146 + i * 112); c.lineTo(860, 146 + i * 112); c.stroke(); } c.fillStyle = '#22336c'; ['Bondons, juin.', 'Tu as compté les pierres', 'deux fois. Il en manquait', 'toujours une.'].forEach((t, i) => ecrire(c, t, 58, 132 + i * 112, 74, 780, PLUME, 'italic')); ecrire(c, 'L.', 730, 474, 84, 90, PLUME, 'italic'); }, '#e2d8bf', 7)), [0, .3, -.08], [0, PI, .035], { dans: g, ombre: false });
  return g;
}

/* ---------- Coffret ---------- */
function coffret(e, emettre) {
  const g = groupe(), ordre = ['main', 'cloche', 'pierre', 'soir', 'loup'], but = ['pierre', 'loup', 'cloche', 'soir'], an = [], R = .84, PAS = .6; let ouvert = !!e.flags.coffret_ouvert, k = ouvert ? 1 : 0, h = null;
  const tb = bois(1024, 256, ['#3a2016', '#1c0d08', '#573320', '#28140d'], 14), b = mat(0xffffff, { map: tb, lis: 0xffd8a0, lisF: .45 }), l = metal('laiton'), fer = metal('fer'), pied = groupe([0, -.2, 0], [0, 0, 0], g);
  tour([[0, -1.36], [.95, -1.36], [.98, -1.33], [.98, -1.24], [.93, -1.18], [.9, -1.12], [.9, -1.04], [.86, -1.0], [.7, -1.0]], b, { dans: pied, contour: .02 }); for (const y of [-1.21, -1.02]) maille(new T.TorusGeometry(y < -1.1 ? .955 : .885, .02, 8, 56), l, [0, y, 0], COUCHE, { dans: pied });
  for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3 + PI; maille(new T.SphereGeometry(.09, 14, 10), l, [Math.sin(a) * .8, -1.4, Math.cos(a) * .8], [0, 0, 0], { dans: pied, contour: .012 }); }
  tour([[.76, -1.2], [.76, 1.2], [.7, 1.2], [.7, -.6], [0, -.6]], mat(0x3a0f18, { lis: 0xff8060, lisF: .25, side: T.DoubleSide }), { dans: g, ombre: false });
  /* une seule peau pour les quatre anneaux : cinq cartouches */
  const peau = toile(2048, 256, c => {
    c.fillStyle = '#c9a676'; c.fillRect(0, 0, 2048, 256); const r = alea(5); for (let q = 0; q < 500; q++) { c.fillStyle = `rgba(${r() > .5 ? '255,236,190' : '30,12,0'},${r() * .12})`; c.fillRect(r() * 2048, r() * 256, r() * 130, 1 + r() * 2); } const P = 2048 / 5;
    ordre.forEach((n, q) => {
      const x = q * P + P / 2; c.fillStyle = '#5b3a1c'; c.beginPath(); c.roundRect(x - 122, 20, 244, 216, 26); c.fill(); c.fillStyle = '#e9cd98'; c.beginPath(); c.roundRect(x - 113, 27, 226, 202, 20); c.fill(); const s = document.createElement('canvas'); s.width = s.height = 256; const z = s.getContext('2d'); z.fillStyle = z.strokeStyle = '#000'; trait(z, n, 38, 38, 1.8); const teint = (f, dx, dy) => { z.globalCompositeOperation = 'source-in'; z.fillStyle = f; z.fillRect(0, 0, 256, 256); c.drawImage(s, x - 88 + dx, 26 + dy, 176, 204); }; teint('rgba(255,250,225,1)', 2.5, 3); teint('#1a0b06', 0, 0);
      c.fillStyle = '#3a200c'; c.fillRect(q * P - 3, 0, 6, 256); for (const y of [40, 128, 216]) { c.beginPath(); c.arc(q * P, y, 11, 0, 7); c.fill(); if (!q) { c.beginPath(); c.arc(2048, y, 11, 0, 7); c.fill(); } } if (!q) c.fillRect(2045, 0, 3, 256);
    });
  }); const ma = metal('laiton', peau, 1.1);
  for (let i = 0; i < 4; i++) {
    const a = groupe([0, .9 - i * PAS, 0], [0, 0, 0], g); maille(cyl(R, R, .53, 64, true), ma, [0, 0, 0], [0, 0, 0], { dans: a }); for (const y of [-.272, .272]) maille(new T.TorusGeometry(R + .004, .026, 8, 56), l, [0, y, 0], COUCHE, { dans: a, contour: .01 });
    semer(boite(.03, .05, .03), l, 20, (q, o) => { const t = (q + .5) * PI / 10; o.position.set(Math.sin(t) * (R + .018), -.272, Math.cos(t) * (R + .018)); o.rotation.y = t; }, a);
    const o = { m: a, n: ouvert ? ordre.indexOf(but[i]) : (i * 2) % 5, r: 0 }; o.r = o.n; a.userData.action = () => { if (ouvert) return; o.n++; son('declic'); if (an.every((x, j) => ordre[((x.n % 5) + 5) % 5] === but[j])) { ouvert = true; setTimeout(() => { son('porte'); emettre('coffret'); }, 900); } }; an.push(o);
  }
  /* repère fixe : deux montants et une pointe, haut et bas */
  for (const s of [-1, 1]) { const a = s * .36; maille(boite(.042, 2.46, .05), fer, [Math.sin(a) * .9, 0, Math.cos(a) * .9], [0, a, 0], { dans: g, contour: .01 }); for (const y of [1.2, -1.2]) maille(new T.SphereGeometry(.045, 12, 8), l, [Math.sin(a) * .92, y, Math.cos(a) * .92], [0, 0, 0], { dans: g, contour: .008 }); }
  maille(profil([[-.09, .06], [.09, .06], [0, -.07]], .03, .008), metal('or'), [0, 1.235, .885], [0, 0, 0], { dans: g, contour: .01 }); maille(profil([[-.09, -.05], [.09, -.05], [0, .07]], .03, .008), metal('or'), [0, -1.24, .9], [0, 0, 0], { dans: g, contour: .01 });
  /* couvercle */
  const co = groupe([0, 1.2, -.86], [0, 0, 0], g); tour([[.7, .0], [.88, .0], [.9, .03], [.9, .1], [.95, .14], [.95, .2], [.86, .27], [.6, .33], [.3, .355], [0, .36]], b, { p: [0, 0, .86], dans: co, contour: .02 }); maille(new T.CircleGeometry(.88, 48), mat(0x3a0f18, { lis: 0xff8060, lisF: .2 }), [0, .002, .86], [PI / 2, 0, 0], { dans: co });
  maille(new T.TorusGeometry(.93, .022, 8, 56), l, [0, .17, .86], COUCHE, { dans: co }); maille(new T.TorusGeometry(.5, .018, 8, 48), l, [0, .345, .86], COUCHE, { dans: co }); tour([[0, .56], [.06, .55], [.09, .5], [.06, .44], [.05, .4], [.12, .36]], l, { p: [0, 0, .86], dans: co, contour: .012, n: 24 }); maille(cyl(.04, .04, .4, 12), l, [0, 0, -.04], [0, 0, PI / 2], { dans: co, contour: .01 });
  g.userData.maj = (t, dt) => {
    an.forEach(o => { o.r += (o.n - o.r) * (1 - Math.exp(-dt * 11)); o.m.rotation.y = -(o.r + .5) / 5 * PI * 2; }); if (!ouvert && !k) return;
    k += ((ouvert ? 1 : 0) - k) * (1 - Math.exp(-dt * 2.6)); co.rotation.x = -k * 1.85; h = h || lueur(0xffc870, 2.3, 0, [0, 1.25, 0], g); h.material.opacity = k * (.42 + Math.sin(t * 1.7) * .06);
  }; an.forEach(o => { o.m.rotation.y = -(o.r + .5) / 5 * PI * 2; }); co.rotation.x = -k * 1.85; return g;
}

/* ---------- Clé ---------- */
function cle() {
  const g = groupe(), rouille = patine(512, 512, 51, null, { fond: '#cfc6c2', ombre: '92,38,14', force: 1.7, rond: false }), f = metal('fer', rouille, 1.4), n = metal('fer');
  tour([[0, .72], [.1, .72], [.16, .68], [.17, .62], [.11, .58], [.1, .53], [.15, .5], [.15, .44], [.095, .4], [.085, .3], [.085, -.6], [.12, -.63], [.12, -.68], [.085, -.71], [.085, -1.22], [.06, -1.27], [.06, -1.36], [.03, -1.39], [0, -1.39]], f, { dans: g, contour: .015, n: 28 });
  maille(new T.TorusGeometry(.42, .075, 12, 48), f, [0, 1.14, 0], [0, 0, 0], { dans: g, contour: .015 }); for (const [x, y] of [[0, 1.66], [-.5, 1.14], [.5, 1.14]]) maille(new T.TorusGeometry(.075, .035, 8, 20), f, [x * 1.04, y, 0], [0, 0, 0], { dans: g, contour: .012 });
  const cy = maille(cyl(.38, .38, .07, 48), n, [0, 1.14, 0], COUCHE, { dans: g }); const face = metal('fer', patine(512, 512, 52, c => { c.strokeStyle = 'rgba(20,10,8,.7)'; c.lineWidth = 5; c.beginPath(); c.arc(256, 256, 226, 0, 7); c.stroke(); c.lineWidth = 2; c.beginPath(); c.arc(256, 256, 212, 0, 7); c.stroke(); }, { fond: '#d6cecb', ombre: '80,36,18', force: .9 }), 1);
  for (const s of [1, -1]) maille(new T.CircleGeometry(.375, 44), face, [0, 1.14, s * .037], [0, s > 0 ? 0 : PI, 0], { dans: g });
  /* panneton */
  maille(profil([[.06, -.7], [.5, -.7], [.5, -.82], [.36, -.82], [.36, -.88], [.56, -.88], [.56, -1.0], [.28, -1.0], [.28, -1.05], [.46, -1.05], [.46, -1.18], [.06, -1.18]], .085, .012), f, [0, 0, 0], [0, 0, 0], { dans: g, contour: .013 });
  gravure(encre(512, 512, c => { c.textAlign = 'center'; ecrire(c, 'IX', 256, 336, 230, 360, SERIF, 'bold'); }), .62, .62, [0, 1.14, .041], [0, 0, 0], g); gravure(encre(512, 512, c => { c.textAlign = 'center'; ecrire(c, 'ÉTUDE', 256, 238, 94, 400, SERIF, 'bold'); ecrire(c, 'ASTRUC', 256, 344, 94, 420, SERIF, 'bold'); }), .66, .66, [0, 1.14, -.041], [0, PI, 0], g);
  return g;
}

/* ---------- Carte postale ---------- */
function carte_postale() {
  const g = groupe(), W = 1500, H = 1002, a = toile(W, H, c => {
    c.fillStyle = '#efe6d0'; c.fillRect(0, 0, W, H); c.save(); c.beginPath(); c.rect(36, 36, W - 72, H - 72); c.clip(); let d = c.createLinearGradient(0, 0, 0, 560); d.addColorStop(0, '#3f6fa6'); d.addColorStop(.55, '#a9c2c4'); d.addColorStop(1, '#f6d79c'); c.fillStyle = d; c.fillRect(0, 0, W, H); const r = alea(12);
    c.fillStyle = 'rgba(255,240,210,.8)'; for (const [x, y, k] of [[260, 150, 1.1], [1190, 210, 1.4], [760, 110, .6]]) trace(c, `M${x - 170 * k} ${y} C${x - 110 * k} ${y - 44 * k} ${x - 60 * k} ${y - 20 * k} ${x - 40 * k} ${y - 46 * k} C${x + 10 * k} ${y - 80 * k} ${x + 70 * k} ${y - 50 * k} ${x + 84 * k} ${y - 26 * k} C${x + 130 * k} ${y - 34 * k} ${x + 170 * k} ${y - 10 * k} ${x + 200 * k} ${y} Z`);
    c.fillStyle = '#7c98a8'; poly(c, [[0, 420], [180, 330], [420, 316], [760, 322], [1010, 318], [1240, 356], [1500, 430], [1500, 700], [0, 700]]); c.fillStyle = '#5c7f74'; poly(c, [[0, 500], [240, 420], [520, 440], [900, 410], [1240, 452], [1500, 520], [1500, 760], [0, 760]]); c.fillStyle = '#3f6350'; for (let i = 0; i < 120; i++) { const x = r() * W, y = 470 + r() * 110; c.beginPath(); c.arc(x, y, 8 + r() * 20, 0, 7); c.fill(); }
    c.fillStyle = '#4c6d3e'; c.beginPath(); c.moveTo(0, 640); c.quadraticCurveTo(620, 540, 1500, 650); c.lineTo(1500, 1002); c.lineTo(0, 1002); c.fill();
    const maison = (x, y, s) => { const l = (46 + r() * 34) * s, h = (40 + r() * 34) * s, m = ['#e0cda4', '#cdb68c', '#ead9b6', '#c6a982'][r() * 4 | 0], t = ['#7a3f30', '#5d4a4c', '#8c5038', '#4d4148'][r() * 4 | 0]; c.fillStyle = m; c.fillRect(x, y - h, l, h); c.fillStyle = 'rgba(30,20,50,.35)'; c.fillRect(x, y - h, l * .34, h); c.fillStyle = t; poly(c, [[x - 5, y - h], [x + l * .5, y - h - 24 * s], [x + l + 5, y - h]]); c.fillStyle = '#2e2433'; for (let k = 0; k < 2; k++) c.fillRect(x + l * (.44 + k * .28), y - h * .7, 7 * s, 11 * s); };
    const rang = (y, s, n) => { for (let i = 0; i < n; i++) maison(i * W / n - 20 + r() * 30, y + r() * 26 + Math.abs(i / n - .5) * 40, s); }; rang(650, .8, 26); rang(700, .95, 22);
    /* cathédrale : deux clochers inégaux */
    const C = '#d6bc90', O = '#8d7460', N = '#3a2c36', clocher = (x, l, bas, haut, fl) => { c.fillStyle = C; c.fillRect(x, haut, l, bas - haut); c.fillStyle = O; c.fillRect(x, haut, l * .36, bas - haut); for (let y = haut + 34; y < bas - 60; y += 82) { c.fillStyle = N; for (const q of [.24, .62]) { c.beginPath(); c.arc(x + l * (q + .07), y + 16, l * .09, PI, 0); c.fill(); c.fillRect(x + l * (q - .02), y + 16, l * .18, 34); } c.fillStyle = 'rgba(60,40,40,.6)'; c.fillRect(x - 4, y + 60, l + 8, 5); } c.fillStyle = C; poly(c, [[x + 4, haut], [x + l / 2, haut - fl], [x + l - 4, haut]]); c.fillStyle = O; poly(c, [[x + 4, haut], [x + l / 2, haut - fl], [x + l * .42, haut]]); c.fillStyle = C; for (const q of [0, l - 12]) poly(c, [[x + q, haut], [x + q + 6, haut - fl * .34], [x + q + 12, haut]]); c.strokeStyle = N; c.lineWidth = 4; c.beginPath(); c.moveTo(x + l / 2, haut - fl); c.lineTo(x + l / 2, haut - fl - 26); c.moveTo(x + l / 2 - 8, haut - fl - 16); c.lineTo(x + l / 2 + 8, haut - fl - 16); c.stroke(); };
    c.fillStyle = C; c.fillRect(676, 520, 320, 240); c.fillStyle = '#5b4650'; poly(c, [[660, 526], [706, 462], [968, 462], [1010, 526]]); c.fillStyle = O; for (let i = 0; i < 5; i++) c.fillRect(736 + i * 52, 526, 14, 234); c.fillStyle = N; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(769 + i * 52, 584, 12, PI, 0); c.fill(); c.fillRect(757 + i * 52, 584, 24, 74); } clocher(596, 104, 760, 256, 150); clocher(950, 88, 760, 396, 96);
    rang(770, 1.15, 18); rang(850, 1.4, 15); d = c.createLinearGradient(0, 700, 0, H); d.addColorStop(0, 'rgba(20,20,50,0)'); d.addColorStop(1, 'rgba(14,16,44,.72)'); c.fillStyle = d; c.fillRect(0, 700, W, H); c.restore();
    c.lineJoin = 'round'; c.font = `italic bold 104px ${SERIF}`; c.strokeStyle = '#7a1f26'; c.lineWidth = 16; const t = 'Bons baisers de Mende', w = c.measureText(t).width; c.save(); c.translate(80, 916); c.scale(Math.min(1, 1300 / w), 1); c.strokeText(t, 0, 0); c.fillStyle = '#fff4d8'; c.fillText(t, 0, 0); c.restore(); usure(c, W, H, 13, { taches: 5, fibres: 500, bord: .22 });
  });
  const b = papier(W, H, c => {
    c.strokeStyle = 'rgba(110,86,54,.8)'; c.lineWidth = 3; c.beginPath(); c.moveTo(784, 70); c.lineTo(784, 932); c.stroke(); for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(846, 558 + i * 94); c.lineTo(1430, 558 + i * 94); c.stroke(); }
    /* timbre dentelé */
    c.fillStyle = 'rgba(60,40,20,.3)'; c.fillRect(1232, 72, 200, 242); c.fillStyle = '#f3ead2'; c.fillRect(1226, 64, 200, 242); c.fillStyle = '#d9cfb8'; for (let i = 0; i <= 10; i++) for (const y of [64, 306]) { c.beginPath(); c.arc(1226 + i * 20, y, 6, 0, 7); c.fill(); } for (let i = 0; i <= 12; i++) for (const x of [1226, 1426]) { c.beginPath(); c.arc(x, 64 + i * 20.2, 6, 0, 7); c.fill(); } c.fillStyle = '#7d2b2f'; c.fillRect(1242, 80, 168, 210); c.strokeStyle = '#f3ead2'; c.lineWidth = 3; c.strokeRect(1250, 88, 152, 194); c.fillStyle = c.strokeStyle = '#f3ead2'; trait(c, 'loup', 1257, 116, 1.4);
    /* oblitération */
    c.strokeStyle = c.fillStyle = 'rgba(24,22,46,.86)'; c.lineWidth = 6; c.beginPath(); c.arc(1070, 200, 128, 0, 7); c.stroke(); c.lineWidth = 2.5; c.beginPath(); c.arc(1070, 200, 117, 0, 7); c.stroke(); for (const y of [166, 234]) { c.beginPath(); c.moveTo(960, y); c.lineTo(1180, y); c.stroke(); } c.textAlign = 'center'; ecrire(c, 'MENDE', 1070, 148, 42, 150, 'monospace', 'bold'); ecrire(c, '24-6-2028', 1070, 216, 48, 226, 'monospace', 'bold'); ecrire(c, 'LOZÈRE', 1070, 268, 36, 140, 'monospace', 'bold');
    c.lineWidth = 5; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(1194, 136 + i * 32); c.bezierCurveTo(1260, 112 + i * 32, 1330, 164 + i * 32, 1450, 132 + i * 32); c.stroke(); }
    c.textAlign = 'left'; c.fillStyle = '#22264c';[['On vous attend.', 170], ['La maison est prête,', 372], ['on a mis des draps', 472], ['pour tout le monde.', 572], ['Ne soyez pas en avance.', 774]].forEach(([t, y]) => ecrire(c, t, 74, y, 72, 670, PLUME, 'italic')); ecrire(c, 'M. Vidal', 866, 542, 74, 540, PLUME, 'italic'); ecrire(c, 'et tous les siens', 866, 636, 74, 540, PLUME, 'italic');
  }, '#dccfb0', 5);
  feuille(2.5, 1.67, plat(a, { ecl: .74, vitre: .05 }), plat(b, { ecl: .68 }), (x, y) => .035 * x * x - .02 * y * y + (x > .95 && y > .5 ? (x - .95) * (y - .5) * .28 : 0), g); return g;
}

/* ---------- Contrat ---------- */
function contrat(e) {
  const g = groupe(), W = 1440, H = 2032, plis = c => { for (const y of [H / 3, H * 2 / 3]) { const d = c.createLinearGradient(0, y - 16, 0, y + 16); d.addColorStop(0, 'rgba(50,40,30,0)'); d.addColorStop(.48, 'rgba(50,40,30,.2)'); d.addColorStop(.54, 'rgba(255,255,245,.4)'); d.addColorStop(1, 'rgba(255,255,245,0)'); c.fillStyle = d; c.fillRect(0, y - 16, W, 32); } };
  const blason = (c, x, y, s) => { c.save(); c.translate(x, y); c.scale(s, s); c.lineWidth = 4; trace(c, 'M-50 -60 L50 -60 L50 8 C50 44 20 62 0 72 C-20 62 -50 44 -50 8 Z', false); trace(c, 'M-30 -42 L-18 -42 L-18 -8 L18 -8 L18 -42 L30 -42 L30 36 L18 36 L18 6 L-18 6 L-18 36 L-30 36 Z'); trace(c, 'M0 -92 L7 -76 L24 -72 L7 -68 L0 -62 L-7 -68 L-24 -72 L-7 -76 Z'); c.restore(); };
  const a = papier(W, H, c => {
    plis(c); c.strokeStyle = 'rgba(150,112,40,.85)'; c.lineWidth = 6; c.strokeRect(60, 60, W - 120, H - 120); c.lineWidth = 2; c.strokeRect(76, 76, W - 152, H - 152); c.fillStyle = c.strokeStyle = '#8d6a26'; blason(c, W / 2, 196, .9);
    c.fillStyle = '#121830'; c.textAlign = 'center'; ecrire(c, 'HAUTECLAIRE', W / 2, 348, 92, 1100, SERIF, 'bold'); ecrire(c, 'Contrat de protection et d’avancement', W / 2, 416, 43, 1100, SERIF, 'italic'); c.fillStyle = '#8d6a26'; c.fillRect(190, 452, W - 380, 4); c.fillRect(190, 462, W - 380, 1.5); c.textAlign = 'left'; c.fillStyle = '#121830';
    const n = e.nom || '…';[['Entre la guilde Hauteclaire, ci-après « la Maison »,', 0, 0], [`et M. ${n} Vidal, ci-après « l’Espoir ».`, 0, 1], ['1. La Maison verse à l’Espoir 40 000 €', 0, 3], ['à la signature.', 1, 4], ['2. La Maison prend à sa charge logement,', 0, 5], ['équipement et soins.', 1, 6], ['3. L’Espoir s’engage à progresser.', 0, 7], ['4. L’Espoir atteindra le rang fixé', 0, 8], ['par la Maison, à la date fixée', 1, 9], ['par la Maison.', 1, 10], ['5. Le présent contrat est heureux', 0, 11], ['pour les deux parties.', 1, 12]].forEach(([t, i, y]) => ecrire(c, t, 162 + i * 54, 556 + y * 80, 51, 1116 - i * 54));
    c.fillStyle = '#1a2a6c'; ecrire(c, 'B. Hauteclaire', 892, 1728, 66, 400, PLUME, 'italic'); c.strokeStyle = '#1a2a6c'; c.lineWidth = 3; trace(c, 'M884 1752 C980 1768 1180 1744 1300 1712 C1230 1760 1120 1776 1060 1774', false); c.fillStyle = '#121830'; ecrire(c, 'L’Espoir :', 170, 1720, 42, 400, SERIF, 'italic'); c.fillRect(170, 1844, 400, 3); c.fillRect(890, 1844, 380, 3);
  }, '#e8e1cd', 8, { fibres: 2200 });
  /* au dos : filigrane, et trois phrases que seul un œil collé au papier peut lire */
  const b = papier(W, H, c => {
    plis(c); c.fillStyle = c.strokeStyle = 'rgba(120,96,50,.13)'; blason(c, W / 2, H / 2 + 10, 7.2); c.lineWidth = 3; c.strokeRect(60, 60, W - 120, H - 120); c.textAlign = 'center'; c.fillStyle = 'rgba(16,22,46,.88)';
    ['Annexe B, § 9. Le rang visé à l’article 4 est le rang S. La date', 'visée au même article est celle que porte actuellement', 'M. Bertrand Hauteclaire, laquelle est réputée transférée à', 'l’Espoir avec tous ses effets à l’instant de la signature,', 'M. Hauteclaire en étant déchargé.', 'Échéance : la veille de la Saint-Jean.'].forEach((t, i) => ecrire(c, t, W / 2, H / 2 - 52 + i * 25, 19.5, 540));
  }, '#e3dcc8', 9, { fibres: 2200 });
  const f = (x, y) => .05 * Math.cos(y * PI / 2.68 * 3) * .5 + .03 * x * x; feuille(1.9, 2.68, plat(a, { ecl: .7 }), plat(b, { ecl: .68 }), f, g);
  /* cachet de cire et ruban */
  const y = -1.05, z = f(0, y) + .008, ru = mat(0x8d6a26, { lis: 0xffe0a0, lisF: .5 }); for (const s of [-1, 1]) maille(profil([[-.045, 0], [.045, 0], [.045, -.24], [0, -.2], [-.045, -.24]], .004, 0), ru, [s * .05, y - .03, z + .01], [0, 0, s * .32], { dans: g, contour: .006 });
  const ci = new T.CylinderGeometry(.15, .165, .03, 36, 1), P = ci.attributes.position, ra = [1, 1.08, .97, 1.05, .94, 1.1, 1, .96, 1.07]; for (let i = 0; i < P.count; i++) { const t = (Math.atan2(P.getZ(i), P.getX(i)) / PI / 2 + 1) % 1 * 9, j = t | 0, u = t - j, q = Math.hypot(P.getX(i), P.getZ(i)) > .01 ? ra[j % 9] * (1 - u) + ra[(j + 1) % 9] * u : 1; P.setX(i, P.getX(i) * q); P.setZ(i, P.getZ(i) * q); } ci.computeVertexNormals();
  maille(ci, mat(0x8c1420, { lis: 0xff8070, lisF: .8 }), [0, y, z + .022], COUCHE, { dans: g, contour: .008 }); maille(new T.CircleGeometry(.12, 32), mat(0xffffff, { map: toile(256, 256, c => { c.fillStyle = '#7a101c'; c.fillRect(0, 0, 256, 256); c.fillStyle = c.strokeStyle = '#3c050c'; c.lineWidth = 8; c.beginPath(); c.arc(128, 128, 116, 0, 7); c.stroke(); blason(c, 130, 140, 1.05); c.fillStyle = c.strokeStyle = '#c4404a'; blason(c, 127, 137, 1.05); }), lisF: .3 }), [0, y, z + .038], [0, 0, 0], { dans: g });
  return g;
}

/* ---------- Jeton ---------- */
function jeton() {
  const g = groupe(), m = metal('cuivre'); tour([[.86, -.075], [.89, -.1], [.96, -.1], [1, -.07], [1, .07], [.96, .1], [.89, .1], [.86, .075]], m, { r: COUCHE, dans: g, contour: .02, n: 72 });
  semer(boite(.03, .03, .12), m, 60, (i, o) => { const a = i * PI / 30; o.position.set(Math.cos(a) * .996, Math.sin(a) * .996, 0); o.rotation.z = a; }, g);
  const perles = c => { c.fillStyle = 'rgba(40,14,4,.75)'; for (let i = 0; i < 64; i++) { const a = i * PI / 32; c.beginPath(); c.arc(512 + Math.cos(a) * 462, 512 + Math.sin(a) * 462, 9, 0, 7); c.fill(); } }, o = { fond: '#e6d2c6', ombre: '44,40,30', force: 1.1 };
  /* face : une voûte, des marches qui montent */
  const voute = c => {
    c.save(); const O = '#1b0a04', clair = '#ffeede'; c.fillStyle = O; trace(c, 'M330 770 L330 430 C330 310 412 236 512 236 C612 236 694 310 694 430 L694 770 Z'); for (let i = 0; i < 5; i++) { const y = 770 - i * 66, w = 176 - i * 22; c.fillStyle = ['#a06a48', '#8c5a3c', '#744930', '#5a3724', '#40261a'][i]; c.fillRect(512 - w, y - 34, w * 2, 34); c.fillStyle = clair; c.globalAlpha = .95 - i * .15; c.fillRect(512 - w, y - 40, w * 2, 8); c.globalAlpha = 1; }
    for (let i = 0; i < 11; i++) { const a = PI + i * PI / 10; c.save(); c.translate(512, 420); c.rotate(a + PI / 2); c.fillStyle = clair; c.strokeStyle = O; c.lineWidth = 7; c.beginPath(); c.rect(-31, -252, 62, 66); c.fill(); c.stroke(); c.restore(); } for (const x of [262, 696]) for (let i = 0; i < 5; i++) { c.fillStyle = clair; c.strokeStyle = O; c.lineWidth = 7; c.beginPath(); c.rect(x, 452 + i * 64, 66, 64); c.fill(); c.stroke(); } c.fillStyle = O; c.fillRect(226, 772, 572, 12); c.fillStyle = clair; c.fillRect(226, 784, 572, 8); c.restore();
  };
  maille(new T.CircleGeometry(.88, 64), metal('cuivre', patine(1024, 1024, 61, c => { perles(c); voute(c); }, o), 1.8), [0, 0, .078], [0, 0, 0], { dans: g }); maille(new T.CircleGeometry(.88, 64), metal('cuivre', patine(1024, 1024, 62, c => perles(c), { ...o, force: .8 }), 1.2), [0, 0, -.078], [0, PI, 0], { dans: g });
  gravure(encre(1024, 512, c => { c.textAlign = 'center'; ecrire(c, 'qui compte', 512, 226, 150, 900, SERIF, 'bold'); ecrire(c, 'sortira', 512, 392, 150, 900, SERIF, 'bold'); }), 1.4, .7, [0, 0, -.084], [0, PI, 0], g); return g;
}

/* ---------- Carte à jouer ---------- */
function carte_jeu() {
  const g = groupe(), W = 1000, H = 1480, N = '#15101c', RG = '#a3242c', OR = '#cf9c3c', BL = '#27406e', pique = (c, x, y, s, a = 0) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); trace(c, 'M0 -50 C-12 -26 -46 -8 -46 18 C-46 42 -16 46 -5 26 C-6 42 -12 48 -20 52 L20 52 C12 48 6 42 5 26 C16 46 46 42 46 18 C46 -8 12 -26 0 -50 Z'); c.restore(); };
  const valet = c => {
    const f = (k, d) => { c.fillStyle = k; trace(c, d); }, l = (d, w = 5, k = N) => { c.strokeStyle = k; c.lineWidth = w; trace(c, d, false); }; c.lineJoin = c.lineCap = 'round';
    /* hallebarde */ f('#6a4428', 'M664 170 L684 170 L684 800 L664 800 Z'); l('M664 170 L664 800 M684 170 L684 800', 4); f('#c4ccd8', 'M674 96 L692 176 L752 196 C740 236 740 262 752 300 L690 286 L674 300 L658 286 L622 262 L658 214 Z'); l('M674 96 L692 176 L752 196 C740 236 740 262 752 300 L690 286 L674 300 L658 286 L622 262 L658 214 Z', 5);
    /* torse */ f(RG, 'M190 760 C200 620 270 560 380 540 L560 540 C680 566 760 640 800 760 Z'); f(BL, 'M380 540 L470 760 L560 540 Z'); for (let i = 0; i < 6; i++) { f(OR, `M${232 + i * 26} ${760} L${312 + i * 14} ${580 - i * 4} L${324 + i * 14} ${580 - i * 4} L${246 + i * 26} ${760} Z`); f(OR, `M${754 - i * 34} ${760} L${640 - i * 10} ${582 - i * 6} L${628 - i * 10} ${582 - i * 6} L${740 - i * 34} ${760} Z`); } l('M190 760 C200 620 270 560 380 540 L560 540 C680 566 760 640 800 760 M380 540 L470 760 L560 540', 7); for (let i = 0; i < 4; i++) { c.fillStyle = OR; c.beginPath(); c.arc(470, 590 + i * 42, 11, 0, 7); c.fill(); l(`M459 ${590 + i * 42} a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0`, 4); }
    /* cheveux, visage de trois quarts */ f(OR, 'M352 330 C330 420 336 500 366 540 C400 552 420 520 424 480 L540 480 C552 530 590 548 612 520 C628 470 618 390 594 330 Z'); l('M352 330 C330 420 336 500 366 540 C400 552 420 520 424 480 M540 480 C552 530 590 548 612 520 C628 470 618 390 594 330', 6); l('M372 380 C362 440 366 490 382 526 M590 380 C600 430 600 480 588 520', 4); f('#efe3cc', 'M392 330 L392 420 C396 482 440 528 478 532 C522 526 560 480 562 420 L562 330 Z'); l('M392 330 L392 420 C396 482 440 528 478 532 C522 526 560 480 562 420 L562 330', 6);
    l('M416 386 C428 376 448 376 458 386 M500 386 C512 376 532 376 544 386', 6); f(N, 'M426 402 L450 402 L444 412 L432 412 Z M510 402 L534 402 L528 412 L516 412 Z'); l('M418 402 L456 402 M502 402 L542 402', 4); l('M482 396 L490 446 L472 450', 5); l('M452 480 C468 474 490 474 506 480', 6, RG); l('M468 498 L490 498', 4);
    /* col, béret, plume */ f('#efe3cc', 'M372 540 C400 516 440 530 474 544 C510 530 550 516 584 540 C566 578 520 580 474 568 C430 580 388 578 372 540 Z'); l('M372 540 C400 516 440 530 474 544 C510 530 550 516 584 540 C566 578 520 580 474 568 C430 580 388 578 372 540 Z M410 532 L416 570 M540 532 L534 570', 5); f(N, 'M352 340 C318 260 372 196 470 190 C590 186 640 254 606 340 C530 312 424 312 352 340 Z'); f(RG, 'M352 340 C424 312 530 312 606 340 L602 366 C530 338 424 338 356 366 Z'); l('M352 340 C424 312 530 312 606 340 L602 366 C530 338 424 338 356 366 Z', 5); f('#efe3cc', 'M392 246 C330 226 262 168 240 90 C318 96 392 140 420 226 Z'); l('M392 246 C330 226 262 168 240 90 C318 96 392 140 420 226 Z M404 238 C350 200 290 146 240 90 M330 176 L326 146 M356 198 L360 160 M306 154 L276 158 M336 184 L308 196', 4);
  };
  const a = papier(W, H, c => {
    c.fillStyle = N; const coin = () => { c.textAlign = 'center'; ecrire(c, 'V', 92, 150, 132, 110, SERIF, 'bold'); pique(c, 92, 224, .95); }; coin(); c.save(); c.translate(W, H); c.rotate(PI); coin(); c.restore(); c.strokeStyle = N; c.lineWidth = 5; c.strokeRect(168, 76, W - 336, H - 152); c.lineWidth = 2; c.strokeRect(180, 88, W - 360, H - 176);
    for (const k of [0, 1]) { c.save(); if (k) { c.translate(W, H); c.rotate(PI); } c.beginPath(); c.moveTo(180, 88); c.lineTo(820, 88); c.lineTo(820, 690); c.lineTo(180, 790); c.closePath(); c.clip(); c.translate(10, 22); valet(c); c.fillStyle = N; c.restore(); } c.strokeStyle = N; c.lineWidth = 12; c.beginPath(); c.moveTo(180, 790); c.lineTo(820, 690); c.stroke(); c.strokeStyle = OR; c.lineWidth = 5; c.beginPath(); c.moveTo(180, 790); c.lineTo(820, 690); c.stroke(); c.fillStyle = N; pique(c, 246, 160, 1.15); pique(c, W - 246, H - 160, 1.15, PI);
  }, '#ece4d0', 3, { fibres: 400, taches: 8 });
  const b = toile(W, H, c => {
    c.fillStyle = '#ece0c8'; c.fillRect(0, 0, W, H); c.fillStyle = '#561420'; c.beginPath(); c.roundRect(40, 40, W - 80, H - 80, 28); c.fill(); c.strokeStyle = '#d4b184'; c.lineWidth = 6; c.beginPath(); c.roundRect(62, 62, W - 124, H - 124, 18); c.stroke(); c.lineWidth = 2; c.strokeStyle = 'rgba(212,177,132,.4)'; c.save(); c.beginPath(); c.rect(74, 74, W - 148, H - 148); c.clip(); for (let i = -20; i < 40; i++) for (const s of [1, -1]) { const x = 156 + i * 138, y = 164; c.beginPath(); c.moveTo(x - s * 1440, y - 1502); c.lineTo(x + s * 1440, y + 1502); c.stroke(); } c.restore();
    for (let j = 0; j < 9; j++) for (let i = 0; i < 6; i++) { c.save(); c.translate(156 + i * 138, 164 + j * 144); if (!(i === 4 && j === 2)) c.rotate(PI / 4); c.fillStyle = '#d8b88c'; c.fillRect(-31, -31, 62, 62); c.fillStyle = '#561420'; c.fillRect(-22, -22, 44, 44); c.fillStyle = '#d8b88c'; c.fillRect(-12, -12, 24, 24); c.restore(); } usure(c, W, H, 71, { taches: 6, fibres: 500, bord: .16 });
  }); carte(1.6, 2.37, .016, .1, plat(a, { ecl: .72, vitre: .035 }), plat(b, { ecl: .68, vitre: .035 }), g, 0xc8bca0); return g;
}
export const OBJETS = { montre, badge, photo, coffret, cle, carte_postale, contrat, jeton, carte_jeu };
