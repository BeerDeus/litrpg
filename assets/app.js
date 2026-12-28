/* Interface : bibliothèque, lecture, dés, combat, grimoire, sauvegarde. */
(function () {
  'use strict';
  const E = window.Engine, $ = s => document.querySelector(s), vue = $('#vue');
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const md = t => esc(t).replace(/\*([^*]+)\*/g, '<em>$1</em>');
  const CLE = 'registres-v1';
  let biblio = [], book = null, run = null, memoire = lire(), timerSync = 0;

  function lire() { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch (e) { return {}; } }
  const metaNeuve = () => ({ morts: 0, echos: {}, codex: {}, succes: {}, fins: {}, journal: [], notes: '' });

  function sauver() {
    if (book && run) memoire[book.id] = { run: { st: run.st, check: run.check, start: run.start, view: run.view, combat: run.combat }, meta: run.meta };
    memoire.maj = Date.now();
    try { localStorage.setItem(CLE, JSON.stringify(memoire)); } catch (e) { }
    if (memoire.cle) { clearTimeout(timerSync); timerSync = setTimeout(envoyer, 1500); }
  }
  async function api(body) {
    const r = await fetch('save.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json(); if (!r.ok) throw new Error(j.erreur || r.status); return j;
  }
  function envoyer() { const { cle, ...d } = memoire; return api({ action: 'ecrire', cle, donnees: d }).catch(() => note('veilleuse', 'Synchro impossible (sauvegarde locale OK)')); }
  async function tirer(cle, force) {
    const { donnees } = await api({ action: 'lire', cle });
    if (force || (donnees.maj || 0) > (memoire.maj || 0)) { memoire = { ...donnees, cle }; localStorage.setItem(CLE, JSON.stringify(memoire)); return true; }
    return false;
  }
  async function hacher(code) {
    const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('registres:' + code));
    return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
  }

  const fichier = async (u, json) => { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw new Error(u + ' : ' + r.status); return json ? r.json() : r.text(); };

  async function charger(id) {
    const base = 'books/' + id + '/';
    const m = await fichier(base + 'meta.json', true);
    m.id = id; m.scenes = {};
    (await Promise.all(m.fichiers.map(f => fichier(base + f)))).forEach(t => E.parse(t, m.scenes));
    return m;
  }

  /* ---------- Bibliothèque ---------- */
  function accueil() {
    book = null; run = null; $('#barre').hidden = true; Son.ambiance('');
    vue.innerHTML = `<h1>Les Registres de Cendre</h1><p class="centre petit">Des livres dont tu es le héros. Et parfois la victime.</p>` +
      biblio.map(b => {
        const s = memoire[b.id];
        return `<section class="tome"><figure>${Art.scene(b.decor)}</figure><div><h2>${esc(b.titre)}</h2><p>${esc(b.synopsis)}</p>
          ${s ? `<p class="petit">Morts : ${s.meta.morts} · Fins découvertes : ${Object.keys(s.meta.fins).length}/${b.fins}</p>` : ''}
          <div class="choix">${s && s.run.view ? `<button class="principal" data-jouer="${b.id}">Reprendre</button><button data-neuf="${b.id}">Recommencer (en gardant les Échos)</button>` : `<button class="principal" data-jouer="${b.id}">Ouvrir le registre</button>`}</div></div></section>`;
      }).join('') +
      `<article><h3>Synchronisation</h3><p class="petit">Choisis un code secret (long) pour retrouver ta partie sur un autre appareil.${memoire.cle ? ' ✔ Active.' : ''}</p>
      <input id="code" type="password" placeholder="Code secret" autocomplete="off"><div class="rangee"><button data-ui="lier">Activer / récupérer</button></div></article>`;
    scrollTo(0, 0);
  }

  async function jouer(id, neuf) {
    vue.innerHTML = '<p class="centre" style="padding-top:40vh">Le Greffe tourne les pages…</p>';
    try { book = await charger(id); } catch (e) { vue.innerHTML = `<article><p>Chargement impossible : ${esc(e.message)}</p></article>`; return; }
    const s = memoire[id];
    const meta = s ? Object.assign(metaNeuve(), s.meta) : metaNeuve();
    run = (s && !neuf && s.run.view) ? { ...s.run, meta } : { st: E.newState(book.debut), check: null, start: book.debut, meta };
    $('#barre').hidden = false;
    if (!run.view || !book.scenes[run.st.scene]) aller(run.st.scene in book.scenes ? run.st.scene : book.debut);
    else afficher(false);
  }

  /* ---------- Lecture ---------- */
  function aller(id) {
    const dejaVu = !!(run.meta.lu = run.meta.lu || {})[book.scenes[id] ? id : ''];
    const r = E.enter(id, run, book);
    run.meta.lu[r.scene.id] = 1;
    run.view = { blocs: r.blocs.map(b => r.scene.blocs.indexOf(b)), dejaVu };
    run.combat = null;
    sauver(); afficher(true);
    r.notes.forEach((n, i) => setTimeout(() => note(n.k, n.t), 250 + i * 450));
  }

  function jauges() {
    const s = run.st;
    $('#jauges').innerHTML = `<span class="jauge">❤<b><i style="width:${100 * s.pv / s.pvmax}%"></i></b>${s.pv}/${s.pvmax}</span>
      <span class="jauge encre">✒<b><i style="width:${100 * s.encre / s.encremax}%"></i></b>${s.encre}/${s.encremax}</span><span>🪙 ${s.or}</span><span>Niv. ${s.niveau}</span>`;
    $('#pastille').hidden = !s.points;
  }

  const chance = (stat, diff) => { let ok = 0; for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (a + b + stat >= diff) ok++; return Math.round(ok / 36 * 100); };

  function afficher(haut) {
    const s = book.scenes[run.st.scene];
    jauges(); Son.ambiance(s.son || run.son); if (s.son) run.son = s.son;
    if (run.combat) return combat();
    const mort = run.st.pv <= 0 ? { texte: 'Une blessure de trop. Personne n\'a noté laquelle.' } : s.actions.find(a => a.type === 'mort'), fin = s.actions.find(a => a.type === 'fin'),
      cbt = s.actions.find(a => a.type === 'combat'), saisie = s.actions.find(a => a.type === 'saisie');
    const blocs = run.view.blocs.map(i => s.blocs[i]).filter(Boolean);
    let html = (s.decor ? `<figure>${Art.scene(s.decor)}</figure>` : '') + `<article class="${run.view.dejaVu ? 'dejalu' : ''}">` + (s.titre ? `<h2>${md(s.titre)}</h2>` : '') +
      blocs.map((b, i) => b.type === 'sys' ? `<div class="sys" style="animation-delay:${i * .18}s">${md(b.text)}</div>` : `<p style="animation-delay:${i * .18}s">${md(b.text)}</p>`).join('');
    html += '<div class="choix">';
    if (mort) html += `<button class="principal" data-mort>…</button>`;
    else if (fin) html += `<button class="principal" data-fin>Clore le registre</button>`;
    else if (cbt) html += `<button class="principal" data-combat>⚔ Combattre : ${esc(book.ennemis[cbt.ennemi].nom)}</button>`;
    else {
      if (saisie) html += `<input id="saisie" autocomplete="off" autocapitalize="characters" placeholder="Écris ta réponse…"><button class="principal" data-saisie>Inscrire</button>`;
      s.choix.forEach((c, i) => {
        if (!E.test(c.cond, run.st, run.meta)) return;
        const infos = [];
        if (c.jet) infos.push(`🎲 ${c.jet.stat} ${c.jet.diff} — ${chance(run.st[c.jet.stat], c.jet.diff)} %`);
        if (c.prix) infos.push(`🪙 ${c.prix} sous`);
        if (/echo:/.test(c.cond)) infos.push('✦ Ce que la mort t\'a appris');
        else if (/classe:/.test(c.cond)) infos.push('✦ Ta voie');
        html += `<button data-choix="${i}" class="${/echo:|classe:/.test(c.cond) ? 'savoir' : ''}" ${c.prix > run.st.or ? 'disabled' : ''}>${md(c.label)}${infos.length ? `<small>${infos.join(' · ')}</small>` : ''}</button>`;
      });
    }
    vue.innerHTML = html + '</div></article>';
    const m = vue.querySelector('[data-mort]'); if (m) m.textContent = 'Et le noir se referme…';
    if (haut) scrollTo({ top: 0 });
  }

  function choisir(i) {
    const s = book.scenes[run.st.scene], c = s.choix[i];
    run.meta.journal.push({ s: s.titre || s.id, c: c.label }); if (run.meta.journal.length > 400) run.meta.journal.shift();
    run.st.or -= c.prix;
    if (!c.jet) return aller(c.to);
    const a = 1 + Math.floor(Math.random() * 6), b = 1 + Math.floor(Math.random() * 6), total = a + b + run.st[c.jet.stat], ok = total >= c.jet.diff;
    /* le résultat est appliqué et sauvegardé avant l'animation : pas de relance en rechargeant */
    const cible = ok ? c.to : c.ko;
    aller(cible);
    Son.fx('de');
    ouvrir(`<div class="des">${'⚀⚁⚂⚃⚄⚅'[a - 1]}${'⚀⚁⚂⚃⚄⚅'[b - 1]}</div><h2>${ok ? 'Réussite' : 'Échec'}</h2><p class="centre">${a} + ${b} + ${run.st[c.jet.stat]} (${c.jet.stat}) = <b>${total}</b> / ${c.jet.diff}</p><div class="choix"><button class="principal" data-ui="fermer">Continuer</button></div>`);
  }

  function repondre() {
    const s = book.scenes[run.st.scene], a = s.actions.find(x => x.type === 'saisie'), v = E.norm($('#saisie').value);
    if (!v) return;
    aller(a.reponses.includes(v) ? a.to : a.ko);
  }

  /* ---------- Combat ---------- */
  function commencer() {
    const a = book.scenes[run.st.scene].actions.find(x => x.type === 'combat');
    const f = E.startFight(a.ennemi, book);
    run.combat = { id: f.id, pv: f.pv, tour: 0, elan: false, intent: f.intent, log: [], to: a.to, fuite: a.fuite };
    sauver(); combat(); scrollTo({ top: 0 });
  }
  function combat() {
    const c = run.combat, e = book.ennemis[c.id], s = run.st;
    const talent = { lame: 'Fendoir', ombre: 'Pas de côté', encrier: 'Rature' }[s.classe] || 'Talent';
    const b = (a, n, d, off) => `<button data-action="${a}" ${off ? 'disabled' : ''}>${n}<span class="petit">${d}</span></button>`;
    jauges();
    vue.innerHTML = `<figure id="ennemi">${Art.ennemi(e.art)}</figure><div class="combat"><h2>${esc(e.nom)}</h2>
      <div class="jauge" style="justify-content:center;font-size:14px"><b style="width:220px"><i style="width:${100 * c.pv / e.pv}%"></i></b>${c.pv}/${e.pv}</div>
      <p class="intention">${esc(c.intent.tell)}</p>
      <div class="actions">${b('frapper', 'Frapper', 'Dégâts directs')}${b('feinter', 'Feinter', 'Adresse')}${b('parer', 'Parer', 'Et riposter')}${b('esquiver', 'Esquiver', 'Se dérober')}
      ${s.classe ? b('talent', talent, '3 Encre', s.encre < 3) : ''}${s.objets.tonique ? b('potion', 'Tonique ×' + s.objets.tonique, '+14 PV') : ''}${s.objets.sel ? b('sel', 'Sel béni ×' + s.objets.sel, 'Contre les creux') : ''}${c.fuite ? b('fuir', 'Fuir', 'Coûte du sang') : ''}</div>
      <div class="journal">${c.log.map(esc).join('<br>')}</div></div>`;
  }
  function agir(action) {
    const c = run.combat, f = { ...c, e: book.ennemis[c.id] };
    const r = E.turn(f, action, run.st, book);
    if (r.refus) return note('encre', r.log[0]);
    Object.assign(c, { pv: f.pv, tour: f.tour, elan: f.elan, intent: f.intent, log: r.log });
    Son.fx(r.take ? 'mal' : 'coup');
    if (r.lose) { run.combat = null; return mourir(book.ennemis[c.id].epitaphe); }
    if (r.fled) { const vers = c.fuite; run.combat = null; return aller(vers); }
    if (r.win) {
      const e = book.ennemis[c.id], vers = c.to; run.combat = null;
      E.apply({ op: 'xp', args: [String(e.xp)] }, run.st, run.meta, '', book).forEach((n, i) => setTimeout(() => note(n.k, n.t), i * 400));
      return aller(vers);
    }
    sauver(); combat();
    if (r.take) { const el = $('#ennemi'); el.classList.add('secoue'); }
  }

  function mourir(texte) {
    E.die(run);
    const gagne = id => E.apply({ op: 'succes', args: [id] }, run.st, run.meta, '', book).forEach(n => note(n.k, n.t));
    gagne('mort1'); if (run.meta.morts >= 10) gagne('mort10');
    Son.fx('mort');
    /* on repart de la veilleuse : la scène est réaffichée sans réappliquer ses effets */
    const s = book.scenes[run.st.scene];
    run.view = { blocs: s.blocs.map((b, i) => E.test(b.cond, run.st, run.meta) ? i : -1).filter(i => i >= 0), dejaVu: true };
    run.combat = null; sauver(); jauges();
    vue.innerHTML = `<div class="mort"><h2>Tu es mort</h2><p><em>${esc(texte || '')}</em></p><div class="sys">Mort n° ${run.meta.morts}. La veilleuse se souvient de toi. Tes Échos restent gravés, le reste est repris.</div>
      <div class="choix"><button class="principal" data-ui="revenir">Rouvrir les yeux</button></div></div>`;
    scrollTo(0, 0);
  }

  function rapport() {
    const m = run.meta;
    return `RAPPORT DE LECTURE — ${book.titre}\nMorts : ${m.morts} · Niveau ${run.st.niveau} · Voie : ${run.st.classe}\nFins : ${Object.values(m.fins).join(', ') || 'aucune'}\nSuccès : ${Object.keys(m.succes).join(', ')}\nDerniers choix :\n${m.journal.slice(-40).map(j => '- ' + j.s + ' → ' + j.c).join('\n')}\nMes remarques :\n${m.notes}`;
  }

  function terminer() {
    const a = book.scenes[run.st.scene].actions.find(x => x.type === 'fin');
    run.meta.fins[a.id] = a.titre; sauver();
    vue.innerHTML = `<figure>${Art.scene(book.scenes[run.st.scene].decor)}</figure><article><h2>Fin : ${esc(a.titre)}</h2>
      <p class="centre">${Object.keys(run.meta.fins).length} fin(s) sur ${book.fins} · ${run.meta.morts} mort(s) · niveau ${run.st.niveau}</p>
      <h3>Tes remarques pour le prochain tome</h3><textarea id="remarques">${esc(run.meta.notes)}</textarea>
      <div class="rangee"><button data-ui="copier">Copier le rapport pour Claude</button></div>
      <div class="choix">${run.check ? '<button data-ui="veilleuse">Revenir à la dernière veilleuse</button>' : ''}<button data-neuf="${book.id}">Recommencer (en gardant les Échos)</button><button data-ui="biblio">Bibliothèque</button></div></article>`;
    scrollTo(0, 0);
  }

  /* ---------- Grimoire ---------- */
  function ouvrir(html) { $('#panneau').innerHTML = html; $('#voile').hidden = false; }
  function fermer() { $('#voile').hidden = true; }
  function grimoire(onglet) {
    const s = run.st, m = run.meta; let c = '';
    if (onglet === 'sac') c = Object.entries(s.objets).map(([k, n]) => { const o = book.objets[k] || { nom: k, d: '' }; return `<div class="ligne"><span>${esc(o.nom)}${n > 1 ? ' ×' + n : ''}<span class="petit">${esc(o.d)}</span></span>${k === 'tonique' && !run.combat ? '<button data-ui="boire">Boire</button>' : ''}</div>`; }).join('') || '<p>Vide. Comme ta ligne au Registre.</p>';
    else if (onglet === 'codex') c = Object.keys(m.codex).map(k => `<h3>${esc(book.codex[k].t)}</h3><p>${md(book.codex[k].d)}</p>`).join('') || '<p>Rien encore.</p>';
    else if (onglet === 'succes') c = Object.entries(book.succes).map(([k, v]) => `<div class="ligne"><span>${m.succes[k] ? '🏅 ' + esc(v.t) + `<span class="petit">${esc(v.d)}</span>` : '🔒 ???'}</span></div>`).join('');
    else if (onglet === 'journal') c = m.journal.slice(-30).reverse().map(j => `<div class="ligne"><span><span class="petit">${md(j.s)}</span>${md(j.c)}</span></div>`).join('') || '<p>Aucun choix.</p>';
    else if (onglet === 'notes') c = `<textarea id="remarques" placeholder="Ce qui te plaît, t'ennuie, un bug…">${esc(m.notes)}</textarea><div class="rangee"><button data-ui="copier">Copier le rapport pour Claude</button></div>`;
    else if (onglet === 'options') c = `<div class="rangee"><button data-ui="moins">A−</button><button data-ui="plus">A+</button></div><div class="rangee">${run.check && !run.combat ? '<button data-ui="veilleuse">Revenir à la veilleuse</button>' : ''}<button data-ui="biblio">Bibliothèque</button><button data-ui="effacer">Effacer ce tome (tout)</button></div>`;
    else {
      const stat = (k, n, d) => `<div class="ligne"><span>${n}<span class="petit">${d}</span></span><span>${s[k]} ${s.points && !run.combat ? `<button data-point="${k}">+</button>` : ''}</span></div>`;
      c = `<p><b>${s.classe ? esc(book.classes[s.classe].nom) : 'Sans voie'}</b> · niveau ${s.niveau} · ${s.xp}/${E.seuil(s.niveau)} XP</p>` + stat('vigueur', 'Vigueur', 'Frapper, parer, forcer') + stat('adresse', 'Adresse', 'Feinter, esquiver, se glisser') + stat('esprit', 'Esprit', 'Comprendre, convaincre, raturer') +
        (s.points ? `<p class="petit">${s.points} point(s) à répartir.</p>` : '') + `<p class="petit">Morts : ${m.morts}</p><h3>En combat</h3><p class="petit">Coup lourd → esquive. Coup vif → parade. Garde → feinte. Incantation → frappe.</p>`;
    }
    const tabs = [['perso', 'Âme'], ['sac', 'Sac'], ['codex', 'Codex'], ['succes', 'Succès'], ['journal', 'Journal'], ['notes', 'Notes'], ['options', '⚙']];
    ouvrir(`<div class="onglets">${tabs.map(([k, n]) => `<button data-onglet="${k}" class="${(onglet || 'perso') === k ? 'on' : ''}">${n}</button>`).join('')}<button data-ui="fermer">✕</button></div>${c}`);
  }

  function note(k, t) {
    const d = document.createElement('div'); d.className = 'note ' + k; d.textContent = t; $('#notes').append(d); setTimeout(() => d.remove(), 3400);
    Son.fx(k === 'niveau' || k === 'succes' ? 'niveau' : k === 'mal' ? 'mal' : 'note');
  }

  const taille = d => { memoire.taille = Math.max(15, Math.min(24, (memoire.taille || 18) + d)); document.documentElement.style.setProperty('--taille', memoire.taille + 'px'); sauver(); };

  const ui = {
    menu: () => { sauver(); accueil(); }, biblio: () => { fermer(); sauver(); accueil(); }, fermer,
    grimoire: () => grimoire('perso'),
    son: () => { $('#btnSon').textContent = Son.bascule() ? '🔊' : '🔇'; },
    revenir: () => afficher(true),
    veilleuse: () => { if (!confirm('Revenir à la veilleuse ? Cela ne compte pas comme une mort.')) return; run.st = E.clone(run.check); fermer(); const s = book.scenes[run.st.scene]; run.view = { blocs: s.blocs.map((b, i) => E.test(b.cond, run.st, run.meta) ? i : -1).filter(i => i >= 0), dejaVu: true }; run.combat = null; sauver(); afficher(true); },
    boire: () => { if (!run.st.objets.tonique) return; if (!--run.st.objets.tonique) delete run.st.objets.tonique; run.st.pv = Math.min(run.st.pvmax, run.st.pv + 14); sauver(); jauges(); grimoire('sac'); },
    moins: () => taille(-1), plus: () => taille(1),
    effacer: () => { if (!confirm('Effacer définitivement ce tome (partie, Échos, fins) ?')) return; delete memoire[book.id]; book = run = null; fermer(); sauver(); accueil(); },
    copier: () => { const t = rapport(); navigator.clipboard.writeText(t).then(() => note('succes', 'Rapport copié : colle-le à Claude'), () => ouvrir(`<textarea>${esc(t)}</textarea><div class="rangee"><button data-ui="fermer">Fermer</button></div>`)); },
    lier: async () => {
      const code = $('#code').value.trim();
      if (code.length < 8) return note('mal', 'Au moins 8 caractères');
      try {
        const cle = await hacher(code);
        try { await tirer(cle, confirm('OK : reprendre la partie en ligne (si elle existe).\nAnnuler : garder celle de cet appareil si elle est plus récente.')); }
        catch (e) { if (!/Aucune/.test(e.message)) throw e; }
        memoire.cle = cle; sauver(); accueil(); note('succes', 'Synchronisation active');
      } catch (e) { note('mal', 'Synchro impossible : ' + e.message); }
    }
  };

  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if (d.ui) ui[d.ui]();
    else if (d.jouer) jouer(d.jouer);
    else if (d.neuf) { if (confirm('Recommencer ce tome depuis le début ?')) jouer(d.neuf, true); }
    else if (d.choix !== undefined) choisir(+d.choix);
    else if ('saisie' in d) repondre();
    else if ('combat' in d) commencer();
    else if ('mort' in d) mourir((run.st.pv > 0 && book.scenes[run.st.scene].actions.find(a => a.type === 'mort') || { texte: 'Une blessure de trop. Personne n\'a noté laquelle.' }).texte);
    else if ('fin' in d) terminer();
    else if (d.action) agir(d.action);
    else if (d.onglet) grimoire(d.onglet);
    else if (d.point && run.st.points) { run.st.points--; run.st[d.point]++; sauver(); jauges(); grimoire('perso'); }
  });
  document.addEventListener('input', e => { if (e.target.id === 'remarques') { run.meta.notes = e.target.value; sauver(); } });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'saisie') repondre(); if (e.key === 'Escape') fermer(); });

  (async () => {
    if (memoire.taille) document.documentElement.style.setProperty('--taille', memoire.taille + 'px');
    try { biblio = await fichier('books/index.json', true); } catch (e) { vue.textContent = 'Bibliothèque introuvable : ' + e.message; return; }
    if (memoire.cle) await tirer(memoire.cle).catch(() => { });
    accueil();
  })();
})();
