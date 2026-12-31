/* Moteur narratif : parseur, état, combat. Aucune dépendance, aucun DOM. */
(function (root) {
  'use strict';
  const clone = o => JSON.parse(JSON.stringify(o));
  const STATS = ['force', 'agilite', 'sens', 'volonte'];
  const NOMS = { force: 'Force', agilite: 'Agilité', sens: 'Sens', volonte: 'Volonté' };
  const EMPL = ['arme', 'tenue', 'talisman'];

  function norm(t) { return String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }

  function parse(source, into) {
    const scenes = into || {};
    let s = null, lineNo = 0;
    for (const raw of source.split(/\r?\n/)) {
      lineNo++;
      const line = raw.trim();
      if (line.startsWith('//')) continue;
      let m;
      if ((m = line.match(/^===\s*([\w-]+)$/))) {
        if (scenes[m[1]]) throw new Error('Scène en double : ' + m[1]);
        s = scenes[m[1]] = { id: m[1], titre: '', decor: '', son: '', rythme: '', blocs: [], effets: [], choix: [], points: [], actions: [] };
        continue;
      }
      if (!s || !line) continue;
      if ((m = line.match(/^(titre|decor|son|rythme):\s*(.*)$/))) { s[m[1]] = m[2]; continue; }
      if ((m = line.match(/^\+(1?)\s+(\S+)\s*(.*)$/))) { s.effets.push({ once: !!m[1], op: m[2], args: m[3].split(/\s+/).filter(Boolean), n: s.effets.length }); continue; }
      if ((m = line.match(/^@\s*([\w-]+)\s*(?:\[si ([^\]]+)\])?\s*->\s*([\w-]+)$/))) { s.points.push({ id: m[1], cond: m[2] || '', to: m[3] }); continue; }
      if ((m = line.match(/^\*\s+(.*?)\s*->\s*([\w-]+)(?:\s*\/\s*([\w-]+))?$/))) {
        let label = m[1], cond = '', jet = null, prix = 0;
        label = label.replace(/\[si ([^\]]+)\]/, (_, c) => (cond = c.trim(), ''));
        label = label.replace(/\[jet (\w+) (\d+)\]/, (_, st, d) => { if (!STATS.includes(st)) throw new Error(s.id + ' : stat inconnue ' + st); jet = { stat: st, diff: +d }; return ''; });
        label = label.replace(/\[prix (\d+)\]/, (_, p) => (prix = +p, ''));
        s.choix.push({ label: label.trim(), cond, jet, prix, to: m[2], ko: m[3] || null });
        continue;
      }
      if ((m = line.match(/^!\s+(combat|mort|fin|aller|saisie|episode|asuivre|nom)\b\s*(.*)$/))) {
        const type = m[1], rest = m[2]; let a;
        if (type === 'combat') { a = rest.match(/^([\w-]+)\s*->\s*([\w-]+)(?:\s*\/\s*([\w-]+))?$/); s.actions.push({ type, ennemi: a[1], to: a[2], fuite: a[3] || null }); }
        else if (type === 'mort') s.actions.push({ type, texte: rest });
        else if (type === 'asuivre') s.actions.push({ type });
        else if (type === 'fin') { a = rest.match(/^([\w-]+)\s+(.*)$/); s.actions.push({ type, id: a[1], titre: a[2] }); }
        else if (type === 'episode' || type === 'nom') s.actions.push({ type, to: rest.replace(/^->\s*/, '') });
        else if (type === 'aller') { a = rest.match(/^(.*?)\s*->\s*([\w-]+)$/); s.actions.push({ type, cond: a[1], to: a[2] }); }
        else { a = rest.match(/^(.*?)\s*->\s*([\w-]+)\s*\/\s*([\w-]+)$/); s.actions.push({ type, reponses: a[1].split('|').map(norm), to: a[2], ko: a[3] }); }
        continue;
      }
      if (/^[!+=@]/.test(line) || /^\* /.test(line)) throw new Error('Ligne ' + lineNo + ' illisible : ' + line);
      let cond = '', text = line, type = 'p', qui = '';
      if ((m = text.match(/^\?\(([^)]+)\)\s*(.*)$/))) { cond = m[1]; text = m[2]; }
      if (text.startsWith('>>')) { type = 'pale'; text = text.slice(2).trim(); }
      else if (text.startsWith('>')) { type = 'sys'; text = text.slice(1).trim(); }
      else if (text.startsWith('%')) { type = 'fx'; text = text.slice(1).trim(); }
      else if ((m = text.match(/^(--|~)\s*([^:]{1,40}?)\s*:\s*(.*)$/))) { type = m[1] === '~' ? 'sms' : 'dit'; qui = m[2]; text = m[3]; }
      s.blocs.push({ type, cond, text, qui });
    }
    return scenes;
  }

  /* « #cendre » dans une réponse : le nombre de morts, en chiffres ou en lettres. */
  const LETTRES = ['ZERO', 'UN', 'DEUX', 'TROIS', 'QUATRE', 'CINQ', 'SIX', 'SEPT', 'HUIT', 'NEUF', 'DIX', 'ONZE', 'DOUZE', 'TREIZE', 'QUATORZE', 'QUINZE', 'SEIZE'];
  const repond = (a, v, meta) => a.reponses.some(r => r === 'CENDRE' ? v === String(meta.morts) || v === LETTRES[meta.morts] || v === LETTRES[meta.morts] + 'FOIS' || v === meta.morts + 'FOIS' : r === v);

  function newState(start) {
    return { scene: start, nom: '', pv: 22, pvmax: 22, mana: 0, manamax: 0, or: 0, xp: 0, niveau: 0, points: 0, rang: '',
      force: 1, agilite: 1, sens: 1, volonte: 1, comps: [], actives: [], offre: null, titres: [],
      equip: { arme: '', tenue: '', talisman: '' }, flags: {}, vars: {}, objets: {}, vu: {}, done: {} };
  }

  /* Conditions : "a & !b | obj:cle & heure>=3" (le | est le moins prioritaire) */
  function test(cond, st, meta) {
    if (!cond) return true;
    return cond.split('|').some(or => or.split('&').every(t => atom(t.trim(), st, meta)));
  }
  function atom(t, st, meta) {
    if (t[0] === '!') return !atom(t.slice(1), st, meta);
    let m;
    if ((m = t.match(/^(obj|vu|echo|comp|porte|titre):([\w-]+)$/))) {
      const k = m[2];
      return { obj: () => (st.objets[k] || 0) > 0, vu: () => !!st.vu[k], echo: () => !!meta.echos[k], comp: () => st.comps.includes(k),
        porte: () => Object.values(st.equip).includes(k), titre: () => st.titres.includes(k) }[m[1]]();
    }
    if ((m = t.match(/^([\w-]+)\s*(>=|<=|>|<|=)\s*(-?\d+)$/))) {
      const v = value(m[1], st, meta), n = +m[3];
      return { '>=': v >= n, '<=': v <= n, '>': v > n, '<': v < n, '=': v === n }[m[2]];
    }
    if (!/^[\w-]+$/.test(t)) throw new Error('Condition illisible : ' + t);
    return !!st.flags[t];
  }
  function value(k, st, meta) {
    if (k === 'cendre') return meta.morts;
    if (['pv', 'mana', 'or', 'niveau', ...STATS].includes(k)) return st[k];
    return st.vars[k] || 0;
  }

  /* Statistique réelle : base + équipement porté + titres. */
  function stat(k, st, book) {
    let v = st[k] || 0;
    for (const id of Object.values(st.equip)) if (id) v += ((book.objets[id] || {}).bonus || {})[k] || 0;
    for (const id of st.titres) v += ((book.titres[id] || {}).bonus || {})[k] || 0;
    return v;
  }
  const seuil = n => 20 + n * 22;

  function gagnerNiveau(st, out) {
    st.niveau++; st.points += 2; st.pvmax += 4; st.pv = st.pvmax; st.manamax += 1; st.mana = st.manamax;
    out.push({ k: 'niveau', t: 'Niveau ' + st.niveau });
  }
  const apprendre = (id, st) => { if (st.comps.includes(id)) return false; st.comps.push(id); if (st.actives.length < 3) st.actives.push(id); return true; };

  /* Applique un effet, renvoie les notifications à afficher. */
  function apply(e, st, meta, sceneId, book) {
    const out = [], a = e.args, n = +a[a.length - 1];
    if (e.once) { const k = sceneId + '#' + e.n; if (st.done[k]) return out; st.done[k] = 1; }
    const nom = id => (book.objets[id] || {}).nom || id;
    switch (e.op) {
      case 'set': st.flags[a[0]] = 1; break;
      case 'unset': delete st.flags[a[0]]; break;
      case 'echo': meta.echos[a[0]] = 1; break;
      case 'var': st.vars[a[0]] = (st.vars[a[0]] || 0) + n; break;
      case 'vaut': st.vars[a[0]] = n; break;
      case 'eveil': if (!st.niveau) { st.manamax = 5; st.mana = 5; gagnerNiveau(st, out); } break;
      case 'rang': st.rang = a[0]; out.push({ k: 'niveau', t: 'Rang ' + a[0] }); break;
      case 'xp':
        if (!st.niveau) break;
        st.xp += n; out.push({ k: 'xp', t: '+' + n + ' XP' });
        while (st.xp >= seuil(st.niveau)) { st.xp -= seuil(st.niveau); gagnerNiveau(st, out); }
        break;
      case 'pv': st.pv = Math.max(0, Math.min(st.pvmax, st.pv + n)); out.push({ k: n < 0 ? 'mal' : 'soin', t: (n > 0 ? '+' : '') + n + ' PV' }); break;
      case 'pvmax': st.pvmax = Math.max(1, st.pvmax + n); st.pv = Math.max(1, Math.min(st.pvmax, st.pv + Math.max(0, n))); out.push({ k: n < 0 ? 'mal' : 'soin', t: 'PV max ' + (n > 0 ? '+' : '') + n }); break;
      case 'mana': st.mana = Math.max(0, Math.min(st.manamax, st.mana + n)); break;
      case 'repos': st.pv = st.pvmax; st.mana = st.manamax; break;
      case 'or': st.or = Math.max(0, st.or + n); out.push({ k: 'or', t: (n > 0 ? '+' : '−') + Math.abs(n).toLocaleString('fr-FR') + ' €' }); break;
      case 'force': case 'agilite': case 'sens': case 'volonte': st[e.op] += n; out.push({ k: 'niveau', t: NOMS[e.op] + ' ' + (n > 0 ? '+' : '') + n }); break;
      case 'obj': {
        const o = book.objets[a[0]]; if (o && o.type !== 'conso' && st.objets[a[0]]) break; /* les objets uniques ne s'empilent pas */
        st.objets[a[0]] = (st.objets[a[0]] || 0) + (a.length > 1 ? n : 1);
        if (o && EMPL.includes(o.type) && !st.equip[o.type]) st.equip[o.type] = a[0];
        out.push({ k: 'obj', t: nom(a[0]), id: a[0] }); break;
      }
      case 'perd': if (st.objets[a[0]]) { if (!--st.objets[a[0]]) { delete st.objets[a[0]]; for (const p of EMPL) if (st.equip[p] === a[0]) st.equip[p] = ''; } out.push({ k: 'perd', t: 'Perdu : ' + nom(a[0]) }); } break;
      case 'comp': if (apprendre(a[0], st)) out.push({ k: 'niveau', t: 'Compétence : ' + book.competences[a[0]].nom }); break;
      case 'offre': st.offre = a.filter(id => !st.comps.includes(id)); if (!st.offre.length) st.offre = null; break;
      case 'titre': if (!st.titres.includes(a[0])) { st.titres.push(a[0]); out.push({ k: 'niveau', t: 'Titre : ' + book.titres[a[0]].nom }); } break;
      case 'seuil': break;
      default: throw new Error('Effet inconnu : ' + e.op);
    }
    return out;
  }

  /* Entrée dans une scène : effets, redirections, point de retour. */
  function enter(id, run, book) {
    const notes = [];
    for (let i = 0; i < 20; i++) {
      const s = book.scenes[id];
      if (!s) throw new Error('Scène introuvable : ' + id);
      const redir = s.actions.find(a => a.type === 'aller' && test(a.cond, run.st, run.meta));
      if (redir) { id = redir.to; continue; }
      run.st.scene = id;
      /* les paragraphes conditionnels sont évalués AVANT les effets de la scène */
      const blocs = s.blocs.filter(b => test(b.cond, run.st, run.meta));
      let check = false;
      for (const e of s.effets) { notes.push(...apply(e, run.st, run.meta, id, book)); if (e.op === 'seuil') check = true; }
      run.st.vu[id] = 1;
      if (check) run.check = clone(run.st);
      return { scene: s, blocs, notes };
    }
    throw new Error('Boucle de redirection : ' + id);
  }

  function die(run) {
    run.meta.morts++;
    const nom = run.st.nom;
    run.st = clone(run.check || newState(run.start));
    run.st.nom = run.st.nom || nom;
    return run.st.scene;
  }

  /* ---------- Combat ----------
     Intentions : lourd (esquiver) · rapide (parer) · garde (feinter) · sort (frapper) */
  function pick(e, tour, rnd) {
    if (e.phases && tour.pv <= e.pv / 2) { const p = e.phases; return e.coups[p[tour.n % p.length]]; }
    if (e.ordre) return e.coups[e.ordre[tour.n % e.ordre.length]];
    return e.coups[Math.floor((rnd || Math.random)() * e.coups.length)];
  }
  function startFight(id, book) {
    const e = book.ennemis[id];
    return { id, e, pv: e.pv, tour: 0, elan: false, marque: 0, lent: 0, garde: 0, recharge: {}, intent: pick(e, { n: 0, pv: e.pv }) };
  }
  function turn(f, action, st, book, rnd) {
    rnd = rnd || Math.random;
    const S = k => stat(k, st, book), t = f.intent.type, log = [];
    let deal = 0, take = f.intent.deg || 0, fled = false;
    const arme = (book.objets[st.equip.arme] || {}).deg || 0;
    let armure = 0; for (const id of Object.values(st.equip)) armure += (book.objets[id] || {}).armure || 0;
    const elan = f.elan ? 2 : 1; const roll = () => Math.floor(rnd() * 3);
    f.recharge = f.recharge || {};
    const [genre, cle] = action.split(':');
    if (genre === 'comp') {
      const c = book.competences[cle];
      if (!c || !st.comps.includes(cle)) return { log: ['Rien ne vient.'], refus: true };
      if (st.mana < c.mana) return { log: ['Tu n\'as plus assez de force pour ça.'], refus: true };
      if ((f.recharge[cle] || 0) > 0) return { log: ['Pas encore.'], refus: true };
      st.mana -= c.mana; f.recharge[cle] = (c.recharge || 0) + 1;
      if (c.dit) log.push(c.dit);
      if (c.deg) {
        deal = c.deg[0] + Math.floor(S(c.stat) * c.deg[1]) + (c.arme ? arme : 0);
        if (f.marque && c.consomme) { deal = Math.floor(deal * (1.5 + f.marque * .25)); f.marque = 0; log.push('La marque se referme d\'un coup.'); }
        if (t === 'garde' && !c.perce) deal = Math.floor(deal / 2);
        deal *= elan; f.elan = false;
      }
      if (c.elem && f.e.faible === c.elem) { deal = Math.floor(deal * 1.6); log.push(f.e.ditFaible || 'Le coup porte, bien plus fort que prévu.'); }
      if (c.elem && f.e.resiste === c.elem) { deal = Math.floor(deal / 2); log.push(f.e.ditResiste || 'Cela glisse sur lui.'); }
      if (c.bloque && c.bloque.includes(t)) take = 0;
      if (c.marque) f.marque = Math.min(3, f.marque + c.marque);
      if (c.lent) f.lent = c.lent + 1;
      if (c.garde) f.garde = c.garde + 1;
      if (c.ouvre) f.elan = true;
      if (c.soin) st.pv = Math.min(st.pvmax, st.pv + c.soin + S(c.stat || 'volonte'));
    } else if (genre === 'objet') {
      const o = book.objets[cle];
      if (!o || !st.objets[cle]) return { log: ['Ta main ne trouve rien.'], refus: true };
      if (!--st.objets[cle]) delete st.objets[cle];
      if (o.soin) { st.pv = Math.min(st.pvmax, st.pv + o.soin); log.push('Ça a un goût de fer et de menthe. La plaie se referme.'); }
      if (o.mana) { st.mana = Math.min(st.manamax, st.mana + o.mana); log.push('Un grand froid te monte derrière les yeux.'); }
      if (o.degats) { deal = o.degats; if (f.e.faible === o.elem) { deal = Math.floor(deal * 1.6); log.push(f.e.ditFaible || 'Le coup porte.'); } take = Math.floor(take / 2); }
    } else {
      f.elan = false;
      if (action === 'frapper') {
        deal = (2 + S('force') + arme + roll()) * elan;
        if (t === 'garde') { deal = Math.floor(deal / 3); log.push('Ton coup s\'écrase contre sa garde.'); }
        if (t === 'sort') { take = 0; log.push('Tu le frappes au milieu du geste. Ce qu\'il préparait retombe.'); }
      } else if (action === 'feinter') {
        deal = (1 + S('agilite') + arme + roll()) * elan;
        if (t === 'garde') { deal += 4; take = 0; log.push('Il suit ta main gauche. C\'est la droite qui entre.'); }
      } else if (action === 'parer') {
        if (t === 'rapide') { take = 0; deal = 2 + S('force') + Math.floor(arme / 2); log.push('Métal contre métal. Tu rends aussitôt.'); }
        else if (t === 'lourd') { take = Math.ceil(take * .7); log.push('Tes bras plient sous le choc.'); }
        else if (t === 'sort') log.push('Il n\'y avait rien à parer.');
        else log.push('Tu attends. Il attend aussi.');
      } else if (action === 'esquiver') {
        if (t === 'lourd') { take = 0; f.elan = true; log.push('Le coup s\'enfonce là où tu étais. Il lui faut le temps de le retirer.'); }
        else if (t === 'rapide') { if (rnd() < .2 + S('agilite') * .07) { take = 0; log.push('Il te manque d\'un cheveu.'); } else log.push('Il corrige sa trajectoire.'); }
        else if (t === 'sort') log.push('Tu as beau tourner, ça te suit.');
        else log.push('Tu tournes autour de lui.');
      } else if (action === 'fuir') { fled = true; take = t === 'garde' ? 0 : Math.ceil(take / 2); }
      if (action === 'frapper' && (t === 'lourd' || t === 'rapide')) { take = Math.ceil(take * 1.35); log.push('Vous frappez ensemble. Il est plus lourd que toi.'); }
    }
    f.pv = Math.max(0, f.pv - deal);
    if (f.pv > 0 && take > 0) {
      if (f.lent) take = Math.ceil(take * .65);
      if (f.garde) take = Math.ceil(take * .5);
      take = Math.max(1, take - armure); st.pv = Math.max(0, st.pv - take); log.push('Tu encaisses. −' + take + ' PV.');
    } else take = 0;
    for (const k in f.recharge) if (f.recharge[k] > 0) f.recharge[k]--;
    if (f.lent) f.lent--; if (f.garde) f.garde--;
    f.tour++;
    const joue = t; f.intent = pick(f.e, { n: f.tour, pv: f.pv }, rnd);
    return { log, deal, take, fled, joue, win: f.pv <= 0, lose: st.pv <= 0 };
  }

  const API = { parse, newState, test, apply, enter, die, startFight, turn, norm, seuil, clone, stat, STATS, NOMS, EMPL, apprendre, repond };
  if (typeof module !== 'undefined') module.exports = API; else root.Engine = API;
})(this);
