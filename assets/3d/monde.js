/* Scène 3D unique, derrière le texte. Lecture, fouille, combat, objet en main. */
import { T, lueur, groupe, poudre, lum, maille } from './outils.js';
import { VILLE } from './decors-ville.js';
import { COLLINE, poserCarte } from './decors-colline.js';
import { humain, PERSOS } from './personnages.js';
import { CREATURES } from './creatures.js';
import { OBJETS } from './objets.js';

const DECORS = { ...VILLE, ...COLLINE };
let rd, cv, L = 1, H = 1, rt, flou, compo, plein, camQ, qualite = 2, ok = false;
const cam = new T.PerspectiveCamera(60, 1, .05, 140);
let D = null, sc = null, nomDecor = '', mode = 'lecture', acteurs = [], creature = null, tenu = null, obj = null;
const pos = new T.Vector3(), vers = new T.Vector3(), posC = new T.Vector3(), versC = new T.Vector3();
const HAUT = { rampant: 2.05, releve: 2.1, sonneur: 3.7, canuse: 2.9, controleur: 2.9 }; let haut = 2.4;
let clair = null;
let plan = 'normal', dec = 0, decC = .2, lacet = 0, tang = 0, vL = 0, vT = 0, sec = 0, voile = 1, voileC = 0, eclat = 0, rouge = 0, coeur = 0, gris = 0, grisC = 0, eclatC = new T.Color(1, 1, 1);
let cbPoint = null, effets = [];
const horl = { t: 0, p: performance.now() }; let der = 0, lents = 0, vues = 0;

const VERT = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
function passes() {
  camQ = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); plein = new T.Mesh(new T.PlaneGeometry(2, 2)); plein.frustumCulled = false;
  flou = new T.ShaderMaterial({ uniforms: { m: { value: null }, d: { value: new T.Vector2() }, s: { value: 0 } }, vertexShader: VERT, depthTest: false, fragmentShader: 'uniform sampler2D m;uniform vec2 d;uniform float s;varying vec2 u;vec3 e(vec2 p){vec3 c=min(texture2D(m,p).rgb,vec3(4.));if(s>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.55,1.1,l);}return c;}void main(){vec3 c=e(u)*.227;c+=(e(u+d*1.385)+e(u-d*1.385))*.316;c+=(e(u+d*3.231)+e(u-d*3.231))*.07;gl_FragColor=vec4(c,1.);}' });
  compo = new T.ShaderMaterial({ uniforms: { m: { value: null }, b: { value: null }, t: { value: 0 }, v: { value: 0 }, bl: { value: 1 }, ec: { value: new T.Vector4() }, ro: { value: 0 }, gr: { value: 0 }, ab: { value: 0 } }, vertexShader: VERT, depthTest: false, fragmentShader: `uniform sampler2D m,b;uniform float t,v,bl,ro,gr,ab;uniform vec4 ec;varying vec2 u;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  void main(){vec2 q=u-.5;vec2 o=q*(ab+.0022);vec3 c=vec3(texture2D(m,u+o).r,texture2D(m,u).g,texture2D(m,u-o).b);c+=texture2D(b,u).rgb*bl*1.15;
  c=c*1.28/(1.+c*.42);float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.14-gr);float r=dot(q,q);c*=1.-smoothstep(.12,.62,r)*.72;c+=vec3(.5,.0,.03)*ro*smoothstep(.06,.5,r);c=mix(c,ec.rgb,ec.a);c*=1.-v;
  c=pow(max(c,0.),vec3(1./2.2));c+=(h(u*vec2(913.,517.)+fract(t))-.5)*.035;gl_FragColor=vec4(c,1.);}` });
}
function cibles() {
  [rt?.a, rt?.b, rt?.c].forEach(x => x && x.dispose());
  const w = Math.max(2, Math.floor(L * rd.getPixelRatio())), h = Math.max(2, Math.floor(H * rd.getPixelRatio())), o = { type: T.HalfFloatType };
  rt = { a: new T.WebGLRenderTarget(w, h, { ...o, samples: qualite === 2 ? 4 : qualite === 1 ? 2 : 0 }), b: new T.WebGLRenderTarget(w >> 2 || 1, h >> 2 || 1, o), c: new T.WebGLRenderTarget(w >> 2 || 1, h >> 2 || 1, o) };
}
function taille() {
  L = cv.clientWidth || innerWidth; H = cv.clientHeight || innerHeight; rd.setPixelRatio(Math.min(devicePixelRatio || 1, [1, 1.3, 1.9][qualite])); rd.setSize(L, H, false); cam.aspect = L / H; cam.fov = cam.aspect < .8 ? 64 : 50; cam.updateProjectionMatrix(); cibles();
}

