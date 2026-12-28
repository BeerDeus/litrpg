/* Outil de développement uniquement (le site n'a pas besoin de Node).
   node tools/verif.js [tome1] : liens, atteignabilité, combats, fins, volume. */
const fs = require('fs'), path = require('path'), E = require('../assets/engine.js');
const dir = path.join(__dirname, '..', 'books', process.argv[2] || 'tome1');
const book = JSON.parse(fs.readFileSync(path.join(dir, 'meta.json'))); book.scenes = {};
for (const f of book.fichiers) E.parse(fs.readFileSync(path.join(dir, f), 'utf8'), book.scenes);
const art = fs.readFileSync(path.join(__dirname, '..', 'assets', 'art.js'), 'utf8');
const errs = [];
const has = (o, k, what, id) => { if (!(k in o)) errs.push(`${id} : ${what} inconnu "${k}"`); };
let mots = 0;
for (const s of Object.values(book.scenes)) {
  mots += s.blocs.reduce((n, b) => n + b.text.split(/\s+/).length, 0);
  if (s.decor && !new RegExp('\\n    ' + s.decor + ':').test(art)) errs.push(`${s.id} : décor inconnu ${s.decor}`);
  for (const c of s.choix) [c.to, c.ko].filter(Boolean).forEach(t => has(book.scenes, t, 'cible', s.id));
  for (const c of s.choix) if (c.jet && !c.ko) errs.push(`${s.id} : jet sans échec`);
  for (const a of s.actions) { [a.to, a.ko, a.fuite].filter(Boolean).forEach(t => has(book.scenes, t, 'cible', s.id)); if (a.type === 'combat') has(book.ennemis, a.ennemi, 'ennemi', s.id); }
  for (const e of s.effets) { if (['obj', 'perd'].includes(e.op)) has(book.objets, e.args[0], 'objet', s.id); if (e.op === 'codex') has(book.codex, e.args[0], 'codex', s.id); if (e.op === 'succes') has(book.succes, e.args[0], 'succès', s.id); }
  if (!s.choix.length && !s.actions.some(a => ['combat', 'mort', 'fin', 'saisie'].includes(a.type))) errs.push(`${s.id} : impasse`);
}
if (errs.length) { console.log(errs.join('\n')); process.exit(1); }

/* Explorateur aléatoire : joue des milliers de parties avec le vrai moteur. */
let seed = 42; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647; Math.random = rnd;
const vues = new Set(), fins = {}, combats = {}, blocages = new Set(); let morts = 0;
const CONTRE = { lourd: 'esquiver', rapide: 'parer', garde: 'feinter', sort: 'frapper' };
for (let partie = 0; partie < 6000; partie++) {
  const meta = { morts: 0, echos: {}, codex: {}, succes: {} };
  if (partie % 3 === 0) { ['frag_a', 'frag_b', 'frag_c', 'vrai_nom', 'nom_sonneur', 'nom_lison', 'regle_cloche', 'ecriture'].forEach(k => meta.echos[k] = 1); }
  const run = { st: E.newState(book.debut), check: null, start: book.debut, meta };
  let id = book.debut;
  for (let pas = 0; pas < 600; pas++) {
    const { scene: s } = E.enter(id, run, book); vues.add(s.id);
    const fin = s.actions.find(a => a.type === 'fin'); if (fin) { fins[fin.id] = (fins[fin.id] || 0) + 1; break; }
    const tuer = () => { morts++; E.die(run); const back = book.scenes[run.st.scene]; return back; };
    let cur = s;
    if (run.st.pv <= 0 || s.actions.some(a => a.type === 'mort')) cur = tuer();
    const cbt = cur.actions.find(a => a.type === 'combat'), saisie = cur.actions.find(a => a.type === 'saisie');
    if (cbt) {
      const f = E.startFight(cbt.ennemi, book); let r;
      for (let t = 0; t < 60; t++) {
        let act = CONTRE[f.intent.type];
        if (run.st.pv < 10 && run.st.objets.tonique) act = 'potion'; else if (run.st.encre >= 3 && rnd() < .5) act = 'talent';
        r = E.turn(f, act, run.st, book, rnd); if (r.win || r.lose) break;
      }
      const c = combats[cbt.ennemi] = combats[cbt.ennemi] || { n: 0, w: 0 }; c.n++;
      if (r.win) { c.w++; E.apply({ op: 'xp', args: [String(f.e.xp)] }, run.st, meta, '', book); if (run.st.points) { const k = { lame: 'vigueur', ombre: 'adresse', encrier: 'esprit' }[run.st.classe]; run.st[k] += run.st.points; run.st.points = 0; } id = cbt.to; }
      else id = tuer().id, E.die;
      if (!r.win) { cur = book.scenes[run.st.scene]; }
      else continue;
    }
    /* choix possibles depuis la scène courante (après mort éventuelle : sans réappliquer les effets) */
    const opts = cur.choix.filter(c => E.test(c.cond, run.st, meta) && c.prix <= run.st.or);
    const sa = cur.actions.find(a => a.type === 'saisie');
    if (sa && (!opts.length || rnd() < .7)) { id = rnd() < .6 ? sa.to : sa.ko; continue; }
    const cb2 = cur.actions.find(a => a.type === 'combat');
    if (!opts.length) { if (cb2) { id = cur.id; continue; } blocages.add(cur.id); break; }
    const c = opts[Math.floor(rnd() * opts.length)]; run.st.or -= c.prix;
    id = !c.jet || rnd() + rnd() + run.st[c.jet.stat] / 6 > c.jet.diff / 10 ? c.to : c.ko;
  }
}
console.log('Scènes :', Object.keys(book.scenes).length, '· mots :', mots);
console.log('Jamais visitées :', Object.keys(book.scenes).filter(k => !vues.has(k)).join(' ') || 'aucune');
console.log('Blocages :', [...blocages].join(' ') || 'aucun');
console.log('Fins :', fins, '· morts :', morts);
console.log('Victoires (joueur attentif) :', Object.entries(combats).map(([k, c]) => `${k} ${Math.round(100 * c.w / c.n)}% (${c.n})`).join(', '));
