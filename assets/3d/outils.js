/* Boîte à outils 3D : matières « manhwa » (aplats + liseré + contour), textures dessinées, silhouettes. */
import * as T from '../vendor/three.min.js';
export { T };

const rampe = (() => {
  const d = new Uint8Array([38, 38, 38, 255, 92, 92, 92, 255, 168, 168, 168, 255, 255, 255, 255, 255]);
  const t = new T.DataTexture(d, 4, 1); t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t;
})();

const LISERE = 'float fr = pow(1. - saturate(dot(normalize(vViewPosition), normal)), 2.6);\n outgoingLight += uLis * fr * uLisF;\n #include <opaque_fragment>';
/* mat(couleur, {lis, lisF, lueur, map, ...}) : aplat à 4 tons + liseré lumineux. */
export function mat(couleur, o = {}) {
  const { lis = 0x5a7dff, lisF = .55, lueur = 0, lueurF = 1, ...reste } = o;
  const m = new T.MeshToonMaterial({ color: couleur, gradientMap: rampe, emissive: lueur, emissiveIntensity: lueurF, ...reste });
  const u = { uLis: { value: new T.Color(lis) }, uLisF: { value: lisF } };
  m.userData.u = u;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = 'uniform vec3 uLis; uniform float uLisF;\n' + s.fragmentShader.replace('#include <opaque_fragment>', LISERE);
  };
  m.customProgramCacheKey = () => 'manhwa';
  return m;
}
export const lum = (couleur, o = {}) => new T.MeshBasicMaterial({ color: couleur, toneMapped: false, ...o });

