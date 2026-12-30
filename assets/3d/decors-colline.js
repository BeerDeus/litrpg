/* Décors 2 : traboule, marché, atelier, Fourvière, vide, carte de France. Chaque fonction renvoie { g, cam, explo, fond, brume, points, perso, monstre, maj }. */
import { T, mat, lum, maille, boite, cyl, boule, groupe, alea, toile, pierre, lueur, poudre, contour, BRUIT } from './outils.js';
import { PI, tous, lumieres, point, zone } from './decors-commun.js';

/* ---------- Aides ---------- */
/* encre : lumière posée en paliers, ombres hachurées à la plume. */
function encre(m, o = {}) {
  const { pas = 11, hach = .75, bas = 0 } = o, av = m.onBeforeCompile, u = { uPas: { value: pas }, uHa: { value: hach }, uBas: { value: bas } };
  m.onBeforeCompile = s => {
    av(s); Object.assign(s.uniforms, u);
    s.vertexShader = 'varying vec3 vMo;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vec4 mo=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n mo=instanceMatrix*mo;\n#endif\n vMo=(modelMatrix*mo).xyz;');
    s.fragmentShader = 'varying vec3 vMo;uniform float uPas,uHa,uBas;float hE(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}\n' + s.fragmentShader.replace('float fr = pow', `
    vec3 irE=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse; float luE=max(irE.r,max(irE.g,irE.b))/max(.02,max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)));
    float xE=log2(luE*8.+.03),wE=clamp(fwidth(xE)*1.5,.04,.5),qE=floor(xE)+smoothstep(.5-wE,.5+wE,fract(xE)); outgoingLight*=mix(1.,exp2(qE-xE),.8);
    float dE=(vMo.x*.75+vMo.y+vMo.z*.62)*uPas,fE=fwidth(dE),tE=(vMo.x-vMo.y*.8+vMo.z)*1.7,lE=abs(fract(dE)-.5)*2.,noE=1.-smoothstep(.03,.3,luE),bE=noE*(.35+.5*hE(vec2(floor(dE),floor(tE+hE(vec2(floor(dE),3.))*7.))));
    float trE=(1.-smoothstep(bE-fE*1.6,bE+fE*1.6,lE))*(1.-smoothstep(.25,.6,fE)); outgoingLight*=1.-trE*uHa*noE; outgoingLight*=mix(1.,smoothstep(-.2,1.6,vMo.y),uBas);
    float fr = pow`);
  };
  m.customProgramCacheKey = () => 'manhwa-encre'; return m;
}
/* lot : fusionne toutes les pièces d'une même matière en une maille + un contour. */
const M4 = new T.Matrix4(), N3 = new T.Matrix3(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3();
const matrice = (p, r, e) => new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), Array.isArray(e) ? new T.Vector3(...e) : new T.Vector3(e, e, e));
function lot(m, o = {}) {
  const { uv = 0, cont = 0, varie = 0, graine = 5 } = o, P = [], N = [], U = [], C = [], K = [], r = alea(graine), c = new T.Color(); let rep = new T.Matrix4();
  const L = {
    rep(p = [0, 0, 0], r = [0, 0, 0], e = 1) { rep = matrice(p, r, e); return L; },
    a(geo, coul = 0xffffff, p = [0, 0, 0], ro = [0, 0, 0], e = 1, x = {}) {
      const mt = M4.multiplyMatrices(rep, matrice(p, ro, e)).clone(), G = geo.index ? geo.toNonIndexed() : geo, gp = G.attributes.position, gn = G.attributes.normal, gu = G.attributes.uv, h = {}, d = P.length / 3; N3.getNormalMatrix(mt); c.set(coul); if (varie) c.multiplyScalar(1 - varie / 2 + r() * varie);
      for (let i = 0; i < gp.count; i++) {
        V.fromBufferAttribute(gp, i).applyMatrix4(mt); const X = V.x, Y = V.y, Z = V.z; P.push(X, Y, Z); V.fromBufferAttribute(gn, i).applyMatrix3(N3).normalize(); const a = V.x, b = V.y, q = V.z; N.push(a, b, q);
        if (uv) { const A = Math.abs(a), B = Math.abs(b), D = Math.abs(q); if (B > A && B > D) U.push(X / uv, Z / uv); else if (A > D) U.push(Z / uv, Y / uv); else U.push(X / uv, Y / uv); } else if (x.uv) U.push(x.uv[0] + gu.getX(i) * (x.uv[2] - x.uv[0]), x.uv[1] + gu.getY(i) * (x.uv[3] - x.uv[1])); else gu ? U.push(gu.getX(i), gu.getY(i)) : U.push(0, 0);
        const f = x.ombre ? x.ombre(X, Y, Z) : 1; C.push(c.r * f, c.g * f, c.b * f);
        if (cont) { const k = Math.round(X * 500) + '_' + Math.round(Y * 500) + '_' + Math.round(Z * 500), t = h[k] || (h[k] = { s: [0, 0, 0], v: {}, l: [] }), w = a.toFixed(1) + b.toFixed(1) + q.toFixed(1); if (!t.v[w]) { t.v[w] = 1; t.s[0] += a; t.s[1] += b; t.s[2] += q; } t.l.push(d + i); }
      }
      if (cont) for (const k in h) for (const i of h[k].l) { K[i * 3] = h[k].s[0]; K[i * 3 + 1] = h[k].s[1]; K[i * 3 + 2] = h[k].s[2]; }
      return L;
    },
    fin(g, x = {}) {
      const G = new T.BufferGeometry(), at = (n, t, k) => G.setAttribute(n, new T.Float32BufferAttribute(t, k)); at('position', P, 3); at('normal', N, 3); at('uv', U, 2); at('color', C, 3); m.vertexColors = true;
      const y = maille(G, m, [0, 0, 0], [0, 0, 0], { dans: g, ombre: x.ombre });
      if (cont) { const H = new T.BufferGeometry(); H.setAttribute('position', G.attributes.position); H.setAttribute('normal', new T.Float32BufferAttribute(K, 3)); const f = new T.Mesh(H); contour(f, cont); g.add(f.children[0]); }
      return y;
    }
  }; return L;
}
const VS = 'varying vec2 v;varying vec3 w;void main(){v=uv;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const nuancier = (frag, u = {}, o = {}) => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { t: { value: 0 }, ...u }, vertexShader: VS, fragmentShader: `uniform float t;varying vec2 v;varying vec3 w;${BRUIT}float sr(float a,float b,float x){float k=clamp((x-a)/(b-a),0.,1.);return k*k*(3.-2.*k);}${frag.replace(/smoothstep\(/g, 'sr(')}`, ...o });
const couleurU = (c, op) => ({ c: { value: new T.Color(c) }, o: { value: op } });
const anime = m => { m.userData.maj = t => { m.material.uniforms.t.value = t; }; return m; };
/* nuee : nappe de brume ; rai : faisceau (quadrilatère a b | c d, a-b côté source) ; flaque : reflet au sol. */
const nuee = (g, c, op, l, h, p, r = [0, 0, 0], ech = 3) => anime(maille(new T.PlaneGeometry(l, h), nuancier(`uniform vec3 c;uniform float o;void main(){float f=fbm(v*vec2(${ech.toFixed(1)},${(ech * h / l).toFixed(2)})+vec2(t*.05,-t*.02)),b=smoothstep(0.,.35,v.x)*smoothstep(1.,.65,v.x)*smoothstep(0.,.4,v.y)*smoothstep(1.,.5,v.y);gl_FragColor=vec4(c,smoothstep(.25,.8,f)*b*o);}`, couleurU(c, op)), p, r, { dans: g, ombre: false }));
function rai(g, c, op, a, b, d, e) {
  const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...d, ...a, ...d, ...e], 3)); G.setAttribute('uv', new T.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0], 2));
  return anime(maille(G, nuancier('uniform vec3 c;uniform float o;void main(){float b=smoothstep(0.,.18,v.x)*smoothstep(1.,.82,v.x);gl_FragColor=vec4(c,b*pow(v.y,1.3)*smoothstep(1.,.93,v.y)*(.6+.6*n(vec2(v.x*9.+t*.08,v.y*1.2)))*o);}', couleurU(c, op)), [0, 0, 0], [0, 0, 0], { dans: g, ombre: false }));
}
const flaque = (g, c, op, l, h, p) => maille(new T.PlaneGeometry(l, h), nuancier('uniform vec3 c;uniform float o;void main(){vec2 q=v*2.-1.;float r=max(0.,1.-dot(q,q)),k=n(w.xy*vec2(1.6,15.)+n(w.xy*5.)*1.5);gl_FragColor=vec4(c,r*r*(.2+1.1*smoothstep(.35,.7,k))*o);}', couleurU(c, op)), p, [-PI / 2, 0, 0], { dans: g, ombre: false });
/* halos : plusieurs lueurs en un seul tracé. */
function halos(g, l, c, taille, op) { const s = lueur(c), m = new T.PointsMaterial({ map: s.material.map, color: c, size: taille * 1.6, transparent: true, opacity: op, blending: T.AdditiveBlending, depthWrite: false, fog: false }); const p = new T.Points(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(l.flat(), 3)), m); g.add(p); return p; }
const fils = (g, v, c, op) => { const l = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(v, 3)), new T.LineBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false })); g.add(l); return l; };
const tableaux = {}, dessin = (nom, l, h, f, rep) => { const c = tableaux[nom] || (tableaux[nom] = (() => { const c = document.createElement('canvas'); c.width = l; c.height = h; f(c.getContext('2d'), l, h, alea(nom.length + 3)); return c; })()), t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...rep); } return t; };
/* Galets de calade. */
const galets = rep => dessin('galets', 512, 512, (g, l, h, r) => {
  g.fillStyle = '#15151d'; g.fillRect(0, 0, l, h); const n = 9, p = l / n;
  for (let j = -1; j <= n; j++) for (let i = -1; i <= n; i++) { const a = alea(((i + n) % n) * 31 + ((j + n) % n) * 57 + 9), x = (i + .5 + (((j + n) % n) % 2) * .5) * p + (a() - .5) * 8, y = (j + .5) * p + (a() - .5) * 8, w = p * (.42 + a() * .07), k = p * (.38 + a() * .08), v = 105 + a() * 75 | 0; g.save(); g.translate(x, y); g.rotate((a() - .5) * .6); g.fillStyle = `rgb(${v},${v - 5},${v + 8})`; g.beginPath(); g.ellipse(0, 0, w, k, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(8,8,18,.42)'; g.beginPath(); g.ellipse(0, 0, w, k, 0, .3, 2.9); g.fill(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(0, 0, w * .72, k * .7, 0, 3.6, 5.2); g.stroke(); g.restore(); }
}, rep);
/* Planches veinées. */
const planches = rep => dessin('planches', 512, 512, (g, l, h, r) => { for (let i = 0; i < 6; i++) { const x = i * l / 6, v = 130 + r() * 60 | 0; g.fillStyle = `rgb(${v},${v - 8},${v - 16})`; g.fillRect(x, 0, l / 6, h); for (let k = 0; k < 26; k++) { let a = x + r() * l / 6, y = r() * h; g.strokeStyle = `rgba(12,8,14,${.1 + r() * .35})`; g.lineWidth = .8 + r() * 1.6; g.beginPath(); g.moveTo(a, y); for (let q = 0; q < 6; q++) { y += 12 + r() * 26; a += (r() - .5) * 4; g.lineTo(a, y); } g.stroke(); } g.fillStyle = 'rgba(5,4,10,.9)'; g.fillRect(x, 0, 4, h); } }, rep);
/* Voûte d'arêtes (croisee) ou berceau, arc doubleau, mur percé d'un arc, porte cintrée. */
function voute(l, p, h, croisee = 1, n = 18) {
  const G = new T.PlaneGeometry(2, 2, n, croisee ? n : 2), P = G.attributes.position;
  for (let i = 0; i < P.count; i++) { const u = Math.sin(P.getX(i) * PI / 2), w = croisee ? Math.sin(P.getY(i) * PI / 2) : P.getY(i); P.setXYZ(i, u * l / 2, h * Math.max(Math.sqrt(1 - u * u), croisee ? Math.sqrt(1 - w * w) : 0), w * p / 2); }
  G.computeVertexNormals(); return G;
}
const ellipse = (s, l, h, y = 0, n = 22) => { for (let i = 0; i <= n; i++) { const a = PI * i / n; s[i || !s.neuf ? 'lineTo' : 'moveTo'](Math.cos(a) * l, y + Math.sin(a) * h); } return s; };
function arc(l, h, ep, pr) { const s = new T.Shape(), n = 22; for (let i = 0; i <= n; i++) { const a = PI * i / n; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * l, Math.sin(a) * h); } for (let i = n; i >= 0; i--) { const a = PI * i / n; s.lineTo(Math.cos(a) * (l - ep), Math.sin(a) * (h - ep)); } return new T.ExtrudeGeometry(s, { depth: pr, bevelEnabled: false }).translate(0, 0, -pr / 2); }
function perce(l, h, trous, pr) { const s = new T.Shape(); s.moveTo(-l / 2, 0); s.lineTo(l / 2, 0); s.lineTo(l / 2, h); s.lineTo(-l / 2, h); for (const [x, y, a, b, c] of trous) { const t = new T.Path(); t.moveTo(x - a, y); for (let i = 0; i <= 18; i++) t.lineTo(x - Math.cos(PI * i / 18) * a, y + b + Math.sin(PI * i / 18) * c); t.lineTo(x + a, y); s.holes.push(t); } return new T.ExtrudeGeometry(s, { depth: pr, bevelEnabled: false }).translate(0, 0, -pr / 2); }
function cintre(l, h, pr) { const s = new T.Shape(); s.moveTo(-l, 0); s.lineTo(l, 0); s.lineTo(l, h); for (let i = 1; i <= 14; i++) s.lineTo(Math.cos(PI * i / 14) * l, h + Math.sin(PI * i / 14) * l); return new T.ExtrudeGeometry(s, { depth: pr, bevelEnabled: false }); }
/* Silhouette encapuchonnée, à fondre dans un lot. */
const CAPE = new T.LatheGeometry([[.29, .3], [.26, .55], [.18, .98], [.21, 1.22], [.235, 1.34], [.17, 1.44], [.07, 1.5]].map(p => new T.Vector2(...p)), 11);
function passant(L, x, z, ry, c, e = 1, sac = 0) {
  L.rep([x, 0, z], [0, ry, 0], e).a(CAPE, c, [0, 0, 0], [0, 0, 0], [1, 1, .66]); for (const s of [-1, 1]) L.a(cyl(.07, .055, .6, 7), 0x0c0b12, [s * .1, .3, s * .05]).a(boite(.1, .09, .25), 0x08070c, [s * .1, .045, s * .05 + .04]).a(cyl(.075, .055, .62, 7), c, [s * .255, 1.03, .04], [-.16, 0, s * .13]).a(boule(.05, 6), 0x6a4a3c, [s * .295, .7, .09]);
  L.a(boite(.05, .95, .03), 0x07060a, [.02, .82, .135], [-.05, 0, 0]).a(boule(.145, 10), c, [0, 1.6, -.01], [0, 0, 0], [1, 1.2, 1.1]).a(new T.ConeGeometry(.12, .24, 8), c, [0, 1.73, -.09], [-.75, 0, 0]).a(new T.TorusGeometry(.13, .04, 6, 12), c, [0, 1.475, .01], [PI / 2, 0, 0]).a(boule(.105, 8), 0x020206, [0, 1.585, .07], [0, 0, 0], [1, 1.25, 1]);
  if (sac) L.a(boite(.36, .44, .2), 0x5a4030, [0, 1.12, -.24], [.08, 0, 0]).a(cyl(.08, .08, .46, 8), 0x7a3a34, [0, 1.4, -.25], [0, 0, PI / 2]); L.rep();
}

/* ---------- Traboule ---------- */
function traboule() {
  const g = groupe(), pts = [], anim = [], W = 1.8, S = 2.3, H = 1.05, zs = [3.2, .2, -2.8, -5.8, -8.8];
  const st = encre(mat(0xffffff, { map: pierre([1, 1], { base: '#b9aea4', joints: 4, noir: .5, graine: 17 }), lisF: 0, side: T.DoubleSide })), en = encre(mat(0xffffff, { map: pierre([1, 1], { base: '#c4b8ac', noir: .55, graine: 23 }), lisF: 0, side: T.DoubleSide }));
  maille(boite(2 * W, .1, 12.4), encre(mat(0x8a8492, { map: galets([3, 10]), lisF: 0 }), { hach: .4 }), [0, -.05, -2.8], [0, 0, 0], { dans: g });
  const A = lot(st, { uv: 2.2, cont: .012, varie: .14 }), B = lot(en, { uv: 3 }), PIE = 0x978c86, ENL = 0x9a7468;
  for (const s of [-1, 1]) { B.a(boite(.2, 2.9, 12), ENL, [s * (W + .1), 1.95, -2.8]).a(boite(.2, 8, 3), 0x8f7f86, [s * (W + .1), 7.2, -4.3]); for (const [a, b] of [[3.2, 2.5], [.9, -.5], [-2.1, -3.5], [-5.1, -8.8]]) A.a(boite(.12, .62, a - b), PIE, [s * W, .31, (a + b) / 2]).a(boite(.17, .07, a - b), 0xb0a49a, [s * W, .65, (a + b) / 2]); }
  for (const i of [0, 1, 3]) { const z = (zs[i] + zs[i + 1]) / 2; B.a(voute(2 * W, 3, H), 0x857068, [0, S, z]); for (const s of [-1, 1]) A.a(new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({ length: 13 }, (_, k) => { const u = Math.sin((k / 6 - 1) * PI / 2); return new T.Vector3(u * W * .99, S - .02 + H * Math.sqrt(Math.max(0, 1 - u * u)), z + s * u * 1.49); })), 20, .06, 5), PIE); A.a(cyl(.16, .1, .12, 8), 0xc0ae98, [0, S + H - .06, z]); }
  for (const z of zs) { A.a(arc(W, H + .02, .2, .34), PIE, [0, S, z]); for (const s of [-1, 1]) A.a(boite(.18, S, .34), PIE, [s * (W - .07), S / 2, z]).a(boite(.28, .1, .44), 0xc8b8a0, [s * (W - .07), S - .02, z]); }
  /* puits de jour au milieu du passage */
  for (const z of [-2.72, -5.88]) B.a(perce(2 * W, 11, [[0, 0, W, S, H]], .16), 0x7c7688, [0, 0, z]);
  const F = lot(lum(0xffffff)), D = lot(encre(mat(0xffffff, { map: planches([1, 1]), lis: 0xffc890, lisF: .12 }), { hach: .5 }), { uv: 1.3, cont: .009 }), X = lot(mat(0xffffff, { lis: 0xffd8a0, lisF: .5 }), { cont: .006 });
  for (const [x, y, c] of [[-.75, 5, 0xffb860], [.75, 5, 0x141a30], [-.75, 7.6, 0x141a30], [.75, 7.6, 0x141a30]]) { F.a(boite(.62, 1.15, .02), c, [x, y, -5.78]); A.a(boite(.8, .08, .16), 0xb0a8b0, [x, y - .62, -5.74]); for (const s of [-1, 1]) D.a(boite(.3, 1.2, .05), 0x5a7a80, [x + s * .5, y, -5.74], [0, s * -.5, 0]); D.a(boite(.03, 1.15, .04), 0x40343a, [x, y, -5.76]); }
  B.a(boite(2 * W + .4, 5, .2), 0x6e5648, [0, 1.8, -8.98]).a(boite(2 * W + .4, 5, .2), ENL, [0, 1.8, 3.4]);
  const coul = [0x8a3038, 0x3a6a52, 0x3c5096, 0x8a6a34, 0x64447c, 0x2f6a78, 0x090a12], bases = {};
  const porte = (n, x, z, r) => {
    const e = n === 7 ? 1.12 : 1; for (const l of [A, D, X]) l.rep([x, 0, z], [0, r, 0], e);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) A.a(boite(i % 2 ? .17 : .22, .43, .12), n === 7 ? 0x9a94a0 : 0xc6b49c, [s * (i % 2 ? .65 : .675), .215 + i * .435, .04]);
    for (let i = 0; i < 9; i++) { const a = PI * (i + .5) / 9; A.a(boite(i === 4 ? .3 : .2, i === 4 ? .24 : .222, i === 4 ? .17 : .12), n === 7 ? 0x9a94a0 : 0xc6b49c, [Math.cos(a) * .665, 1.74 + Math.sin(a) * .665, .04], [0, 0, a]); }
    A.a(boite(1.5, .1, .3), n === 7 ? 0x5a5660 : 0xa89a8a, [0, .05, .1]);
    if (n === 7) { X.a(cintre(.56, 1.74, .05), coul[6], [0, 0, -.02]); }
    else {
      const c = new T.Color(coul[n - 1]), f = c.clone().multiplyScalar(.6), h = c.clone().multiplyScalar(1.35); D.a(cintre(.56, 1.74, .05), f, [0, 0, -.03]);
      if (n % 2) { for (const s of [-1, 1]) { D.a(boite(.42, .5, .05), h, [s * .27, .42, .04]).a(boite(.42, .72, .05), h, [s * .27, 1.18, .04]).a(boite(.26, .52, .04), c, [s * .27, 1.18, .07]); } D.a(boite(.05, 2.2, .06), c, [0, 1.12, .04]); }
      else { for (let i = 0; i < 5; i++) D.a(boite(.19, i === 0 || i === 4 ? 1.8 : 2.12 + (i === 2) * .12, .05), i % 2 ? c : h, [(i - 2) * .205, (i === 0 || i === 4 ? 1.8 : 2.12 + (i === 2) * .12) / 2 + .02, .03]); for (const y of [.42, 1.5]) X.a(boite(.86, .06, .02), 0x2a2630, [-.06, y, .07]).a(boite(.09, .13, .025), 0x2a2630, [-.46, y, .07]); }
      X.a(cyl(.05, .05, .02, 12), 0x8a6a34, [.36, 1.0, .09], [PI / 2, 0, 0]).a(boule(.034, 8), 0xd8b060, [.36, 1.0, .125]).a(new T.TorusGeometry(.07, .014, 6, 14), 0xc09a50, [n % 2 ? .13 : 0, 1.36, .115]).a(boule(.028, 7), 0xd8b060, [n % 2 ? .13 : 0, 1.44, .11]);
    }
    for (const l of [A, D, X]) l.rep(); const t = [1.3 * e, 2.3 * e, .16]; zone(pts, 'porte' + n, g, [x, 1.2 * e, z], r ? [t[2], t[1], t[0]] : t);
  };
  porte(1, -W, -1.3, PI / 2); porte(2, W, -1.3, -PI / 2); porte(3, -W, -4.3, PI / 2); porte(4, W, -4.3, -PI / 2); porte(5, -W, 1.7, PI / 2); porte(6, W, 1.7, -PI / 2); porte(7, 0, -8.86, 0);
  /* mur d'entrée : boîtes aux lettres, soupirail */
  for (let i = 0; i < 8; i++) { const x = -.95 + (i % 4) * .3, y = 1.2 + (i >> 2) * .36; X.a(boite(.27, .33, .14), [0x50586a, 0x5a5048, 0x465a58, 0x625a5e][(i * 3) % 4], [x, y, 3.2]).a(boite(.17, .03, .02), 0x05060a, [x, y + .08, 3.125]).a(boite(.12, .05, .012), i === 5 ? 0x3a3030 : 0xd8d0bc, [x, y - .03, 3.125]); } zone(pts, 'boites', g, [-.5, 1.38, 3.2], [1.3, .8, .2]);
  F.a(new T.PlaneGeometry(.6, .7), 0x3f62a8, [.85, 1.75, 3.27], [0, PI, 0]); for (let i = 0; i < 4; i++) X.a(cyl(.018, .018, .8, 6), 0x20222c, [.64 + i * .14, 1.75, 3.2]); for (const [y, h] of [[1.33, .12], [2.17, .12]]) A.a(boite(.9, h, .2), 0xc6b49c, [.85, y, 3.22]); for (const s of [-1, 1]) A.a(boite(.14, .75, .2), 0xb8a68e, [.85 + s * .38, 1.75, 3.22]); zone(pts, 'soupirail', g, [.85, 1.75, 3.2], [.9, .95, .2]);
  /* tuyaux et câbles */
  X.a(cyl(.035, .035, 8, 8), 0x5a3a34, [1.7, 4.5 + 2, -3.15]);
  /* lanternes de fer */
  [[1.5, 2.02, .2, 1], [-1.5, 2.02, -2.8, 1.1], [1.5, 2.02, -5.8, .75], [-1.5, 2.02, 2.95, .8]].forEach(([x, y, z, k], i) => {
    const s = Math.sign(x); X.a(boite(.24, .025, .025), 0x14141c, [x + s * .06, y + .3, z]).a(new T.ConeGeometry(.14, .12, 6), 0x1a1c28, [x, y + .19, z]).a(cyl(.06, .03, .05, 6), 0x1a1c28, [x, y - .15, z]); for (let q = 0; q < 6; q++) X.a(cyl(.008, .006, .28, 4), 0x14141c, [x + Math.cos(q * PI / 3) * .09, y, z + Math.sin(q * PI / 3) * .09]);
    F.a(cyl(.08, .055, .24, 6), i === 2 ? 0x804a20 : 0xe8a860, [x, y, z]); const h = lueur(0xffa850, 1.3 * k, .3, [x, y, z], g), p = point(g, 0xffb888, 6 * k, 6.5, [x * .62, y - .05, z]); anim.push(t => { const q = .88 + .12 * Math.sin(t * 9 + z) * Math.sin(t * 4.1 + i); h.material.opacity = .3 * q; p.intensity = 6 * k * q; });
  });
  for (const l of [A, B, D, X]) l.fin(g); F.fin(g, { ombre: false });
  maille(new T.PlaneGeometry(3.6, 3), lum(0x25407c), [0, 11, -4.3], [PI / 2, 0, 0], { dans: g, ombre: false });
  for (const [a, b] of [[-.5, .3], [.1, -.5]]) anim.push(rai(g, 0x5a86ff, .2, [-.4 + a, 9, -4.6 + b], [1.1 + a, 9, -4.2 + b], [.9 + a * 1.8, 0, -4.1 + b], [-1.1 + a, 0, -4.6 + b]).userData.maj);
  flaque(g, 0x4a78ff, .3, 2.6, 2.2, [-.1, .012, -4.3]); flaque(g, 0xff9a48, .1, 1.6, 2.6, [.6, .012, -.1]); flaque(g, 0xff9a48, .1, 1.6, 2, [-.8, .012, -2.4]);
  anim.push(nuee(g, 0x3a5ab0, .1, 3.4, 1.6, [0, .7, -6.4]).userData.maj);
  const l = lumieres(g, { f: .55, ciel: 0x6a6ab8, sol: 0x1a1018, clef: 3.4, cle: 0x7fa4ff, pos: [.7, 10.4, -3.7], cible: [-.1, 0, -4.4] }); l.angle = .3; l.penumbra = .3;
  const p = poudre(70, [3, 3, 11], { couleur: 0xffd8a0, taille: .022, op: .5 }); p.position.z = -3; g.add(p); anim.push(p);
  return { g, fond: 0x07060c, brume: .045, points: pts, maj: tous(anim), cam: { pos: [.25, 1.55, 2.5], vers: [-.05, 1.95, -6] }, explo: { pos: [0, 1.55, .2], lacet: 0, haut: [-.6, .6] }, perso: { pos: [.15, 0, -.6], rot: 0 }, monstre: { pos: [0, 0, -2.8] } };
}

