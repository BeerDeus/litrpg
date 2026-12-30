/* Aides communes aux décors. */
import { T, mat, lum, maille, boite, cyl, boule, caps, groupe, aretes, alea, toile, pierre, lueur, poudre, breche, rocher, contour } from './outils.js';
export const PI = Math.PI;
export const tous = l => t => l.forEach(x => (x.userData ? x.userData.maj : x)(t));

export function lumieres(g, o = {}) {
  const { ciel = 0x4a5e9c, sol = 0x0a0a14, f = 1.1, cle = 0xbfd0ff, clef = 2.2, pos = [3, 7, 4], cible = [0, 0, -3] } = o;
  g.add(new T.HemisphereLight(ciel, sol, f));
  const s = new T.SpotLight(cle, clef * 60, 40, .8, .6, 1.7); s.position.set(...pos); s.target.position.set(...cible); s.castShadow = true;
  s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -.002; s.shadow.normalBias = .03; g.add(s, s.target); return s;
}
export const point = (g, c, f, d, p) => { const l = new T.PointLight(c, f, d, 1.6); l.position.set(...p); g.add(l); return l; };

export function gisant(o = {}) {
  const g = groupe(), b = mat(o.couleur ?? 0x23304d, { lisF: .5 });
  maille(caps(.2, 1.0, 10), b, [0, .13, 0], [0, 0, PI / 2], { dans: g, e: [.72, 1, 1.1], contour: .012 });
  maille(boule(.14, 10), b, [.74, .14, 0], [0, 0, 0], { dans: g, contour: .012 });
  maille(boite(.12, .16, .3), b, [-.78, .15, 0], [0, 0, 0], { dans: g, contour: .01 });
  if (o.sangle !== false) for (const x of [-.3, .25]) maille(boite(.05, .33, .5), mat(0xc9a13a, { lisF: .2 }), [x, .13, 0], [0, 0, 0], { dans: g });
  return g;
}
export function cristaux(g, liste, couleur = 0x3f7bff) {
  const m = mat(couleur, { lueur: couleur, lueurF: .9, lis: 0xcfe0ff, lisF: 1 }), r = alea(liste.length + 3);
  liste.forEach(([x, y, z, n = 5, e = 1]) => { for (let i = 0; i < n; i++) { const h = (.25 + r() * .55) * e, a = groupe([x + (r() - .5) * .5 * e, y, z + (r() - .5) * .5 * e], [(r() - .5) * 1.1, r() * 6, (r() - .5) * 1.1], g); maille(new T.ConeGeometry(.07 * e, h, 5), m, [0, h / 2, 0], [0, 0, 0], { dans: a, contour: .008 }); } lueur(couleur, 1.8 * e, .5, [x, y + .3, z], g); });
}
export function eboulis(g, liste, m) { liste.forEach(([x, y, z, r], i) => { const k = rocher(r, i + 7, m, .5); k.position.set(x, y, z); k.rotation.set(i, i * 2, i * 3); g.add(k); aretes(k, 0x2b3f7c, .22, 30); }); }
export const texte = (l, h, fond, dessin) => toile(l, h, (g, w, k) => { g.fillStyle = fond; g.fillRect(0, 0, w, k); dessin(g, w, k); });
export const zone = (points, nom, g, p, t) => { const z = new T.Mesh(boite(...t), new T.MeshBasicMaterial()); z.position.set(...p); z.visible = false; z.userData.point = nom; g.add(z); points.push(z); return z; };