const matContour = {};
export function contour(mesh, e = .012, couleur = 0x020308) {
  const k = e + '|' + couleur;
  const m = matContour[k] || (matContour[k] = (() => {
    const c = new T.MeshBasicMaterial({ color: couleur, side: T.BackSide });
    c.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n transformed += normalize(normal) * ${e.toFixed(4)};`); };
    c.customProgramCacheKey = () => 'contour' + e; return c;
  })());
  const c = new T.Mesh(mesh.geometry, m); c.userData.contour = true; mesh.add(c); return mesh;
}

export function maille(geo, m, p = [0, 0, 0], r = [0, 0, 0], o = {}) {
  const x = new T.Mesh(geo, m); x.position.set(...p); x.rotation.set(...r);
  if (o.e) x.scale.set(...(Array.isArray(o.e) ? o.e : [o.e, o.e, o.e]));
  if (o.contour) contour(x, o.contour === true ? .012 : o.contour);
  if (o.ombre !== false) { x.castShadow = true; x.receiveShadow = true; }
  if (o.dans) o.dans.add(x);
  return x;
}
export const boite = (l, h, p) => new T.BoxGeometry(l, h, p);
export const cyl = (a, b, h, n = 12, ouvert = false) => new T.CylinderGeometry(a, b, h, n, 1, ouvert);
export const boule = (r, n = 14) => new T.SphereGeometry(r, n, Math.max(6, n * .7 | 0));
export const caps = (r, l, n = 8) => new T.CapsuleGeometry(r, l, 4, n);
export const groupe = (p = [0, 0, 0], r = [0, 0, 0], dans) => { const g = new T.Group(); g.position.set(...p); g.rotation.set(...r); if (dans) dans.add(g); return g; };

/* Arêtes lumineuses, pour l'architecture. */
export function aretes(mesh, couleur = 0x35509a, op = .45, angle = 25) {
  const l = new T.LineSegments(new T.EdgesGeometry(mesh.geometry, angle), new T.LineBasicMaterial({ color: couleur, transparent: true, opacity: op }));
  mesh.add(l); return mesh;
}

export function alea(graine = 1) { let s = graine * 9301 + 49297; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

export function toile(l, h, dessin, o = {}) {
  const c = document.createElement('canvas'); c.width = l; c.height = h; dessin(c.getContext('2d'), l, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  if (o.rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...o.rep); }
  return t;
}
const cache = {};
/* Pierre/béton : taches, coulures et hachures à l'encre. */
export function pierre(rep = [1, 1], o = {}) {
  const { base = '#8d93a3', noir = .5, joints = 0, graine = 3 } = o, k = JSON.stringify([base, noir, joints, graine]);
  const c = cache[k] || (cache[k] = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), r = alea(graine);
    g.fillStyle = base; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 90; i++) { const x = r() * 512, y = r() * 512, a = 20 + r() * 90, d = g.createRadialGradient(x, y, 0, x, y, a); d.addColorStop(0, `rgba(${r() > .6 ? '255,255,255' : '0,0,10'},${.04 + r() * .09})`); d.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = d; g.fillRect(x - a, y - a, 2 * a, 2 * a); }
    if (joints) { g.strokeStyle = 'rgba(5,6,14,.75)'; g.lineWidth = 3; const n = joints, p = 512 / n; for (let j = 0; j < n; j++) { g.beginPath(); g.moveTo(0, j * p); g.lineTo(512, j * p); g.stroke(); for (let i = 0; i < n; i++) { const x = (i + (j % 2) / 2) * p; g.beginPath(); g.moveTo(x, j * p); g.lineTo(x, j * p + p); g.stroke(); if (r() < .25) { g.fillStyle = `rgba(0,0,12,${r() * .3})`; g.fillRect(x, j * p, p, p); } } } }
    g.lineCap = 'round';
    for (let i = 0; i < 260 * noir; i++) { const x = r() * 512, y = r() * 512, n = 3 + r() * 9 | 0, a = -.9 + r() * .25; g.strokeStyle = `rgba(4,5,14,${.15 + r() * .35})`; g.lineWidth = .7 + r() * 1.3; for (let j = 0; j < n; j++) { const l = 8 + r() * 26; g.beginPath(); g.moveTo(x + j * 4, y + j * 1.5); g.lineTo(x + j * 4 + Math.cos(a) * l, y + j * 1.5 - Math.sin(a) * l); g.stroke(); } }
    for (let i = 0; i < 7 * noir * 2; i++) { let x = r() * 512, y = r() * 512; g.strokeStyle = 'rgba(2,3,10,.7)'; g.lineWidth = 1 + r() * 2; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 9; j++) { x += (r() - .5) * 60; y += r() * 34; g.lineTo(x, y); } g.stroke(); }
    return c;
  })());
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 4; return t;
}

const halo = (() => { let t; return () => t || (t = toile(128, 128, (g) => { const d = g.createRadialGradient(64, 64, 0, 64, 64, 64); d.addColorStop(0, 'rgba(255,255,255,1)'); d.addColorStop(.25, 'rgba(255,255,255,.45)'); d.addColorStop(.6, 'rgba(255,255,255,.1)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, 128, 128); })); })();
export function lueur(couleur, taille = 1, op = .8, p = [0, 0, 0], dans) {
  const s = new T.Sprite(new T.SpriteMaterial({ map: halo(), color: couleur, transparent: true, opacity: op, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
  s.scale.setScalar(taille); s.position.set(...p); if (dans) dans.add(s); return s;
}

/* Particules : cendres, pluie, poussière. */
export function poudre(n, boiteP, o = {}) {
  const { couleur = 0x9fb8ff, taille = .04, vit = [0, .15, 0], op = .7, graine = 5, trainee = 0 } = o, r = alea(graine);
  const g = new T.BufferGeometry(), pos = new Float32Array(n * (trainee ? 6 : 3)), [bx, by, bz] = boiteP;
  const base = Array.from({ length: n }, () => [(r() - .5) * bx, r() * by, (r() - .5) * bz, .5 + r()]);
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  const m = trainee ? new T.LineBasicMaterial({ color: couleur, transparent: true, opacity: op, depthWrite: false })
    : new T.PointsMaterial({ color: couleur, size: taille, transparent: true, opacity: op, map: halo(), blending: T.AdditiveBlending, depthWrite: false });
  const p = trainee ? new T.LineSegments(g, m) : new T.Points(g, m); p.frustumCulled = false;
  const mod = (a, b) => ((a % b) + b) % b;
  p.userData.maj = t => {
    base.forEach((b, i) => {
      const x = mod(b[0] + bx / 2 + vit[0] * t * b[3] + (trainee ? 0 : Math.sin(t * .5 + i) * .2), bx) - bx / 2, y = mod(b[1] + vit[1] * t * b[3], by), z = mod(b[2] + bz / 2 + vit[2] * t * b[3], bz) - bz / 2;
      if (trainee) pos.set([x, y, z, x - vit[0] * trainee, y - vit[1] * trainee, z], i * 6); else pos.set([x, y, z], i * 3);
    });
    g.attributes.position.needsUpdate = true;
  };
  p.userData.maj(0); return p;
}

const BRUIT = `float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}`;
/* Brèche : déchirure tourbillonnante. */
export function breche(l, h, couleur = 0x3f7bff, o = {}) {
  const u = { t: { value: 0 }, c: { value: new T.Color(couleur) }, f: { value: o.force ?? 1 } };
  const m = new T.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float t,f;uniform vec3 c;varying vec2 v;${BRUIT}
    void main(){float r=length(v),a=atan(v.y,v.x);float w=fbm(vec2(a*1.6+sin(a*2.)*.4,r*3.-t*.25));float bord=.80+.16*(fbm(vec2(a*2.5+9.,t*.3))-.5)*2.;
    float d=r/bord;float disque=1.-smoothstep(.96,1.,d);float s=fbm(vec2(a*2.+t*.35+r*5.,r*4.-t*.6));
    vec3 col=mix(vec3(.004,.006,.02),c*.75,smoothstep(.35,.95,d)*s*1.6);col+=c*pow(s,5.)*2.2*smoothstep(.1,.8,d);
    float an=exp(-pow((d-.97)*18.,2.));col+=(c*1.6+.5)*an*(.7+w);float ext=exp(-max(d-1.,0.)*9.)*.55*step(1.,d);
    gl_FragColor=vec4(col+c*ext,max(max(disque*.97,an),ext*(1.-smoothstep(.85,1.,r)))*f);}`
  });
  const x = new T.Mesh(new T.PlaneGeometry(l, h), m); x.userData.maj = t => { u.t.value = t; }; x.userData.u = u; return x;
}
export { BRUIT };

export function rocher(r, graine = 1, m, dents = .35) {
  const g = new T.IcosahedronGeometry(r, 1), P = g.attributes.position, h = {}, a = alea(graine);
  for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map(v => v.toFixed(3)).join(); const f = h[k] || (h[k] = 1 - dents / 2 + a() * dents); P.setXYZ(i, P.getX(i) * f, P.getY(i) * f, P.getZ(i) * f); }
  g.computeVertexNormals(); return maille(g, m);
}