/* ---------- Marché sous la colline ---------- */
const enseignes = () => dessin('enseignes', 1024, 512, (g, l, h) => {
  const mots = ['CRISTAUX', 'LAMES', 'REMÈDES', 'ON RACHÈTE', 'PEAUX & OS', 'CARTES', 'SANS TICKET', 'RIEN À CRÉDIT']; g.textAlign = 'center'; g.textBaseline = 'middle';
  const sig = [c => { c.moveTo(0, -46); c.lineTo(26, -8); c.lineTo(0, 46); c.lineTo(-26, -8); c.closePath(); c.moveTo(-26, -8); c.lineTo(26, -8); }, c => { c.moveTo(0, -50); c.lineTo(9, 18); c.lineTo(-9, 18); c.closePath(); c.moveTo(-26, 20); c.lineTo(26, 20); c.moveTo(0, 20); c.lineTo(0, 48); }, c => { c.moveTo(-9, -46); c.lineTo(-9, -16); c.lineTo(-30, 40); c.lineTo(30, 40); c.lineTo(9, -16); c.lineTo(9, -46); c.moveTo(-22, 16); c.lineTo(22, 16); }, c => { c.arc(0, 0, 38, 0, 7); c.moveTo(18, 0); c.arc(0, 0, 18, 0, 7); }, c => { for (let i = 0; i < 4; i++) { c.moveTo(-28 + i * 18, -40); c.quadraticCurveTo(-14 + i * 18, 0, -28 + i * 18, 42); } }, c => { c.rect(-30, -40, 42, 62); c.rect(-12, -22, 42, 62); }, c => { c.moveTo(-44, 0); c.quadraticCurveTo(0, -44, 44, 0); c.quadraticCurveTo(0, 44, -44, 0); c.moveTo(13, 0); c.arc(0, 0, 13, 0, 7); }, c => { c.moveTo(-30, 44); c.lineTo(-30, -8); c.arc(0, -8, 30, PI, 0); c.lineTo(30, 44); c.moveTo(-14, 44); c.lineTo(-14, -4); c.arc(0, -4, 14, PI, 0); c.lineTo(14, 44); }];
  for (let i = 0; i < 8; i++) { const x = i * 128; g.fillStyle = ['#8a1f2a', '#1c2c5e', '#16483a', '#8a5a18', '#3a2450', '#701a30', '#20222e', '#5a2a18'][i]; g.fillRect(x, 0, 128, h); g.strokeStyle = 'rgba(255,220,160,.55)'; g.lineWidth = 4; g.strokeRect(x + 10, 12, 108, h - 24); g.save(); g.translate(x + 64, 84); g.strokeStyle = '#ffe2b0'; g.lineWidth = 7; g.lineJoin = 'round'; g.beginPath(); sig[i](g); g.stroke(); g.restore(); g.fillStyle = '#ffe2b0'; g.font = '900 ' + Math.min(62, 330 / mots[i].length * 1.5 | 0) + 'px Georgia,serif'; g.save(); g.translate(x + 66, 324); g.rotate(-PI / 2); g.fillText(mots[i], 0, 0, 320); g.restore(); }
});
function marche() {
  const g = groupe(), anim = [], W = 3.5, S = 1.9, H = 2.9, r = alea(6);
  const st = encre(mat(0xffffff, { map: pierre([1, 1], { base: '#b4a8a4', joints: 4, noir: .6, graine: 31 }), lisF: 0, side: T.DoubleSide }));
  maille(boite(2 * W, .1, 24), encre(mat(0x80788a, { map: galets([5, 17]), lisF: 0 }), { hach: .4 }), [0, -.05, -7], [0, 0, 0], { dans: g });
  const A = lot(st, { uv: 2.6, cont: .016, varie: .12 }), B = lot(encre(mat(0xffffff, { map: planches([1, 1]), lis: 0xffb060, lisF: .3 }), { hach: .5 }), { uv: 1.4, cont: .012, varie: .2 }), X = lot(mat(0xffffff, { lis: 0xffc080, lisF: .7 }), { cont: .01, varie: .25 }), F = lot(lum(0xffffff)), J = lot(lum(0xffffff));
  const O = lot(encre(mat(0xffffff, { lis: 0xff9a50, lisF: 1 }), { hach: .5 }), { cont: .014, varie: .3 });
  A.a(voute(2 * W, 24, H, 0, 20), 0x70606a, [0, S, -7]); for (const s of [-1, 1]) A.a(boite(.2, S + .1, 24), 0x8a7a78, [s * (W + .1), S / 2, -7]);
  for (let i = 0; i < 7; i++) { const z = 1.4 - i * 2.9; A.a(arc(W, H, .3, .5), 0x9c8a82, [0, S, z]); for (const s of [-1, 1]) A.a(boite(.42, S, .5), 0x9c8a82, [s * (W - .2), S / 2, z]).a(boite(.54, .14, .62), 0xb8a498, [s * (W - .2), S, z]); }
  const raye = dessin('raye', 128, 64, (c) => { for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#e8dcc8' : '#8a8484'; c.fillRect(i * 32, 0, 32, 64); } c.fillStyle = 'rgba(10,6,12,.5)'; c.fillRect(0, 56, 128, 8); }, [1, 1]), Y = lot(encre(mat(0xffffff, { map: raye, side: T.DoubleSide, lis: 0xffb060, lisF: .4 }), { hach: .5 }), { cont: .008 }), Z = lot(encre(mat(0xffffff, { map: enseignes(), side: T.DoubleSide, lisF: 0, lueur: 0x2a1408 }), { hach: .3 }));
  const lanH = [], lanF = [], tis = [0xc03a44, 0x3a66b0, 0xc88a30, 0x3a8a66, 0x7a50a0, 0xb0562a], mana = [0x4a8aff, 0x7a5aff, 0x4ad8c0, 0xff5a4a];
  const etals = []; for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
    const z = -.35 - i * 2.35 - (s > 0 ? .7 : 0), x = s * (2.22 - i * .06), ry = -s * (PI / 2 - .32), c = tis[(i * 2 + (s > 0 ? 3 : 0)) % 6], R = [B, X, F, Y, Z, J]; R.forEach(l => l.rep([x, 0, z], [0, ry, 0])); etals.push([x, z]);
    B.a(boite(1.7, .78, .6), 0x7a5a48, [0, .39, 0]).a(boite(1.86, .07, .76), 0xb08a68, [0, .82, .02]); Y.a(boite(1.5, .46, .02), c, [0, .56, .33]);
    for (const q of [-.86, .86]) B.a(boite(.07, 2.35, .07), 0x4a3630, [q, 1.17, .32]).a(boite(.07, 2.6, .07), 0x4a3630, [q, 1.3, -.42]); B.a(boite(1.8, .06, .06), 0x4a3630, [0, 2.3, .32]).a(boite(1.8, .05, .3), 0x6a4e40, [0, 1.55, -.4]).a(boite(1.8, 2.3, .04), 0x35272a, [0, 1.15, -.56]);
    Y.a(new T.PlaneGeometry(2.05, 1.25), c, [0, 2.5, .1], [-PI / 2 + .42, 0, 0]); for (let q = 0; q < 7; q++) Y.a(new T.CircleGeometry(.147, 8, PI, PI), q % 2 ? 0xe8dcc8 : c, [-.88 + q * .293, 2.25, .672], [0, 0, 0], [1, 1.2, 1], { uv: [.3, .3, .45, .5] });
    const type = (i * 2 + (s > 0)) % 4;
    for (let q = 0; q < 7; q++) { const a = -.72 + q * .24, m = mana[(i + q) % 3]; if (type === 0) { X.a(new T.ConeGeometry(.055, .2 + r() * .16, 5), m, [a, .95, .05 + r() * .2], [(r() - .5) * .5, 0, (r() - .5) * .5]); F.a(new T.ConeGeometry(.03, .3, 4), m, [a + .05, .97, -.08]); } else if (type === 1) { X.a(cyl(.04, .055, .17, 7), m, [a, .94, .1 + (q % 2) * .14]).a(cyl(.016, .016, .07, 6), 0xc8a870, [a, 1.05, .1 + (q % 2) * .14]); } else if (type === 2) { X.a(boite(.045, .75, .015), 0xa8b4cc, [a, 1.35, -.2], [-.3, 0, .06]).a(boite(.15, .03, .04), 0xb08a40, [a, 1.0, -.09], [-.3, 0, .06]); } else X.a(boule(.07 + r() * .04, 7), [0xc86a3a, 0xd8c890, 0x8a9a4a][q % 3], [a, .92, .12 + (q % 2) * .13]); X.a(cyl(.045, .045, .15 + r() * .1, 7), [0x6a4a3a, 0x3a5a6a, 0x8a6a3a][q % 3], [a, 1.66, -.38]); }
    if (type < 2) lanF.push(new T.Vector3(x - s * .1, 1.0, z).toArray());
    Z.a(new T.PlaneGeometry(.4, 1.5, 1, 1), 0xffffff, [-s * 1.02, 1.95, .42], [0, s * .9, 0], 1, { uv: [((i * 2 + (s > 0)) % 8) / 8, 0, ((i * 2 + (s > 0)) % 8 + 1) / 8, 1] });
    const lx = -.2, L = new T.Vector3(lx, 1.98, .28).applyEuler(new T.Euler(0, ry, 0)).add(new T.Vector3(x, 0, z)); F.a(boule(.085, 9), 0xffc070, [lx, 1.98, .28], [0, 0, 0], [1, 1.25, 1]); X.a(cyl(.05, .05, .03, 8), 0x201418, [lx, 2.09, .28]); lanH.push(L.toArray()); R.forEach(l => l.rep());
  }
  /* badauds en capuche */
  for (const [x, z, a, c, e, s] of [[-1.1, -3.7, 3.6, 0x1a1626, 1, 1], [1.16, -5.2, -2.1, 0x2a1820, 1.04], [.55, -7.6, .3, 0x161a2a, .97], [-.75, -8.8, 2.9, 0x22141e, 1.08, 1], [-.25, -11.2, .1, 0x141420, 1], [.95, -10.4, -1.9, 0x1c1624, .95], [-1.25, -6.6, 1.3, 0x2a1c1a, .9]]) passant(O, x, z, a, c, e, s);
  /* guirlandes de lanternes */
  const cord = []; for (let i = 0; i < 6; i++) { const z = -1.6 - i * 2.4, k = 5; let av = null; for (let j = 0; j <= k; j++) { const u = j / k * 2 - 1, p = [u * 2.7, 3.55 - .55 * (1 - u * u) + (i % 2) * .15, z + u * .5]; if (av) cord.push(...av, ...p); av = p; if (j && j < k) { const c = [0xff8a4a, 0xffb85a, 0xff6a4a][(i + j) % 3], e = .13 + r() * .06; F.a(boule(e, 9), c, [p[0], p[1] - .22, p[2]], [0, 0, 0], [1, 1.18, 1]); X.a(cyl(e * .5, e * .5, .04, 8), 0x201418, [p[0], p[1] - .22 + e * 1.2, p[2]]); lanH.push([p[0], p[1] - .22, p[2]]); } } } fils(g, cord, 0x0a0608, 1);
  /* grande lanterne du fond */
  const gl = dessin('grosse', 512, 512, (c) => { const d = c.createRadialGradient(256, 256, 30, 256, 256, 256); d.addColorStop(0, '#ffe0a0'); d.addColorStop(.55, '#ff9a48'); d.addColorStop(1, '#c03a20'); c.fillStyle = d; c.beginPath(); c.arc(256, 256, 250, 0, 7); c.fill(); c.strokeStyle = 'rgba(90,20,10,.5)'; c.lineWidth = 3; for (let i = -5; i < 6; i++) { c.beginPath(); c.ellipse(256, 256, Math.abs(i) * 48 + 1, 250, 0, 0, 7); c.stroke(); } c.strokeStyle = '#4a1010'; c.lineWidth = 20; for (const [a, b] of [[104, 0], [58, 0]]) { c.beginPath(); c.moveTo(256 - a, 366); c.lineTo(256 - a, 256); c.arc(256, 256, a, PI, 0); c.lineTo(256 + a, 366); c.stroke(); } c.fillStyle = '#4a1010'; c.fillRect(130, 356, 252, 20); });
  const gr = maille(new T.CircleGeometry(1.35, 40), lum(0xffffff, { map: gl, transparent: true, fog: false }), [0, 2.75, -15], [0, 0, 0], { dans: g, ombre: false }); const hg = lueur(0xff8a40, 7.5, .5, [0, 2.75, -15.2], g); anim.push(t => { hg.material.opacity = .48 + .05 * Math.sin(t * 1.7); gr.rotation.z = Math.sin(t * .5) * .03; });
  A.a(boite(2 * W, 6, .2), 0x4a3a40, [0, 3, -17]); X.a(boite(.05, 2, .05), 0x201418, [0, 5, -15]);
  for (const l of [A, B, X, Y, Z, O]) l.fin(g); F.fin(g, { ombre: false });
  const h1 = halos(g, lanH, 0xff9a4a, .95, .5); halos(g, lanF, 0x4a7aff, 1.4, .4); anim.push(t => { h1.material.opacity = .46 + .05 * Math.sin(t * 5) * Math.sin(t * 2.3); });
  for (const [z, f] of [[1.2, 7], [-5.4, 20], [-10.6, 24]]) point(g, 0xff9448, f, 9, [0, 2.75, z]); point(g, 0x5a7aff, 5, 5, [-1.6, 1.2, -3]);
  flaque(g, 0xff8a40, .32, 1.5, 11, [0, .012, -9]); anim.push(nuee(g, 0xff8a50, .16, 7, 3, [0, 1.3, -8.4]).userData.maj, nuee(g, 0xc06a90, .14, 6, 2.4, [0, 1, -4.6]).userData.maj);
  lumieres(g, { f: .8, ciel: 0x8a6ac0, sol: 0x2a1420, cle: 0xffc890, clef: .8, pos: [.6, 4.3, 3.4], cible: [0, 0, -4] }); const p = poudre(90, [6, 5, 16], { couleur: 0xffb868, taille: .035, op: .7, vit: [.05, .14, 0] }); p.position.z = -6; g.add(p); anim.push(p);
  return { g, fond: 0x0e070d, brume: .045, points: [], maj: tous(anim), cam: { pos: [.15, 1.65, 3.2], vers: [0, 2.35, -7] }, perso: { pos: [.2, 0, .3], rot: 0 }, monstre: { pos: [0, 0, -2] } };
}

/* ---------- Atelier de tissage ---------- */
function atelier() {
  const g = groupe(), anim = [], r = alea(77), H = 5.3, FZ = -9;
  const bo = encre(mat(0xffffff, { map: planches([1, 1]), lis: 0x9a86ff, lisF: .55 }), { hach: .5 }), mu = encre(mat(0xffffff, { map: pierre([1, 1], { base: '#b0a8b8', noir: .7, graine: 41 }), lisF: 0 }));
  maille(boite(9, .1, 15), encre(mat(0x6e5a5e, { map: planches([3, 3]), lisF: 0 }), { hach: .4 }), [0, -.05, -2.5], [0, 0, 0], { dans: g });
  const M = lot(mu, { uv: 3 }), B = lot(bo, { uv: 1.2, cont: .014, varie: .2 }), X = lot(mat(0xffffff, { lis: 0xb8a0ff, lisF: .7 }), { cont: .008 }), F = lot(lum(0xffffff));
  const fen = [-2.6, -1.3, 0, 1.3, 2.6], lf = .46; M.a(perce(9, H, fen.map(x => [x, .95, lf, 3, lf]), .4), 0x4c4464, [0, 0, FZ]); for (const s of [-1, 1]) M.a(boite(.2, H, 15), 0x443c56, [s * 4.4, H / 2, -2.5]);
  /* ville nocturne derrière les vitres */
  const ciel = dessin('nuitlyon', 512, 512, (c, l, h, r) => { const d = c.createLinearGradient(0, 0, 0, h); d.addColorStop(0, '#2c2470'); d.addColorStop(.55, '#7a68e0'); d.addColorStop(.8, '#c0acff'); c.fillStyle = d; c.fillRect(0, 0, l, h); c.fillStyle = '#f4eeff'; c.beginPath(); c.arc(300, 130, 38, 0, 7); c.fill(); c.fillStyle = 'rgba(40,30,100,.55)'; for (let i = 0; i < 9; i++) { c.beginPath(); c.ellipse(r() * l, 90 + r() * 200, 60 + r() * 90, 7 + r() * 9, 0, 0, 7); c.fill(); } for (const [y, f] of [[340, '#4a3c98'], [400, '#1c1644']]) { c.fillStyle = f; let x = 0; while (x < l) { const w = 26 + r() * 40, k = r() * 46; c.fillRect(x, y + k, w + 1, h); c.beginPath(); c.moveTo(x - 4, y + k); c.lineTo(x + w / 2, y + k - 18); c.lineTo(x + w + 4, y + k); c.fill(); c.fillRect(x + w * .7, y + k - 30, 7, 30); x += w; } } });
  maille(new T.PlaneGeometry(9, 5), lum(0xffffff, { map: ciel, fog: false }), [0, 2.7, FZ - 1], [0, 0, 0], { dans: g, ombre: false });
  for (const x of fen) { for (const y of [1.7, 2.45, 3.2, 3.95]) X.a(boite(2 * lf, .045, .07), 0x120e1c, [x, y, FZ]); X.a(boite(.045, 3.5, .07), 0x120e1c, [x, 2.7, FZ]); X.a(boite(1.1, .1, .55), 0x4a4060, [x, .92, FZ + .1]); } lueur(0x8a76ff, 9, .24, [0, 2.9, FZ + .3], g);
  /* faisceaux des fenêtres */
  fen.forEach((x, i) => { const d = (x ? x * .25 : 0) + .5; anim.push(rai(g, 0x8f7cff, .24, [x - lf, 4.3, FZ + .2], [x + lf, 4.3, FZ + .2], [x + d + .7, 0, FZ + 6.5], [x + d - .7, 0, FZ + 6.5]).userData.maj); });
  /* plafond à la française */
  M.a(boite(9, .1, 15), 0x4a3c4c, [0, H + .05, -2.5]); for (let i = 0; i < 5; i++) B.a(boite(9, .36, .34), 0x5a4240, [0, H - .3, 2 - i * 2.7]); for (let i = 0; i < 13; i++) B.a(boite(.14, .16, 14.6), 0x523c3c, [-4.2 + i * .7, H - .08, -2.5]);
  /* métiers Jacquard */
  const cord = [], soie = [], SO = [0xc02a44, 0xd8a040, 0x3a58c0, 0xb03a80];
  [[-2.35, -1.1, .16], [2.35, -1.7, -.16], [-2.3, -4.6, .1], [2.3, -5.1, -.1]].forEach(([x, z, ry], k) => {
    for (const l of [B, X, F]) l.rep([x, 0, z], [0, ry, 0]); const m = matrice([x, 0, z], [0, ry, 0], 1), pt = (a, b, c) => V.set(a, b, c).applyMatrix4(m).toArray();
    for (const a of [-.95, .95]) { for (const c of [-1, 1]) B.a(boite(.17, 3.7, .17), 0x8a6250, [a, 1.85, c]); for (const y of [.75, 2.5, 3.65]) B.a(boite(.12, .15, 2.1), 0x7a5648, [a, y, 0]); B.a(boite(.1, .1, 1.3), 0x7a5648, [a, 3.1, .5], [.9, 0, 0]); }
    for (const [y, c] of [[3.65, 1], [3.65, -1], [2.5, -1], [.35, 1]]) B.a(boite(2, .15, .15), 0x8a6250, [0, y, c]); B.a(boite(1.5, .5, .7), 0x5c4038, [0, 4.0, 0]).a(boite(1.7, .06, .9), 0x8a6250, [0, 4.28, 0]).a(boite(1.7, .3, .1), 0x9a705a, [0, 1.32, .35]).a(boite(1.8, .1, .4), 0x8a6250, [0, .5, 1.45]);
    X.a(cyl(.15, .15, 1.75, 14), SO[k], [0, .85, .95], [0, 0, PI / 2]).a(cyl(.19, .19, 1.75, 14), 0xc8bcd8, [0, .95, -.95], [0, 0, PI / 2]); X.a(boite(1.6, .012, 1), SO[k], [0, 1.02, .5]);
    for (let q = 0; q < 5; q++) F.a(boite(1.5, .006, .035), [0xffc070, 0xff6070, 0x8aa0ff, 0xff90c0][k], [0, 1.03, .2 + q * .16]);
    /* cartons perforés */ const s = -Math.sign(x); for (let q = 0; q < 9; q++) { X.a(boite(.012, .19, .62), 0xd8c8a8, [s * (.92 + .05 * (q % 2)), 3.95 - q * .2, .1], [0, 0, (q % 2 ? 1 : -1) * .28]); }
    for (let q = 0; q < 34; q++) { const a = -.8 + q * 1.6 / 33; cord.push(...pt(a * .55, 3.75, 0), ...pt(a, 1.1, .02 + (q % 3) * .06)); soie.push(...pt(a, 1.06, .3), ...pt(a, 1.1, -.95)); }
  }); for (const l of [B, X, F]) l.rep();
  fils(g, cord, 0xcfc0ff, .4); fils(g, soie, 0xe8dcff, .5);
  /* toile : tous les fils convergent vers le fond */
  const t0 = [0, 4.75, -7.6], v = [], n = 74; for (let i = 0; i < n; i++) { const a = i / n * PI * 2, s = Math.cos(a), R = 3 + r() * 1.3, f = [s * R, i % 3 ? 4.6 + r() * .5 : 3.6, -3.5 + Math.sin(a) * 4.2]; let av = t0; for (let j = 1; j <= 6; j++) { const u = j / 6, p = [t0[0] + (f[0] - t0[0]) * u, t0[1] + (f[1] - t0[1]) * u - Math.sin(u * PI) * (.25 + (i % 5) * .13), t0[2] + (f[2] - t0[2]) * u]; v.push(...av, ...p); av = p; } }
  const f = fils(g, v, 0xc8b8ff, .34); anim.push(t => { f.position.y = Math.sin(t * .7) * .02; f.material.opacity = .32 + .06 * Math.sin(t * 1.1); });
  const pend = []; for (let i = 0; i < 22; i++) { const x = (r() - .5) * 7, z = -8 + r() * 8.5, y = 1.6 + r() * 2.4; if (Math.abs(x) < 1.1 && z > -4) continue; pend.push(x, H - .4, z, x + (r() - .5) * .2, y, z); } fils(g, pend, 0xe0d4ff, .3); lueur(0xb8a4ff, 3.4, .38, t0, g);
  point(g, 0x8a6aff, 20, 13, [0, 3.2, -7]); point(g, 0x9a7aff, 6, 8, [0, 3.8, -2]); for (const [x, y, z] of [[1.22, 2.05, -2.72], [-1.25, 2.1, -3.65]]) { F.a(cyl(.05, .04, .13, 7), 0xffb868, [x, y, z]); X.a(new T.ConeGeometry(.09, .08, 7), 0x2a2030, [x, y + .11, z]).a(cyl(.06, .06, .04, 7), 0x8a6a34, [x, y - .08, z]); lueur(0xff9a50, 1.1, .45, [x, y, z], g); } point(g, 0xff9a58, 6, 4.5, [.95, 2, -2.4]);
  for (const l of [M, B, X]) l.fin(g); F.fin(g, { ombre: false }); anim.push(nuee(g, 0x6a58c8, .16, 8, 2.6, [0, 1, -6.8]).userData.maj); flaque(g, 0x8a78ff, .22, 3, 7, [.4, .012, -4]);
  lumieres(g, { f: .8, ciel: 0x7a66d0, sol: 0x140c1c, cle: 0xd0c0ff, clef: .9, pos: [1.2, 4.7, 4.4], cible: [0, .6, -3.5] }); const p = poudre(110, [7, 5, 12], { couleur: 0xd0c0ff, taille: .03, op: .6, vit: [.04, -.05, 0] }); p.position.z = -4; g.add(p); anim.push(p);
  return { g, fond: 0x090614, brume: .035, points: [], maj: tous(anim), cam: { pos: [0, 1.55, 4.2], vers: [0, 2.35, -5] }, perso: { pos: [.1, 0, .9], rot: 0 }, monstre: { pos: [0, 0, -2.6] } };
}

/* ---------- Fourvière ---------- */
function fourviere() {
  const g = groupe(), anim = [], R = 0xff2f45, pl = encre(mat(0xffffff, { map: pierre([1, 1], { base: '#c8c0cc', joints: 5, noir: .4, graine: 8 }), lis: R, lisF: .4 }), { pas: 6 });
  maille(boite(26, .2, 34), encre(mat(0x74687c, { map: pierre([6, 8], { joints: 4, noir: .6 }), lisF: 0 }), { hach: .5 }), [0, -.1, -9], [0, 0, 0], { dans: g });
  const A = lot(pl, { uv: 3, cont: .03, varie: .08 }), F = lot(lum(0xffffff)), O = lot(mat(0xffffff, { lis: 0xffe0a0, lisF: 1, lueur: 0x6a3a08 }), { cont: .02 }), Z = -20, BL = 0xd0c4d0, OM = 0x8a7a92;
  for (let i = 0; i < 9; i++) A.a(boite(9.4 - i * .3, .2, .6), i % 2 ? BL : 0xb0a4b4, [0, .1 + i * .2, Z + 5.4 - i * .42]);
  A.rep([0, 1.8, Z]); F.rep([0, 1.8, Z]); A.a(boite(6.4, 6, 9), OM, [0, 3, -4.8]).a(boite(5.6, 1.2, 8), OM, [0, 6.6, -5]);
  /* portique, galerie, fronton */
  A.a(perce(6.6, 4.2, [[-2, 0, .72, 2.3, .72], [0, 0, .82, 2.5, .82], [2, 0, .72, 2.3, .72]], .7), BL, [0, 0, .6]); for (const x of [-3, -1.02, 1.02, 3]) A.a(cyl(.17, .2, 2.7, 10), 0xe8dce4, [x, 1.5, 1.15]).a(boite(.5, .3, .5), BL, [x, .15, 1.15]).a(boite(.52, .26, .5), BL, [x, 2.95, 1.12]);
  A.a(boite(6.9, .34, 1.3), 0xe0d4dc, [0, 4.25, .7]); A.a(perce(6.2, 1.9, [-2.4, -1.44, -.48, .48, 1.44, 2.4].map(x => [x, .2, .32, .85, .32]), .4), BL, [0, 4.4, .5]); A.a(boite(6.7, .28, 1), 0xe0d4dc, [0, 6.4, .55]);
  const fr = new T.Shape(); fr.moveTo(-3.3, 0); fr.lineTo(3.3, 0); fr.lineTo(0, 1.75); const fi = new T.Shape(); fi.moveTo(-2.6, .18); fi.lineTo(2.6, .18); fi.lineTo(0, 1.45); A.a(new T.ExtrudeGeometry(fr, { depth: .7, bevelEnabled: false }), 0xe0d4dc, [0, 6.54, .1]); A.a(new T.ExtrudeGeometry(fi, { depth: .06, bevelEnabled: false }), 0x6a5a70, [0, 6.54, .82]);
  for (const [x, h] of [[-1.5, .42], [-1, .6], [-.5, .8], [0, 1.02], [.5, .8], [1, .6], [1.5, .42]]) A.a(cyl(.07, .15, h, 6), 0xf0e4ec, [x, 6.74 + h / 2, .92]).a(boule(.09, 6), 0xf0e4ec, [x, 6.78 + h, .92]);
  F.a(boite(6, 3.2, .05), 0x1c0508, [0, 1.6, .1]).a(boite(5.8, 1.3, .05), 0x2a0608, [0, 5.2, .2]); for (const [x, l, h] of [[-2, .5, 2.4], [0, .62, 2.8], [2, .5, 2.4]]) F.a(cintre(l / 2 + .14, h - .5, .03), 0x8a3410, [x, 0, .14]); 
  /* quatre tours crénelées */
  for (const [x, z, h] of [[-4.15, .2, 9.6], [4.15, .2, 9.6], [-4.0, -9, 10.6], [4.0, -9, 10.6]]) {
    A.rep([x, 0, Z + z], [0, PI / 8, 0]); A.a(cyl(1.0, 1.14, h, 8), z > 0 ? BL : OM, [0, h / 2, 0]).a(cyl(1.3, 1.3, 1.9, 8), BL, [0, .95, 0]); for (const y of [2.2, 4.6, 6.9]) A.a(cyl(1.13, 1.13, .16, 8), 0xe8dce4, [0, y, 0]); A.a(cyl(1.3, .98, .55, 8), 0xe0d4dc, [0, h + .05, 0]).a(cyl(1.3, 1.3, .34, 8), 0xe8dce4, [0, h + .48, 0]); for (let i = 0; i < 8; i++) { const a = i * PI / 4; A.a(boite(.42, .5, .2), 0xe8dce4, [Math.sin(a + PI / 8) * 1.14, h + .86, Math.cos(a + PI / 8) * 1.14], [0, a + PI / 8, 0]); }
    if (z > 0) for (const y of [3.4, 5.8, 8.2]) F.rep([x, y, Z + z + 1.02]).a(cintre(.13, .7, .02), 0x120308, [0, -.4, 0]).rep();
  } A.rep();
  /* saint Michel doré au faîte */
  O.rep([0, 10.05, Z + .6]).a(cyl(.1, .26, .9, 7), 0xf0b040, [0, .45, 0]).a(boule(.13, 8), 0xffc860, [0, 1.02, 0]).a(cyl(.02, .02, 1.7, 5), 0xffd880, [.36, .9, .1], [0, 0, -.12]); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) O.a(new T.ConeGeometry(.09, .95 - i * .12, 4), 0xf0b040, [s * (.32 + i * .07), .95 - i * .12, -.1], [0, 0, -s * (.6 + i * .28)], [1, 1, .4]); O.rep(); lueur(0xffb040, 2.4, .4, [0, 10.8, Z + 1], g);
  /* balustrades et réverbères */
  for (const s of [-1, 1]) { A.a(boite(.34, .16, 19), 0xb8acbc, [s * 4.1, 1.0, -5.6]).a(boite(.4, .16, 19), 0x9a8ea2, [s * 4.1, .08, -5.6]); for (let i = 0; i < 24; i++) A.a(cyl(.07, .11, .78, 6), 0xb0a4b4, [s * 4.1, .54, 3.4 - i * .8]); for (let i = 0; i < 4; i++) { const z = 1 - i * 4.6; A.a(boite(.55, 1.35, .55), 0xc0b4c4, [s * 4.1, .67, z]).a(cyl(.045, .07, 2.6, 7), 0x2a2030, [s * 4.1, 2.6, z]).a(new T.ConeGeometry(.2, .2, 6), 0x2a2030, [s * 4.1, 4.2, z]); F.a(cyl(.13, .09, .28, 6), i % 2 ? 0x2a1418 : 0xffb060, [s * 4.1, 3.97, z]); } }
  halos(g, [-1, 1].flatMap(s => [0, 2].map(i => [s * 4.1, 3.97, 1 - i * 4.6])), 0xff9a50, 1.7, .5);
  A.fin(g); O.fin(g); F.fin(g, { ombre: false });
  /* ciel déchiré : direction (azimut, élévation) */
  const ciel = maille(new T.SphereGeometry(70, 32, 18), nuancier(`
  float ax(float e){return .035*sin(e*9.+.6)+.05*(n(vec2(e*13.,2.))-.5)+.022*(n(vec2(e*47.,5.))-.5);}
  float la(float e,float x){float k=clamp((e-.2)/.42,0.,1.);return .105*pow(max(sin(k*3.1416),0.),.75)*(.5+.75*n(vec2(e*17.,8.))+.4*n(vec2(e*53.,x>0.?3.:6.)))+.003*step(.2,e)*step(e,.9);}
  void main(){vec3 d=normalize(w);vec2 p=vec2(atan(d.x,-d.z),asin(d.y));float e=p.y,x=p.x-ax(e),l=la(e,x),dd=abs(x)-l;vec2 q=vec2(x*1.2,e-.5);float r=length(q),a=atan(q.y,q.x);
  float nu=fbm(vec2(a*1.5+r*3.-t*.03,r*7.-t*.05)+fbm(p*6.+t*.02)*1.3),pr=exp(-max(dd,0.)*6.5)*smoothstep(1.,.5,e);
  float val=nu*(.07+pr*1.05)+pr*.12;val=floor(val*6.)/6.+smoothstep(.75,1.,fract(val*6.))/6.;
  vec3 col=mix(vec3(.012,.003,.012),vec3(.62,.035,.06),clamp(val,0.,1.));col+=vec3(1.,.16,.1)*pow(clamp(val-.55,0.,1.),2.)*1.6;
  float ve=abs(p.x-.16*sin(e*7.)-(e-.5)*.7-(n(vec2(e*31.,1.))-.5)*.09),v2=abs(p.x+.1*sin(e*8.+2.)+(e-.45)*.9-(n(vec2(e*29.,4.))-.5)*.08);
  col+=vec3(1.,.2,.14)*(exp(-ve*620.)+exp(-v2*700.))*smoothstep(.3,.1,abs(e-.48))*(.1+.9*n(vec2(t*1.3,e*9.)));
  float de=1.-smoothstep(-.004,.002,dd);vec2 s=vec2(x*8.+t*.04,e*7.-t*.06);vec3 in_=mix(vec3(.004,0.,.01),vec3(.42,.01,.05),pow(fbm(s),2.)*smoothstep(-.05,0.,dd)*2.6)+vec3(1.,.6,.5)*step(.997,h(floor(p*600.)));
  col=mix(col,in_,de);float bo=exp(-abs(dd)*150.);col+=vec3(1.5,.2,.17)*bo*(.75+.35*sin(t*2.+e*30.))+vec3(1.,.8,.7)*exp(-abs(dd)*800.);
  col*=smoothstep(-.12,.1,e)*.75+.25;gl_FragColor=vec4(col,1.);}`, {}, { side: T.BackSide, transparent: false, blending: T.NormalBlending }), [0, 0, 0], [0, 0, 0], { dans: g, ombre: false }); ciel.renderOrder = -1; ciel.frustumCulled = false; anim.push(t => { ciel.material.uniforms.t.value = t; });
  const l = point(g, R, 90, 46, [0, 15, -13]); point(g, 0xff6a30, 7, 8, [0, 3.6, Z + 3]); point(g, 0xff9a50, 7, 7, [-3.4, 3.6, 1]); anim.push(t => { l.intensity = 80 + 25 * Math.sin(t * 2) * Math.sin(t * .7); });
  anim.push(nuee(g, 0xff3a48, .16, 18, 4, [0, 1.4, -12]).userData.maj); flaque(g, 0xff4a48, .3, 3, 15, [0, .02, -6.5]);
  lumieres(g, { f: .55, ciel: 0x5a4a8a, sol: 0x1a0610, cle: 0xc8bcff, clef: 2.2, pos: [-4.5, 9, 4], cible: [0, 1.5, -9] }); const p = poudre(200, [12, 11, 20], { couleur: 0xff6a50, taille: .055, op: .85, vit: [.2, .5, 0] }); p.position.z = -7; g.add(p); anim.push(p);
  return { g, fond: 0x14040a, brume: .014, points: [], maj: tous(anim), cam: { pos: [.3, 1.6, 5], vers: [0, 6.1, -10] }, perso: { pos: [.4, 0, 1.6], rot: 0 }, monstre: { pos: [0, 0, -3.4] } };
}