function liberer(o) { o.traverse(x => { if (x.geometry) x.geometry.dispose(); if (x.material) [].concat(x.material).forEach(m => { for (const k of ['map']) if (m[k] && m[k].isCanvasTexture) m[k].dispose(); m.dispose(); }); if (x.shadow && x.shadow.map) x.shadow.map.dispose(); }); }

function bâtir(nom) {
  if (D) { sc.remove(D.g); liberer(D.g); }
  acteurs.forEach(a => liberer(a.g)); acteurs = []; if (creature) { liberer(creature); creature = null; } tenu = null; effets = [];
  sc = new T.Scene(); D = DECORS[nom](); nomDecor = nom; sc.add(D.g); sc.background = new T.Color(D.fond); sc.fog = new T.FogExp2(D.fond, D.brume);
  clair = new T.PointLight(0xe4ebff, 0, 4.5, 1.2); clair.position.set(D.perso.pos[0] - .7, 2, D.perso.pos[2] + 1.7); sc.add(clair); rd.shadowMap.needsUpdate = true; lacet = D.explo ? D.explo.lacet : 0; tang = 0; cadrer(true);
}
function cadrer(net) {
  if (!D) return; const c = D.cam; posC.set(...c.pos); versC.set(...c.vers);
  if (mode === 'fouille' && D.explo) posC.set(...D.explo.pos);
  else if (mode === 'combat' || creature) { const m = D.monstre.pos, g = haut - 2.4; posC.set(m[0] + .25, 1.55 + Math.min(0, g * .3), m[2] + 5.9 + g * 1.5); versC.set(m[0], 1.45 + g * (g > 0 ? .38 : .7), m[2]); }
  else if (acteurs.length) { const p = D.perso.pos, k = Math.max(...acteurs.map(a => PERSOS[a.nom].taille || 1)), n = (acteurs.length > 1 ? 3.1 : 2.35) + Math.max(0, k - 1.05) * 5; posC.set(p[0] + .1, 1.55, p[2] + n); versC.set(p[0], 1.34 * Math.min(1.12, Math.max(.7, k)), p[2]); }
  if (plan === 'proche') posC.lerp(versC, .3); if (plan === 'loin') posC.lerp(versC, -.25); if (plan === 'haut') { posC.y += 2.2; } if (plan === 'sol') { posC.y = .4; }
  if (net) { pos.copy(posC); vers.copy(versC); }
}

