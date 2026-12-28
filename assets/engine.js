/* Moteur narratif : parseur + état. Aucune dépendance, aucun DOM. */
(function (root) {
  'use strict';
  const clone = o => JSON.parse(JSON.stringify(o));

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
        s = scenes[m[1]] = { id: m[1], titre: '', decor: '', son: '', blocs: [], effets: [], choix: [], actions: [] };
        continue;
      }
      if (!s || !line) continue;
      if ((m = line.match(/^(titre|decor|son):\s*(.*)$/))) { s[m[1]] = m[2]; continue; }
      if ((m = line.match(/^\+(1?)\s+(\S+)\s*(.*)$/))) { s.effets.push({ once: !!m[1], op: m[2], args: m[3].split(/\s+/).filter(Boolean), n: s.effets.length }); continue; }
      if ((m = line.match(/^\*\s+(.*?)\s*->\s*([\w-]+)(?:\s*\/\s*([\w-]+))?$/))) {
        let label = m[1], cond = '', jet = null, prix = 0;
        label = label.replace(/\[si ([^\]]+)\]/, (_, c) => (cond = c.trim(), ''));
        label = label.replace(/\[jet (vigueur|adresse|esprit) (\d+)\]/, (_, st, d) => (jet = { stat: st, diff: +d }, ''));
        label = label.replace(/\[prix (\d+)\]/, (_, p) => (prix = +p, ''));
        s.choix.push({ label: label.trim(), cond, jet, prix, to: m[2], ko: m[3] || null });
        continue;
      }
      if ((m = line.match(/^!\s+(combat|mort|fin|aller|saisie)\s+(.*)$/))) {
        const type = m[1], rest = m[2]; let a;
        if (type === 'combat') { a = rest.match(/^([\w-]+)\s*->\s*([\w-]+)(?:\s*\/\s*([\w-]+))?$/); s.actions.push({ type, ennemi: a[1], to: a[2], fuite: a[3] || null }); }
        else if (type === 'mort') s.actions.push({ type, texte: rest });
        else if (type === 'fin') { a = rest.match(/^([\w-]+)\s+(.*)$/); s.actions.push({ type, id: a[1], titre: a[2] }); }
        else if (type === 'aller') { a = rest.match(/^(.*?)\s*->\s*([\w-]+)$/); s.actions.push({ type, cond: a[1], to: a[2] }); }
        else { a = rest.match(/^(.*?)\s*->\s*([\w-]+)\s*\/\s*([\w-]+)$/); s.actions.push({ type, reponses: a[1].split('|').map(norm), to: a[2], ko: a[3] }); }
        continue;
      }
      if (/^(\* |[!+=])/.test(line)) throw new Error('Ligne ' + lineNo + ' illisible : ' + line);
      let cond = '', text = line;
      if ((m = text.match(/^\?\(([^)]+)\)\s*(.*)$/))) { cond = m[1]; text = m[2]; }
      let type = 'p';
      if (text.startsWith('>')) { type = 'sys'; text = text.slice(1).trim(); }
      s.blocs.push({ type, cond, text });
    }
    return scenes;
  }

  function norm(t) { return String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }

  function newState(start) {
    return { scene: start, pv: 24, pvmax: 24, encre: 4, encremax: 4, or: 3, xp: 0, niveau: 1, points: 0,
      vigueur: 1, adresse: 1, esprit: 1, classe: '', flags: {}, vars: {}, objets: {}, vu: {}, done: {} };
  }

  /* Conditions : "a & !b | obj:cle & heure>=3" (le | est le moins prioritaire) */
  function test(cond, st, meta) {
    if (!cond) return true;
    return cond.split('|').some(or => or.split('&').every(t => atom(t.trim(), st, meta)));
  }
  function atom(t, st, meta) {
    if (t[0] === '!') return !atom(t.slice(1), st, meta);
    let m;
    if ((m = t.match(/^obj:([\w-]+)$/))) return (st.objets[m[1]] || 0) > 0;
    if ((m = t.match(/^classe:([\w-]+)$/))) return st.classe === m[1];
    if ((m = t.match(/^vu:([\w-]+)$/))) return !!st.vu[m[1]];
    if ((m = t.match(/^echo:([\w-]+)$/))) return !!meta.echos[m[1]];
    if ((m = t.match(/^([\w-]+)\s*(>=|<=|>|<|=)\s*(-?\d+)$/))) {
      const v = value(m[1], st, meta), n = +m[3];
      return { '>=': v >= n, '<=': v <= n, '>': v > n, '<': v < n, '=': v === n }[m[2]];
    }
    return !!st.flags[t];
  }
  function value(k, st, meta) {
    if (k === 'cendre') return meta.morts;
    if (['pv', 'encre', 'or', 'niveau', 'vigueur', 'adresse', 'esprit'].includes(k)) return st[k];
    return st.vars[k] || 0;
  }

  const seuil = n => 20 + (n - 1) * 25;

  /* Applique un effet, renvoie les notifications à afficher. */
  function apply(e, st, meta, sceneId, book) {
    const out = [], a = e.args, n = +a[a.length - 1];
    if (e.once) { const k = sceneId + '#' + e.n; if (st.done[k]) return out; st.done[k] = 1; }
    const nom = id => (book.objets[id] || {}).nom || id;
    switch (e.op) {
      case 'set': st.flags[a[0]] = 1; break;
      case 'unset': delete st.flags[a[0]]; break;
      case 'echo': if (!meta.echos[a[0]]) { meta.echos[a[0]] = 1; out.push({ k: 'echo', t: 'Écho gravé : même la mort ne te le reprendra pas.' }); } break;
      case 'var': st.vars[a[0]] = (st.vars[a[0]] || 0) + n; break;
      case 'vaut': st.vars[a[0]] = n; break;
      case 'xp':
        st.xp += n; out.push({ k: 'xp', t: '+' + n + ' XP' });
        while (st.xp >= seuil(st.niveau)) {
          st.xp -= seuil(st.niveau); st.niveau++; st.points++; st.pvmax += 4; st.pv = st.pvmax; st.encremax += 1; st.encre = st.encremax;
          out.push({ k: 'niveau', t: 'Niveau ' + st.niveau + ' ! Un point à répartir dans le Grimoire.' });
        } break;
      case 'pv': st.pv = Math.max(0, Math.min(st.pvmax, st.pv + n)); out.push({ k: n < 0 ? 'mal' : 'soin', t: (n > 0 ? '+' : '') + n + ' PV' }); break;
      case 'pvmax': st.pvmax += n; st.pv += n; out.push({ k: 'soin', t: 'PV max +' + n }); break;
      case 'encre': st.encre = Math.max(0, Math.min(st.encremax, st.encre + n)); out.push({ k: 'encre', t: (n > 0 ? '+' : '') + n + ' Encre' }); break;
      case 'repos': st.pv = st.pvmax; st.encre = st.encremax; out.push({ k: 'soin', t: 'Forces restaurées' }); break;
      case 'or': st.or = Math.max(0, st.or + n); out.push({ k: 'or', t: (n > 0 ? '+' : '') + n + ' sous' }); break;
      case 'vigueur': case 'adresse': case 'esprit': st[e.op] += n; out.push({ k: 'niveau', t: e.op + ' +' + n }); break;
      case 'obj': st.objets[a[0]] = (st.objets[a[0]] || 0) + 1; out.push({ k: 'obj', t: 'Obtenu : ' + nom(a[0]) }); break;
      case 'perd': if (st.objets[a[0]]) { st.objets[a[0]]--; if (!st.objets[a[0]]) delete st.objets[a[0]]; out.push({ k: 'obj', t: 'Perdu : ' + nom(a[0]) }); } break;
      case 'classe': {
        const c = book.classes[a[0]]; st.classe = a[0];
        Object.assign(st, { vigueur: c.vigueur, adresse: c.adresse, esprit: c.esprit, pv: c.pv, pvmax: c.pv, encre: c.encre, encremax: c.encre });
        out.push({ k: 'niveau', t: 'Voie choisie : ' + c.nom }); break;
      }
      case 'codex': if (!meta.codex[a[0]]) { meta.codex[a[0]] = 1; out.push({ k: 'codex', t: 'Codex : ' + book.codex[a[0]].t }); } break;
      case 'succes': if (!meta.succes[a[0]]) { meta.succes[a[0]] = 1; out.push({ k: 'succes', t: 'Succès : ' + book.succes[a[0]].t }); } break;
      case 'veilleuse': out.push({ k: 'veilleuse', t: 'Veilleuse allumée (point de retour)' }); break;
      default: throw new Error('Effet inconnu : ' + e.op);
    }
    return out;
  }

  /* Entrée dans une scène : effets, redirections, checkpoint. */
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
      for (const e of s.effets) { notes.push(...apply(e, run.st, run.meta, id, book)); if (e.op === 'veilleuse') check = true; }
      run.st.vu[id] = 1;
      if (check) run.check = clone(run.st);
      return { scene: s, blocs, notes };
    }
    throw new Error('Boucle de redirection : ' + id);
  }

  function die(run) {
    run.meta.morts++;
    run.st = clone(run.check || newState(run.start));
    return run.st.scene;
  }

  /* ---------- Combat ---------- */
  function startFight(id, book) {
    const e = book.ennemis[id];
    return { id, e, pv: e.pv, tour: 0, elan: false, intent: pick(e, 0) };
  }
  function pick(e, tour, rnd) {
    if (e.ordre) return e.coups[e.ordre[tour % e.ordre.length]];
    return e.coups[Math.floor((rnd || Math.random)() * e.coups.length)];
  }
  /* Intentions : lourd (esquiver) · rapide (parer) · garde (feinter) · sort (frapper pour interrompre) */
  function turn(f, action, st, book, rnd) {
    rnd = rnd || Math.random;
    const t = f.intent.type, log = [];
    let deal = 0, take = f.intent.deg || 0, fled = false;
    const arme = st.objets.lame_grise ? 3 : st.objets.hachette ? 2 : st.objets.couteau ? 1 : 0;
    const armure = st.objets.cuir ? 1 : 0;
    const elan = f.elan ? 2 : 1; f.elan = false;
    const roll = () => Math.floor(rnd() * 3);
    if (action === 'frapper') {
      deal = (2 + st.vigueur + arme + roll()) * elan;
      if (t === 'garde') { deal = Math.floor(deal / 3); log.push('Ta frappe s\'écrase sur sa garde.'); }
      if (t === 'sort') { take = 0; log.push('Ton coup brise l\'incantation.'); }
    } else if (action === 'feinter') {
      deal = (2 + st.adresse + arme + roll()) * elan;
      if (t === 'garde') { deal += 3; take = 0; log.push('La feinte passe sous sa garde.'); }
    } else if (action === 'parer') {
      if (t === 'rapide') { take = 0; deal = 2 + st.vigueur + Math.floor(arme / 2); log.push('Parade nette, riposte immédiate.'); }
      else if (t === 'lourd') { take = Math.ceil(take * 0.6); log.push('La parade plie sous le choc.'); }
      else if (t === 'sort') log.push('On ne pare pas des mots.');
      else log.push('Tu attends. Lui aussi.');
    } else if (action === 'esquiver') {
      if (t === 'lourd') { take = 0; f.elan = true; log.push('Tu glisses hors de portée. Il est ouvert : prochain coup doublé.'); }
      else if (t === 'rapide') { if (rnd() < 0.25 + st.adresse * 0.1) { take = 0; log.push('Esquivé de justesse.'); } else log.push('Trop vif pour toi.'); }
      else if (t === 'sort') log.push('Le sort te suit.');
      else log.push('Tu tournes autour de lui.');
    } else if (action === 'talent') {
      if (st.encre < 3) return { log: ['Pas assez d\'Encre.'], refus: true };
      st.encre -= 3;
      if (st.classe === 'lame') { deal = (7 + st.vigueur * 2 + arme) * elan; log.push('FENDOIR. La garde ne compte plus.'); if (t === 'sort') take = 0; }
      else if (st.classe === 'ombre') { deal = (4 + st.adresse * 2 + arme) * elan; take = 0; f.elan = true; log.push('PAS DE CÔTÉ. Tu n\'étais déjà plus là.'); }
      else { deal = (5 + st.esprit * 2) * elan; if (t === 'sort' || t === 'rapide') take = 0; log.push('RATURE. Une ligne noire barre sa chair.'); }
    } else if (action === 'potion') {
      if (!st.objets.tonique) return { log: ['Aucun tonique.'], refus: true };
      st.objets.tonique--; if (!st.objets.tonique) delete st.objets.tonique;
      st.pv = Math.min(st.pvmax, st.pv + 14); log.push('Le tonique brûle, puis répare. +14 PV');
    } else if (action === 'sel') {
      if (!st.objets.sel) return { log: ['Plus de sel.'], refus: true };
      st.objets.sel--; if (!st.objets.sel) delete st.objets.sel;
      if (f.e.creux) { deal = 12; take = 0; log.push('Le sel béni le fait hurler.'); } else log.push('Il cligne des yeux. C\'est tout.');
    } else if (action === 'fuir') {
      fled = true; take = t === 'garde' ? 0 : Math.ceil(take / 2);
    }
    if (action === 'frapper' && (t === 'lourd' || t === 'rapide')) { take = Math.ceil(take * 1.4); log.push('Tu frappes au pire moment : tu t\'empales sur son élan.'); }
    f.pv = Math.max(0, f.pv - deal);
    if (deal) log.push(f.e.nom + ' perd ' + deal + ' PV.');
    if (f.pv > 0 && take > 0) { take = Math.max(1, take - armure); st.pv = Math.max(0, st.pv - take); log.push('Tu perds ' + take + ' PV.'); } else take = 0;
    f.tour++;
    f.intent = pick(f.e, f.tour, rnd);
    return { log, deal, take, fled, win: f.pv <= 0, lose: st.pv <= 0 };
  }

  const API = { parse, newState, test, apply, enter, die, startFight, turn, norm, seuil, clone };
  if (typeof module !== 'undefined') module.exports = API; else root.Engine = API;
})(this);