/* ---------- Le vide du Système ---------- */
const fenetres = () => dessin('fenetres', 1024, 1024, (g, l, h, r) => {
  for (let i = 0; i < 4; i++) { g.save(); g.translate((i % 2) * 512, (i >> 1) * 512); g.fillStyle = 'rgba(16,44,130,.55)'; g.fillRect(14, 14, 484, 484); const d = g.createLinearGradient(0, 14, 0, 498); d.addColorStop(0, 'rgba(90,150,255,.5)'); d.addColorStop(.3, 'rgba(30,70,190,.12)'); d.addColorStop(1, 'rgba(10,30,110,.3)'); g.fillStyle = d; g.fillRect(14, 14, 484, 484); g.strokeStyle = 'rgba(120,175,255,.8)'; g.lineWidth = 3; g.strokeRect(14, 14, 484, 484); g.strokeStyle = '#d8e8ff'; g.lineWidth = 9; for (const [x, y, a, b] of [[12, 12, 1, 1], [500, 12, -1, 1], [12, 500, 1, -1], [500, 500, -1, -1]]) { g.beginPath(); g.moveTo(x + a * 60, y); g.lineTo(x, y); g.lineTo(x, y + b * 60); g.stroke(); }
    g.fillStyle = 'rgba(200,222,255,.9)'; g.fillRect(150, 44, 212, 14); g.fillStyle = 'rgba(140,185,255,.6)'; g.fillRect(60, 84, 392, 3);
    if (i === 0) for (let y = 120; y < 460; y += 34) { let x = 60; while (x < 400) { const w = 14 + r() * 70; g.fillStyle = `rgba(170,205,255,${.3 + r() * .5})`; g.fillRect(x, y, w, 12); x += w + 12; } }
    if (i === 1) for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(170,205,255,.7)'; g.fillRect(60, 124 + k * 56, 70, 14); g.strokeStyle = 'rgba(150,190,255,.7)'; g.lineWidth = 2; g.strokeRect(160, 120 + k * 56, 290, 22); g.fillRect(164, 124 + k * 56, 60 + r() * 210, 14); }
    if (i === 2) { g.strokeStyle = 'rgba(180,210,255,.8)'; g.lineWidth = 3; g.beginPath(); for (let k = 0; k < 6; k++) { const a = k * PI / 3 - PI / 2; g[k ? 'lineTo' : 'moveTo'](256 + Math.cos(a) * 140, 280 + Math.sin(a) * 140); } g.closePath(); g.stroke(); g.fillStyle = 'rgba(120,170,255,.45)'; g.beginPath(); for (let k = 0; k < 6; k++) { const a = k * PI / 3 - PI / 2, q = 50 + r() * 85; g[k ? 'lineTo' : 'moveTo'](256 + Math.cos(a) * q, 280 + Math.sin(a) * q); } g.closePath(); g.fill(); g.stroke(); }
    if (i === 3) { g.strokeStyle = 'rgba(200,222,255,.85)'; g.lineWidth = 8; g.beginPath(); g.arc(256, 285, 118, 0, 7); g.stroke(); g.fillStyle = '#e4eeff'; g.fillRect(247, 215, 18, 92); g.fillRect(247, 326, 18, 20); } g.restore(); }
});
function vide() {
  const g = groupe(), anim = [], r = alea(9), B = 0x3f74ff;
  const sol = maille(new T.PlaneGeometry(60, 60), nuancier(`float li(float x,float e){float a=abs(fract(x-.5)-.5),k=fwidth(x);return (1.-smoothstep(k*.6,k*1.7+e,a))*clamp(1.-k*2.5,0.,1.);}
  void main(){vec2 p=vec2(w.x,-w.y-4.);vec2 q=p-vec2(0.,-5.);float r=length(q),gr=max(li(p.x,.004),li(p.y,.004)),pu=exp(-pow(fract(r*.09-t*.12)*7.,2.))*step(1.,r),an=li(r/2.6,.004)*step(r,14.);
  float fo=exp(-r*.13),re=exp(-pow(p.x*(.75+.18*n(vec2(p.y*7.,t*.7))),2.))*smoothstep(3.5,-4.,p.y)*(.5+.5*n(vec2(p.x*2.,p.y*9.-t*.4)));
  vec3 c=vec3(.001,.002,.008)+vec3(.04,.12,.6)*(gr*.4*fo+an*.9*fo+pu*fo*.35*(1.+gr*3.))+vec3(.12,.27,.9)*re*.3*fo;gl_FragColor=vec4(c,1.);}`, {}, { transparent: false, blending: T.NormalBlending, extensions: {} }), [0, 0, -4], [-PI / 2, 0, 0], { dans: g, ombre: false }); anime(sol); anim.push(sol);
  /* cadran du Système */
  const cad = dessin('cadran', 1024, 1024, (c) => { c.translate(512, 512); c.lineCap = 'butt'; const an = (r, w, a) => { c.strokeStyle = `rgba(150,195,255,${a})`; c.lineWidth = w; c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); }; an(500, 3, .7); an(478, 10, .35); an(396, 3, .8); for (let i = 0; i < 120; i++) { c.save(); c.rotate(i * PI / 60); c.fillStyle = `rgba(190,215,255,${i % 5 ? .4 : .95})`; c.fillRect(-2 - !(i % 5) * 2, -(i % 10 ? i % 5 ? 440 : 450 : 468), i % 5 ? 3 : 7, i % 10 ? i % 5 ? 14 : 26 : 50); c.restore(); } });
  const c2 = dessin('cadran2', 1024, 1024, (c, l, h, r) => { c.translate(512, 512); for (const [q, w, n, a] of [[470, 26, 7, .5], [410, 5, 3, .9], [360, 50, 12, .28], [300, 4, 1, .9]]) for (let i = 0; i < n; i++) { const d = i / n * PI * 2 + r() * .3; c.strokeStyle = `rgba(130,180,255,${a})`; c.lineWidth = w; c.beginPath(); c.arc(0, 0, q, d, d + PI * 2 / n * (n === 1 ? .93 : .45 + r() * .4)); c.stroke(); } });
  const an = [[cad, 6.4, .05, .85], [c2, 4.7, -.09, .8], [c2, 7.6, .025, .22]].map(([m, s, v, o]) => [maille(new T.PlaneGeometry(s, s), lum(0x6f9cff, { map: m, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false, fog: false }), [0, 3.1, -9 - s * .1], [0, 0, 0], { dans: g, ombre: false }), v]);
  const oeil = anime(maille(new T.PlaneGeometry(3.2, 3.2), nuancier('void main(){vec2 p=v*2.-1.;float r=length(p),a=atan(p.y,p.x),f=.5+.5*sin(a*46.+fbm(vec2(a*3.,r*5.-t*.3))*8.),k=smoothstep(.34,.4,r)*smoothstep(.92,.45,r);float b=exp(-pow((r-.38)*34.,2.));gl_FragColor=vec4(vec3(.14,.34,1.)*k*(.25+f*.6)+vec3(.65,.82,1.)*b*1.1,1.);}'), [0, 3.1, -9.2], [0, 0, 0], { dans: g, ombre: false })); anim.push(oeil, t => an.forEach(([m, v]) => { m.rotation.z = t * v; })); lueur(B, 11, .3, [0, 3.1, -9.8], g);
  /* fenêtres suspendues, en deux murs qui se resserrent */
  const mf = lum(0x9fbcff, { map: fenetres(), transparent: true, opacity: .62, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending }), gs = [0, 1, 2].map(() => groupe([0, 0, 0], [0, 0, 0], g)), ls = gs.map(() => lot(mf));
  for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, j = i >> 1, z = -1.2 - j * .95, x = s * .289 * (4 - z) * (.74 + r() * .2), y = 1.7 + (4 - z) * [-.03, .2, .04, .27, .13, -.06][(j + (s > 0) * 3) % 6], e = .75 + r() * .5 + j * .05, k = (i * 5 + (i >> 2)) % 7 % 3; ls[i % 3].a(new T.PlaneGeometry(e, e * (.62 + r() * .5)), new T.Color().setScalar(.55 + r() * .5), [x, y, z], [0, -s * (.25 + r() * .3), 0], 1, { uv: [(k % 2) / 2, k < 2 ? .5 : 0, (k % 2) / 2 + .5, k < 2 ? 1 : .5] }); } ls.forEach((l, i) => { l.fin(gs[i], { ombre: false }); anim.push(t => { gs[i].position.y = Math.sin(t * .4 + i * 2.1) * .09; }); });
  /* stèles noires aux arêtes vives */
  const N = lot(mat(0xffffff, { lis: B, lisF: .5 })), ar = []; for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, h = 2.2 + r() * 5.5, l = .35 + r() * .5, x = s * (3 + r() * 1.7 + (i >> 1) * .15), z = -2.5 - (i >> 1) * 2.1, G = boite(l, h, l); N.a(G, 0x070b1c, [x, h / 2, z], [0, r(), 0]); const e = new T.EdgesGeometry(G).applyMatrix4(matrice([x, h / 2, z], [0, 0, 0], 1)).attributes.position; ar.push(...e.array); } N.fin(g); fils(g, ar, 0x5f8cff, .55);
  const pl = []; for (let i = 0; i < 40; i++) { const a = r() * 6.3, d = 4 + r() * 7, x = Math.cos(a) * d, z = -5 + Math.sin(a) * d; if (z > 1) continue; pl.push(x, 0, z, x, 9, z); } fils(g, pl, 0x2f58d0, .35);
  lumieres(g, { f: .8, ciel: 0x5a7ad8, clef: 1.7, cle: 0xc8d8ff, pos: [2.5, 6, 5] }); point(g, B, 26, 14, [0, 2.6, -4]);
  const p = poudre(170, [9, 7, 14], { couleur: 0x7fa4ff, taille: .04, vit: [0, .3, 0] }); p.position.z = -5; g.add(p); anim.push(p);
  return { g, fond: 0x02040d, brume: .04, points: [], maj: tous(anim), cam: { pos: [0, 1.6, 4], vers: [0, 2.5, -7] }, perso: { pos: [0, 0, .8], rot: 0 }, monstre: { pos: [0, 0, -2] } };
}