function rendre(t, dt) {
  const s = obj ? obj.sc : sc; if (!s) return; const lerp = 1 - Math.exp(-dt * 3.2);
  dec += (decC - dec) * lerp; voile += (voileC - voile) * (1 - Math.exp(-dt * 6)); eclat *= Math.exp(-dt * 4.5); rouge *= Math.exp(-dt * 2.6); sec *= Math.exp(-dt * 6); gris += (grisC - gris) * lerp;
  if (obj) {
    obj.g.userData.maj?.(t, dt); obj.poudre.userData.maj(t); obj.vx *= Math.exp(-dt * 4); obj.vy *= Math.exp(-dt * 4);
    if (!obj.tenu) tourner(obj.vx * dt, obj.vy * dt); obj.z += (obj.zc - obj.z) * (1 - Math.exp(-dt * 9)); cam.position.set(0, 0, obj.z); cam.lookAt(0, 0, 0);
  } else {
    D.maj(t, dt); acteurs.forEach(a => { a.g.userData.maj(t); a.k += (1 - a.k) * (1 - Math.exp(-dt * 5)); a.g.position.set(a.x + (1 - a.k) * a.dx, 0, a.z); }); if (creature) creature.userData.maj(t, dt);
    if (tenu) { tenu.k += (1 - tenu.k) * lerp; tenu.g.rotation.y = t * .7; tenu.g.position.y = tenu.y + Math.sin(t * 1.3) * .03; tenu.g.scale.setScalar(tenu.e * tenu.k); tenu.g.userData.maj?.(t, dt); }
    effets = effets.filter(e => e(dt));
    if (mode === 'fouille') { vL *= Math.exp(-dt * 5); vT *= Math.exp(-dt * 5); if (!geste) { lacet += vL * dt; tang += vT * dt; } const [a, b] = D.explo.haut; tang = Math.max(a, Math.min(b, tang)); pos.lerp(posC, lerp); cam.position.copy(pos); cam.position.y += Math.sin(t * 1.1) * .008; cam.rotation.set(tang, lacet, 0, 'YXZ'); }
    else { pos.lerp(posC, lerp * .7); vers.lerp(versC, lerp * .7); cam.position.set(pos.x + Math.sin(t * .23) * .1, pos.y + Math.sin(t * .31) * .045, pos.z + Math.sin(t * .17) * .08); cam.lookAt(vers); }
    if (sec > .001) { cam.position.x += (Math.random() - .5) * sec * .3; cam.position.y += (Math.random() - .5) * sec * .3; cam.rotation.z += (Math.random() - .5) * sec * .06; }
  }
  cam.setViewOffset(L, H, 0, dec * H, L, H);
  rd.setRenderTarget(rt.a); rd.render(s, cam);
  const q = (m, c) => { plein.material = m; rd.setRenderTarget(c); rd.render(plein, camQ); };
  if (qualite) { flou.uniforms.m.value = rt.a.texture; flou.uniforms.s.value = 1; flou.uniforms.d.value.set(1.6 / rt.b.width, 0); q(flou, rt.b); flou.uniforms.s.value = 0; for (const [a, b, x, y] of [[rt.b, rt.c, 0, 1.6], [rt.c, rt.b, 2.6, 0], [rt.b, rt.c, 0, 2.6]]) { flou.uniforms.m.value = a.texture; flou.uniforms.d.value.set(x / a.width, y / a.height); q(flou, b); } }
  const u = compo.uniforms; u.m.value = rt.a.texture; u.b.value = rt.c.texture; u.bl.value = qualite ? 1 : 0; u.t.value = t; u.v.value = voile; u.ec.value.set(eclatC.r, eclatC.g, eclatC.b, Math.min(.9, eclat)); u.ro.value = rouge + (coeur ? .35 * Math.pow(Math.max(0, Math.sin(t * coeur)), 6) : 0); u.gr.value = gris; u.ab.value = sec * .02; q(compo, null);
}
function boucle() {
  requestAnimationFrame(boucle); if (document.hidden) return; const n = performance.now(), pas = mode === 'lecture' && !obj ? 32 : 15; if (n - der < pas - 1) return; const ecart = n - der; der = n;
  const t0 = performance.now(), dt = Math.min(.06, (t0 - horl.p) / 1000); horl.p = t0; horl.t += dt; rendre(horl.t, dt);
  /* qualité automatique : on baisse d'un cran si l'appareil peine durablement */
  if (++vues > 40 && qualite && !fixe) { lents += ecart > (pas === 32 ? 60 : 38) || performance.now() - t0 > 30 ? 1 : -.5; lents = Math.max(0, lents); if (lents > 30) { qualite--; lents = 0; vues = 0; taille(); try { localStorage.setItem('zb-q', qualite); } catch (e) { } } }
}

