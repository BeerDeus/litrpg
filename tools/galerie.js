/* Outil de dev : captures de la 3D (390x844).
   node tools/galerie.js <dossier de sortie> decor:quai fouille:quai:0.5:-0.2 perso:rue:Inès monstre:tunnel:controleur:lourd objet:montre:0.2:3.1
   fouille:decor:lacet:tangage(radians) · objet:id:rx:ry(radians, orientation absolue) */
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const racine = path.join(__dirname, '..'), [, , sortie, ...vues] = process.argv; fs.mkdirSync(sortie, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(racine, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(racine) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, async () => {
  const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await nav.newPage({ viewport: { width: 390, height: 844 } });
  p.on('pageerror', e => console.log('ERREUR', e.message)); p.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|404/.test(m.text())) console.log(m.type(), m.text().slice(0, 600)); });
  await p.goto(`http://localhost:${srv.address().port}/tools/galerie.html`); await p.waitForFunction('window.pret', null, { timeout: 60000 }); await p.evaluate(() => Monde.qualite(2));
  for (const v of vues) {
    const [g, a, b, c] = v.split(':');
    await p.evaluate(async ([g, a, b, c]) => {
      Monde.poser(); Monde.cacher(); Monde.neutre(); Monde.mode('lecture'); Monde.perso();
      if (g === 'objet') { if (!Monde.actif) return; await Monde.decor('vide'); Monde.examiner(a, { flags: {}, cendre: 0, nom: 'Test' }, () => { }); if (b !== undefined) Monde._tourner(+b, +c || 0); return; }
      await Monde.decor(a); if (g === 'fouille') { Monde.mode('fouille'); Monde._regard(+b || 0, +c || 0); } if (g === 'perso') Monde.perso(...b.split('+')); if (g === 'monstre') { Monde.mode('combat'); Monde.monstre(b); Monde.pose(c || 'repos'); }
    }, [g, a, b, c]);
    await p.waitForTimeout(3500); const f = path.join(sortie, v.replace(/[:+ ]/g, '_') + '.png'); await p.screenshot({ path: f }); console.log(f);
  }
  await nav.close(); srv.close();
});