/* ---------- Carte de France ---------- */
let carte = null;
export const poserCarte = d => { carte = d; };
function france() {
  const g = groupe(), anim = [], k = .01, cx = 291, cy = 278, plan = groupe([0, 0, 0], [-PI / 2, 0, 0], g), r = alea(3), pol = [], cen = [], lig = []; let loz = null, bl = [360, 404];
  const ar = q => { let s = 0; for (let i = 0, n = q.length; i < n; i++) { const a = q[i], b = q[(i + 1) % n]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s / 2); };
  for (const [id, polys] of Object.entries(carte || {})) for (const p of polys) { const q = [], co = id === '2A' || id === '2B' ? 52 : 0, cy2 = co * .6; for (let i = 0; i < p.length; i += 2) { const d = q[q.length - 1]; if (!d || Math.hypot(p[i] - co - d[0], p[i + 1] - cy2 - d[1]) > (id === '48' ? .8 : 1.1)) q.push([p[i] - co, p[i + 1] - cy2]); } if (q.length > 3 && ar(q) > 12) pol.push([id, q]); }
  const forme = (q, e = 1) => { const s = new T.Shape(); q.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo']((bl[0] + (x - bl[0]) * e - cx) * k, (cy - bl[1] - (y - bl[1]) * e) * k)); return s; };
  /* départements : plaques de roche disjointes au-dessus d'un sol en fusion */
  const D = lot(encre(mat(0xffffff, { lis: 0xff4050, lisF: .35 }), { pas: 14, hach: .6 })), F = lot(nuancier(`uniform vec2 z;void main(){float d=distance(w.xy,z),f=fbm(w.xy*1.3+t*.05),b=.12+.75*smoothstep(.42,.72,f)+.4*exp(-pow((fract(d*.22-t*.09)-.5)*9.,2.));vec3 c=mix(vec3(.55,.75,1.4)*1.1,vec3(1.35,.13,.1)*b,smoothstep(.3,.75,d));gl_FragColor=vec4(c,1.);}`, { z: { value: new T.Vector2((bl[0] - cx) * k, (cy - bl[1]) * k) } }, { transparent: false, blending: T.NormalBlending, depthWrite: true })), c = new T.Color();
  for (const [id, q] of pol) {
    F.a(new T.ShapeGeometry(forme(q)), 0xffffff, [0, 0, .015]); if (id === '48') { loz = q; continue; }
    const mx = q.reduce((a, b) => a + b[0], 0) / q.length, my = q.reduce((a, b) => a + b[1], 0) / q.length, X = (mx - cx) * k, Y = (cy - my) * k, d = Math.hypot(mx - bl[0], my - bl[1]), f = .4 + r() * .6, h = .07 + r() * .24 + (d > 60 && r() < .2 ? .2 : 0); { const s = forme(q).getPoints(); s.forEach((a, i) => { const b = s[(i + 1) % s.length]; lig.push(a.x, a.y, h + .025, b.x, b.y, h + .025); }); } if (ar(q) > 900) cen.push([X, Y, h, d]);
    c.setRGB(.21 * f * f + .006, .006 * f, .013 * f); D.a(new T.ExtrudeGeometry(forme(q), { depth: h, bevelEnabled: true, bevelSegments: 1, bevelThickness: .02, bevelSize: .01, bevelOffset: -.016 }), c);
  }
  D.fin(plan); fils(plan, lig, 0xff3038, .5); anim.push(anime(F.fin(plan, { ombre: false })));
  /* mer : lignes de côte gravées */
  const mer = dessin('mer', 1024, 1024, (x, l) => {
    x.fillStyle = '#000'; x.fillRect(0, 0, l, l); x.setTransform(1.1, 0, 0, 1.1, l / 2 - cx * 1.1, l / 2 - cy * 1.1); x.lineJoin = 'round'; const tr = (w, s) => { x.lineWidth = w; x.strokeStyle = s; for (const [, q] of pol) { x.beginPath(); q.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a, b)); x.closePath(); x.stroke(); } };
    [[170, 24], [128, 40], [92, 62], [62, 92], [38, 130], [20, 180]].forEach(([w, v]) => { tr(w, `rgb(${v},${v * .13 | 0},${v * .17 | 0})`); tr(w - 2.6, `rgb(${v * .2 | 0},${v * .03 | 0},${v * .05 | 0})`); });
  }); maille(new T.PlaneGeometry(1024 / 1.1 * k, 1024 / 1.1 * k), new T.MeshBasicMaterial({ map: mer, blending: T.AdditiveBlending, transparent: true, depthWrite: false, fog: false }), [0, 0, 0], [0, 0, 0], { dans: plan, ombre: false });
  /* colonnes des portails */
  const cl = lot(nuancier('void main(){float a=smoothstep(0.,.5,v.x)*smoothstep(1.,.5,v.x);gl_FragColor=vec4(mix(vec3(1.,.09,.07),vec3(1.,.6,.45),pow(a,6.)*(1.-v.y)),a*pow(1.-v.y,1.6)*.4);}')), pied = []; cen.filter(q => q[3] > 55).forEach(([x, y, h], i) => { if (i % 3) return; const H = .5 + r() * 1.1; for (const a of [0, PI / 2]) cl.a(new T.PlaneGeometry(.09, H), 0xffffff, [x, y, h + H / 2], [PI / 2, a, 0]); pied.push([x, y, h + .06]); }); cl.fin(plan, { ombre: false }); const hp = halos(plan, pied, 0xff3a30, .26, .5); anim.push(t => { hp.material.opacity = .4 + .15 * Math.sin(t * 1.9); });
  if (loz) {
    const e = 1.55, h = .7, zx = (bl[0] - cx) * k, zy = (cy - bl[1]) * k, s = forme(loz, e), m = new T.ShaderMaterial({ vertexShader: 'varying vec3 w,no;void main(){w=position;no=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 w,no;void main(){float y=w.z/${h.toFixed(2)};vec3 c=no.z>.5?vec3(.52,.6,.72):mix(vec3(.02,.05,.2),vec3(.2,.36,.85),pow(clamp(y,0.,1.),1.6))*(.55+.45*step(.1,no.x));gl_FragColor=vec4(c,1.);}` });
    maille(new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }), m, [0, 0, 0], [0, 0, 0], { dans: plan }); const pts = s.getPoints(), v = [], P = [], U = [], hh = 7; pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]; v.push(a.x, a.y, h + .004, b.x, b.y, h + .004); P.push(a.x, a.y, h, b.x, b.y, h, b.x, b.y, h + hh, a.x, a.y, h, b.x, b.y, h + hh, a.x, a.y, h + hh); U.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1); }); fils(plan, v, 0xffffff, 1);
    const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(P, 3)); G.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); anim.push(anime(maille(G, nuancier('void main(){float k=pow(1.-v.y,2.2);gl_FragColor=vec4(vec3(.42,.62,1.),k*.05*(.8+.4*n(vec2(w.x*20.,w.z*2.-t*.8))));}'), [0, 0, 0], [0, 0, 0], { dans: plan, ombre: false })));
    const fx = lot(nuancier('void main(){float a=pow(smoothstep(0.,.5,v.x)*smoothstep(1.,.5,v.x),3.);gl_FragColor=vec4(vec3(.8,.9,1.),a*pow(1.-v.y,.9)*.7);}')); for (const a of [0, PI / 2]) fx.a(new T.PlaneGeometry(.12, 9), 0xffffff, [zx, zy, h + 4.5], [PI / 2, a, 0]); fx.fin(plan, { ombre: false });
    anim.push(anime(maille(new T.PlaneGeometry(9, 9), nuancier('void main(){float r=length(v*2.-1.)*4.5;float o=0.;for(int i=0;i<3;i++){float f=fract(t*.07+float(i)/3.),R=.35+f*3.4;o+=exp(-pow((r-R)*42.,2.))*(1.-f)*(1.-f);}gl_FragColor=vec4(vec3(.5,.68,1.),o*.14+exp(-r*4.)*.1);}', {}, { depthTest: false }), [zx, zy, .34], [0, 0, 0], { dans: plan, ombre: false })));
    const pm = poudre(26, [.5, 3.4, .5], { couleur: 0xdfeaff, taille: .045, vit: [0, .4, 0], op: .9 }); pm.position.set(zx, h, -zy); g.add(pm); anim.push(pm); point(g, 0x9fc0ff, 7, 2.6, [zx, 1.1, -zy]);
  }
  anim.push(nuee(g, 0xff2a38, .06, 13, 9, [0, .55, 0], [-PI / 2, 0, 0], 4).userData.maj);
  lumieres(g, { f: .7, ciel: 0xb07a90, sol: 0x100408, clef: 1.7, cle: 0xffb0a8, pos: [-6, 6.5, -3.5], cible: [0, 0, 0] }); const p = poudre(130, [8, 6, 8], { couleur: 0xff6a50, taille: .05, op: .75, vit: [.06, .2, 0] }); g.add(p); anim.push(p, t => { plan.rotation.z = Math.sin(t * .13) * .035; });
  const an = 57 * PI / 180, d = 11.4; return { g, fond: 0x060206, brume: .012, points: [], maj: tous(anim), cam: { pos: [0, Math.sin(an) * d, Math.cos(an) * d], vers: [0, 0, 0] }, perso: { pos: [0, 0, 2], rot: 0 }, monstre: { pos: [0, 0, 1] } };
}

export const COLLINE = { traboule, marche, atelier, fourviere, vide, france };