/* ---------- Gestes ---------- */
let geste = null; const doigts = new Map(); let fixe = false;
const vis = new T.Raycaster(), axeY = new T.Vector3(0, 1, 0), axeX = new T.Vector3(1, 0, 0);
function tourner(dx, dy) { obj.p.rotateOnWorldAxis(axeY, dx); obj.p.rotateOnWorldAxis(axeX, dy); }
const viser = e => { const r = cv.getBoundingClientRect(); cam.updateMatrixWorld(); vis.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), cam); };
function ecouter() {
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture?.(e.pointerId); doigts.set(e.pointerId, e); if (doigts.size === 2) { const [a, b] = [...doigts.values()]; geste = { pince: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), z: obj?.zc }; } else geste = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: e.timeStamp, d: 0 }; if (obj) obj.tenu = true; });
  cv.addEventListener('pointermove', e => {
    if (!doigts.has(e.pointerId)) return; doigts.set(e.pointerId, e);
    if (geste?.pince) { if (doigts.size === 2 && obj) { const [a, b] = [...doigts.values()]; obj.zc = Math.max(obj.min, Math.min(obj.max, geste.z * geste.pince / Math.max(20, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)))); } return; }
    if (!geste) return; const dx = e.clientX - geste.x, dy = e.clientY - geste.y; geste.x = e.clientX; geste.y = e.clientY; geste.d += Math.abs(dx) + Math.abs(dy);
    if (obj) { const k = .0085 * Math.min(1, obj.z / 4.5); tourner(dx * k, dy * k); obj.vx = dx * k * 45; obj.vy = dy * k * 45; }
    else if (mode === 'fouille') { const k = 2.1 / Math.max(L, 420) * 1.3; lacet += dx * k; tang += dy * k; vL = dx * k * 40; vT = dy * k * 40; }
  });
  const fin = e => {
    const g = geste; doigts.delete(e.pointerId); if (doigts.size) { geste = null; return; } geste = null; if (obj) obj.tenu = false;
    if (!g || g.pince || g.d > 12 || e.timeStamp - g.t > 500 || e.type === 'pointercancel') return;
    if (obj) { viser(e); let d0 = 0; /* un détail en relief ne doit pas masquer la pièce mobile juste derrière */
      for (const h of vis.intersectObject(obj.g, true)) { let x = h.object; if (x.userData.contour || x.isSprite) continue; d0 = d0 || h.distance; if (h.distance > d0 + .3) break; while (x && !x.userData.action) x = x.parent; if (x) { x.userData.action(); break; } } }
    else if (mode === 'fouille') { viser(e); const h = vis.intersectObjects(D.points, false)[0]; cbPoint?.(h ? h.object.userData.point : null, e.clientX, e.clientY); }
  };
  cv.addEventListener('pointerup', fin); cv.addEventListener('pointercancel', fin);
  cv.addEventListener('wheel', e => { if (obj) { obj.zc = Math.max(obj.min, Math.min(obj.max, obj.zc * (1 + e.deltaY * .001))); e.preventDefault(); } }, { passive: false });
}

/* ordres reçus pendant un changement de décor : rejoués une fois le décor en place */
let attendu = '', ordres = [];
const quand = f => { if (attendu && attendu !== nomDecor) ordres.push(f); else f(); };
const attendre = ms => new Promise(r => setTimeout(r, ms));
function taillade(p, couleur, e = 1) {
  const g = new T.Mesh(new T.RingGeometry(.95 * e, 1.15 * e, 40, 1, 0, 2.3), new T.MeshBasicMaterial({ color: couleur, transparent: true, blending: T.AdditiveBlending, side: T.DoubleSide, depthTest: false, fog: false, toneMapped: false })); g.position.copy(p); g.rotation.z = Math.random() * 6; sc.add(g); let v = 0;
  effets.push(dt => { v += dt * 3.6; g.rotation.z += dt * 9; g.scale.setScalar(.7 + v * .6); g.material.opacity = Math.max(0, 1 - v); if (v >= 1) { sc.remove(g); g.geometry.dispose(); g.material.dispose(); return false; } return true; });
}
function gerbe(p, couleur, n = 26, f = 3) {
  const l = Array.from({ length: n }, () => { const s = lueur(couleur, .1 + Math.random() * .16, 1, [p.x, p.y, p.z], sc); return { s, v: new T.Vector3(Math.random() - .5, Math.random() * .9, Math.random() - .5).multiplyScalar(f * (.5 + Math.random())) }; }); let v = 0;
  effets.push(dt => { v += dt * 1.3; l.forEach(o => { o.v.y -= dt * 3; o.s.position.addScaledVector(o.v, dt); o.s.material.opacity = Math.max(0, 1 - v); }); if (v >= 1) { l.forEach(o => { sc.remove(o.s); o.s.material.dispose(); }); return false; } return true; });
}

