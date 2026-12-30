/* Outil de développement (le site n'a pas besoin de Node).
   node tools/verif.js [zone-blanche] [parties] : liens, atteignabilité, combats, volume lu, blocages. */
const fs = require('fs'), path = require('path'), E = require('../assets/engine.js');
const dir = path.join(__dirname, '..', 'books', process.argv[2] || 'zone-blanche'), N = +process.argv[3] || 4000;
const book = JSON.parse(fs.readFileSync(path.join(dir, 'meta.json'))); book.scenes = {};
for (const e of book.episodes) for (const f of e.fichiers) E.parse(fs.readFileSync(path.join(dir, f), 'utf8'), book.scenes);
const lire = f => fs.readFileSync(path.join(__dirname, '..', 'assets', f), 'utf8'), d3 = ['ville', 'colline'].map(n => lire(`3d/decors-${n}.js`)).join('\n');
const DEC = d3.match(/export const (VILLE|COLLINE) = \{[^\n]*/g).join(' '), PER = lire('3d/personnages.js'), CRE = lire('3d/creatures.js').match(/export const CREATURES = .*/)[0], SON = lire('audio.js'), OBJ = lire('3d/objets.js').match(/export const OBJETS = .*/)[0];
const errs = [], alertes = new Set(), a = (c, t) => { if (!c) errs.push(t); };
const mots = t => t.split(/\s+/).filter(x => /[\wÀ-ÿ]/.test(x)).length, vol = {}; const ep = id => id.slice(0, 3);
const drapeaux = new Set(['coffret_ouvert']), lus = [], nomsPoints = new Set([...d3.matchAll(/zone\(pts, '([\w]+)'/g)].map(m => m[1])); for (let i = 1; i < 8; i++) nomsPoints.add('porte' + i);
const conds = (c, id) => { if (c) c.split(/[|&]/).forEach(t => { t = t.trim().replace(/^!/, ''); let m; if ((m = t.match(/^obj:(.*)/))) a(book.objets[m[1]], id + ' : objet ' + m[1]); else if ((m = t.match(/^vu:(.*)/))) a(book.scenes[m[1]], id + ' : vu ' + m[1]); else if (/^\w+$/.test(t)) lus.push([t, id]); }); };
for (const s of Object.values(book.scenes)) {
  vol[ep(s.id)] = (vol[ep(s.id)] || 0) + s.blocs.reduce((n, b) => n + (b.type === 'fx' ? 0 : mots(b.text)), 0);
  if (s.decor) a(new RegExp('\\b' + s.decor + '\\b').test(DEC), `${s.id} : décor ${s.decor}`); if (s.son) a(new RegExp('\\b' + s.son + '\\b').test(SON), `${s.id} : son ${s.son}`);
  const but = t => a(book.scenes[t], `${s.id} -> ${t} inexistante`);
  s.choix.forEach(c => { but(c.to); if (c.ko) but(c.ko); if (c.jet) a(c.ko, s.id + ' : jet sans échec'); conds(c.cond, s.id); }); s.points.forEach(p => { but(p.to); conds(p.cond, s.id); a(nomsPoints.has(p.id), `${s.id} : point ${p.id}`); });
  s.actions.forEach(x => { [x.to, x.ko, x.fuite].filter(Boolean).forEach(but); if (x.type === 'combat') a(book.ennemis[x.ennemi], s.id + ' : ennemi ' + x.ennemi); if (x.type === 'aller') conds(x.cond, s.id); });
  s.effets.forEach(e => { const k = e.args[0]; if (['obj', 'perd'].includes(e.op)) a(book.objets[k], s.id + ' : objet ' + k); if (e.op === 'comp') a(book.competences[k], s.id + ' : comp ' + k); if (e.op === 'offre') e.args.forEach(k => a(book.competences[k], s.id + ' : comp ' + k)); if (e.op === 'titre') a(book.titres[k], s.id + ' : titre ' + k); if (e.op === 'set') drapeaux.add(k); });
  s.blocs.forEach(b => { conds(b.cond, s.id); if (b.type === 'fx') { const [n, k] = b.text.split(' '), r = b.text.slice(n.length + 1); if (n === 'perso' && k !== '-') r.split('+').forEach(q => a(PER.includes(`'${q}'`) || PER.includes(`"${q}"`), `${s.id} : perso ${q}`)); if (n === 'monstre') a(book.ennemis[k], `${s.id} : monstre ${k}`); if (n === 'objet' && k !== '-') a(OBJ.includes(k), `${s.id} : objet 3D ${k}`); if (n === 'decor') a(new RegExp('\\b' + k + '\\b').test(DEC), `${s.id} : décor ${k}`); if (n === 'son') a(new RegExp('\\b' + k + '\\b').test(SON), `${s.id} : son ${k}`); } if (/["]/.test(b.text)) alertes.add(s.id + ' : guillemets droits'); });
  a(s.choix.length || s.points.length || s.actions.some(x => x.type !== 'aller'), s.id + ' : impasse'); if (s.rythme === 'note') a(!s.effets.some(e => e.op === 'seuil'), s.id + ' : seuil dans une note');
}
for (const [k, e] of Object.entries(book.ennemis)) { a(CRE.includes(e.corps || k), 'créature ' + k); a(new Set(e.coups.map(c => c.type)).size === 4, k + ' : 4 intentions attendues'); }
lus.forEach(([f, id]) => a(drapeaux.has(f), `${id} : drapeau jamais posé « ${f} »`));
if (errs.length) { console.log([...new Set(errs)].join('\n')); process.exit(1); }

/* Joueur aléatoire, avec le vrai moteur. */
let g = 42; const rnd = () => (g = g * 16807 % 2147483647) / 2147483647, vues = new Set(), combats = {}, bloc = new Set(), lu = {}, fin = { n: 0, morts: 0, niv: 0 }; const CONTRE = { lourd: 'esquiver', rapide: 'parer', garde: 'feinter', sort: 'frapper' };
for (let p = 0; p < N; p++) {
  const meta = { morts: 0, echos: {} }, run = { st: E.newState(book.debut), check: null, start: book.debut, meta }, adresse = p % 4 / 3; book.depart.forEach(o => run.st.objets[o] = 1); run.st.or = book.argent; run.st.equip.arme = 'crochet';
  let id = book.debut, revient = false; const lp = {}, vis = {};
  for (let pas = 0; pas < 900; pas++) {
    let s; if (!revient) { const r = E.enter(id, run, book); s = r.scene; vues.add(s.id); if (p % 4 === 3) lp[ep(s.id)] = (lp[ep(s.id)] || 0) + r.blocs.reduce((n, b) => n + (b.type === 'fx' ? 0 : mots(b.text)), 0); } else s = book.scenes[run.st.scene]; revient = false; const st = run.st; vis[s.id] = (vis[s.id] || 0) + 1;
    if (st.points) { while (st.points--) { const k = E.STATS[rnd() * 4 | 0]; st[k]++; if (k === 'volonte') st.manamax++; if (k === 'force') { st.pvmax += 2; st.pv += 2; } } st.points = 0; } if (st.offre) { E.apprendre(st.offre[rnd() * st.offre.length | 0], st); st.offre = null; } if (st.comps.length > 3 && rnd() < .3) st.actives = st.comps.slice().sort(() => rnd() - .5).slice(0, 3);
    for (const k of ['couperet', 'tranchet', 'lame_blanche']) if (st.objets[k]) st.equip.arme = k; for (const k of ['gilet', 'manteau_theo', 'manteau_soie']) if (st.objets[k]) st.equip.tenue = k; if (st.objets.coffret && rnd() < .05 && !st.flags.coffret_ouvert) book.evenements.coffret.forEach(t => { const [op, ...args] = t.split(' '); E.apply({ op, args }, st, meta, '', book); });
    const act = t => s.actions.find(x => x.type === t), mort = () => { E.die(run); revient = true; }; if (st.pv <= 0 || act('mort')) { mort(); continue; }
    if (act('asuivre')) { fin.n++; fin.morts += meta.morts; fin.niv += st.niveau; for (const k in lp) (lu[k] = lu[k] || []).push(lp[k]); break; }
    if (act('episode') || act('nom')) { id = (act('episode') || act('nom')).to; if (act('nom')) st.nom = 'Test'; continue; }
    const c = act('combat'); if (c) {
      const f = E.startFight(c.ennemi, book); let r; for (let t = 0; t < 80; t++) { const bon = rnd() < .45 + adresse * .5; let x = bon ? CONTRE[f.intent.type] : ['frapper', 'feinter', 'parer', 'esquiver'][rnd() * 4 | 0]; const dispo = st.actives.filter(k => st.mana >= book.competences[k].mana && !(f.recharge[k] > 0)); if (st.pv < 12 && st.objets.baume) x = 'objet:baume'; else if (st.mana < 2 && st.objets.ampoule) x = 'objet:ampoule'; else if (st.objets.fusee && rnd() < .2) x = 'objet:fusee'; else if (dispo.length && f.intent.type !== 'lourd' && rnd() < .4) x = 'comp:' + dispo[rnd() * dispo.length | 0]; r = E.turn(f, x, st, book, rnd); if (r.refus) continue; if (r.win || r.lose) { r.t = t; break; } }
      const q = combats[c.ennemi] = combats[c.ennemi] || [0, 0, 0, 0, 0]; const h = p % 4 === 3; if (h) { q[0]++; q[1] += r.win ? 1 : 0; q[4] += r.t; } else if (p % 4 === 1) { q[2]++; q[3] += r.win ? 1 : 0; }
      if (r.win) { E.apply({ op: 'xp', args: [String(f.e.xp)] }, st, meta, '', book); id = c.to; } else mort(); continue;
    }
    const sa = act('saisie'), o = s.choix.filter(x => E.test(x.cond, st, meta) && x.prix <= st.or && !(vis[x.to] > 14 && rnd() < .9)).map(x => ({ c: x })), pt = s.points.filter(x => E.test(x.cond, st, meta) && !vis[x.to]).map(x => ({ p: x })); const l = sa && (!o.length || rnd() < .75) ? [] : pt.length && rnd() < .85 ? pt : o.length ? o : pt;
    if (!l.length) { if (sa) { id = rnd() < .55 ? sa.to : sa.ko; continue; } const tous = s.choix.filter(x => E.test(x.cond, st, meta) && x.prix <= st.or); if (!tous.length) { bloc.add(s.id); break; } l.push({ c: tous[rnd() * tous.length | 0] }); }
    const x = l[rnd() * l.length | 0]; if (x.p) { id = x.p.to; continue; } st.or -= x.c.prix; const de = () => 1 + (rnd() * 6 | 0); id = !x.c.jet || de() + de() + E.stat(x.c.jet.stat, st, book) >= x.c.jet.diff ? x.c.to : x.c.ko;
  }
}
const moy = l => Math.round(l.reduce((x, y) => x + y, 0) / l.length);
console.log('Scènes :', Object.keys(book.scenes).length, '· mots écrits :', vol); console.log('Mots lus par partie :', Object.fromEntries(Object.entries(lu).map(([k, l]) => [k, moy(l)])));
console.log('Jamais visitées :', Object.keys(book.scenes).filter(k => !vues.has(k)).join(' ') || 'aucune'); console.log('Blocages :', [...bloc].join(' ') || 'aucun'); console.log(`Parties finies : ${fin.n}/${N} · morts moy. ${(fin.morts / fin.n).toFixed(1)} · niveau moy. ${(fin.niv / fin.n).toFixed(1)}`);
console.log('Combats (attentif 95 % / moyen 60 %) :', Object.entries(combats).map(([k, q]) => `${k} ${Math.round(100 * q[1] / q[0])}% / ${Math.round(100 * q[3] / q[2])}% (${(q[4] / q[0] + 1).toFixed(0)} tours)`).join(', ')); if (alertes.size) console.log([...alertes].join('\n'));