export const Monde = {
  get actif() { return ok; },
  async init(canvas) {
    cv = canvas;
    try { rd = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); } catch (e) { return false; }
    let q = null; try { q = localStorage.getItem('zb-q'); } catch (e) { } if (q !== null) qualite = Math.max(0, Math.min(2, +q));
    rd.shadowMap.enabled = true; rd.shadowMap.type = T.PCFShadowMap; rd.shadowMap.autoUpdate = false; rd.toneMapping = T.NoToneMapping;
    passes(); taille(); ecouter(); addEventListener('resize', taille); try { poserCarte(await (await fetch('assets/vendor/france.json')).json()); } catch (e) { }
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); }); canvas.addEventListener('webglcontextrestored', () => { taille(); if (nomDecor) bâtir(nomDecor); });
    ok = true; boucle(); return true;
  },
  existe: n => n in DECORS, pret: n => !ok || !DECORS[n] || nomDecor === n, aObjet: n => n in OBJETS,
  qualite(n) { if (n === undefined) return qualite; qualite = n; fixe = true; try { localStorage.setItem('zb-q', n); } catch (e) { } taille(); },
  async decor(nom) { if (!ok || !DECORS[nom] || nom === (attendu || nomDecor)) return; attendu = nom; ordres = []; voileC = 1; if (sc) await attendre(280); if (nom !== attendu) return; if (nom !== nomDecor) bâtir(nom); attendu = ''; ordres.splice(0).forEach(f => f()); cadrer(true); voile = 1; voileC = 0; vues = 0; },
  mode(m) { if (!ok) return; if (m === 'fouille' && !(D && D.explo)) m = 'lecture'; mode = m; decC = m === 'lecture' ? .21 : m === 'combat' ? .2 : .06; if (m !== 'combat' && creature) { sc.remove(creature); liberer(creature); creature = null; } if (m === 'fouille') this.perso(); cadrer(m === 'fouille'); },
  centre(v) { decC = v; },
  explorable: () => !!(D && D.explo), surPoint(f) { cbPoint = f; },
  plan(p) { plan = p; cadrer(); },
  perso(...noms) { quand(() => this._perso(...noms)); },
  _perso(...noms) {
    if (!ok || !D) return; noms = noms.filter(n => PERSOS[n]); if (noms.join() === acteurs.map(a => a.nom).join()) return; if (noms.length && creature && mode === 'lecture') { sc.remove(creature); liberer(creature); creature = null; }
    const garde = acteurs.filter(a => noms.includes(a.nom)); acteurs.filter(a => !garde.includes(a)).forEach(a => { sc.remove(a.g); liberer(a.g); });
    acteurs = noms.map((n, i) => { const e = noms.length > 1 ? (i ? .42 : -.42) : 0, x = D.perso.pos[0] + e; let a = garde.find(z => z.nom === n); if (!a) { a = { nom: n, g: humain(PERSOS[n]), k: 0, dx: i ? .9 : -.9 }; a.g.rotation.y = D.perso.rot; sc.add(a.g); } a.x = x; a.z = D.perso.pos[2] - Math.abs(e) * .2; return a; }); if (clair) clair.intensity = acteurs.length ? 4.5 : 0; cadrer();
  },
  parle(nom) { quand(() => this._parle(nom)); },
  _parle(nom) { if (!ok || !PERSOS[nom]) return; if (!acteurs.some(a => a.nom === nom)) this._perso(nom); acteurs.forEach(a => { a.g.userData.baisse = a.nom === nom ? 0 : .08; }); },
  monstre(id, scale) { quand(() => this._monstre(id, scale)); },
  _monstre(id, scale) { if (!ok || !D) return; if (creature) { sc.remove(creature); liberer(creature); creature = null; } if (!CREATURES[id]) return; this._perso(); creature = CREATURES[id](); creature.position.set(...D.monstre.pos); creature.scale.setScalar(scale || 1); sc.add(creature); haut = HAUT[id] || 2.4; cadrer(); },
  pose(n) { quand(() => creature?.userData.pose(n)); },
  async echange({ deal, take, couleur, meurt }) {
    if (!creature) return; const p = creature.position.clone(); p.y += 1.3; p.z += .7;
    if (deal) { taillade(p, couleur || 0x9fc4ff, 1 + Math.min(.8, deal / 25)); gerbe(p, couleur || 0x9fc4ff, 14 + Math.min(22, deal)); sec = .25 + Math.min(.7, deal / 28); this.pose(meurt ? 'mort' : 'touche'); await attendre(meurt ? 1300 : 330); if (meurt) return; }
    if (take) { this.pose('attaque'); await attendre(170); sec = .5 + Math.min(1, take / 12); rouge = .5 + Math.min(.9, take / 12); await attendre(330); }
  },
  montrer(id, etat) { quand(() => this._montrer(id, etat)); },
  _montrer(id, etat) { if (!ok || !D) return; if (tenu) { sc.remove(tenu.g); liberer(tenu.g); tenu = null; } if (!OBJETS[id]) return; const g = OBJETS[id](etat || { flags: {}, cendre: 0 }, () => { }), p = acteurs.length ? D.perso.pos : D.cam.vers, a = acteurs.length ? [p[0] - .1, 1.32, p[2] + .75] : posC.clone().lerp(versC, Math.min(1.7 / posC.distanceTo(versC), .9)).toArray(); g.position.set(...a); const h = lueur(0x9fc0ff, 5, .22, [0, 0, -.6], g); h.renderOrder = -1; g.add(new T.PointLight(0xe0eaff, 3, 3)); sc.add(g); tenu = { g, k: 0, y: a[1], e: .15 }; },
  cacher() { if (tenu) { sc.remove(tenu.g); liberer(tenu.g); tenu = null; } },
  examiner(id, etat, emettre) {
    if (!ok || !OBJETS[id]) return false; const s = new T.Scene(), g = OBJETS[id](etat, n => emettre?.(n)); s.background = new T.Color(0x05070f); const b = new T.Box3().setFromObject(g).getSize(new T.Vector3()), t = Math.max(b.y, b.x / Math.min(1, cam.aspect * 1.1)); const p = groupe(); p.add(g); p.rotation.set(.22, -.35, 0); s.add(p);
    s.add(new T.HemisphereLight(0x9ab0e8, 0x1a1420, 1.7)); const l = new T.DirectionalLight(0xfff0d8, 2.6); l.position.set(3, 2, 3); s.add(l); const l2 = new T.DirectionalLight(0x4f7dff, 1.4); l2.position.set(-3, -1, -1); s.add(l2); lueur(0x2f55c8, 9, .3, [0, 0, -3], s); const po = poudre(60, [7, 7, 5], { couleur: 0x9fb8ff, taille: .03, op: .5 }); po.position.y = -3.5; s.add(po);
    const z = t * 1.12 + 1.1; obj = { sc: s, g, p, poudre: po, z: z * 1.5, zc: z, min: t * .28 + .3, max: z * 1.6, vx: 0, vy: 0 }; this._dec = decC; decC = .03; return true;
  },
  poser() { if (!obj) return; liberer(obj.sc); obj = null; decC = this._dec; },
  fx(n, a) {
    if (!ok) return;
    if (n === 'secousse') sec = a ? +a : 1; else if (n === 'flash') { eclat = .95; eclatC.set(a || '#cfe0ff'); } else if (n === 'rouge') rouge = 1.4; else if (n === 'coeur') coeur = a === 'stop' ? 0 : +(a || 3.2); else if (n === 'noir') voileC = 1; else if (n === 'jour') voileC = 0; else if (n === 'gris') grisC = a === 'stop' ? 0 : 1;
    else if (n === 'niveau' && D) { eclat = .5; eclatC.set('#5f8fff'); const p = new T.Vector3().copy(pos).lerp(vers, .45); gerbe(p, 0x7fb0ff, 60, 4); }
  },
  _regard(a, b) { lacet = a; tang = b; vL = vT = 0; }, _tourner(a, b) { if (obj) obj.p.rotation.set(a, b, 0); },
  neutre() { coeur = 0; grisC = 0; voileC = 0; plan = 'normal'; }
};
