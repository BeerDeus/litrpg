/* Interface : bibliothèque, lecture, dés, combat, grimoire, sauvegarde. */
(function () {
  'use strict';
  const E = window.Engine, $ = s => document.querySelector(s), vue = $('#vue');
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const md = t => esc(t).replace(/\*([^*]+)\*/g, '<em>$1</em>');
  const CLE = 'registres-v1';
  let biblio = [], book = null, run = null, memoire = lire(), timerSync = 0;

  function lire() { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch (e) { return {}; } }
  const metaNeuve = () => ({ morts: 0, echos: {}, codex: {}, succes: {}, fins: {}, notes: '', remarques: '' });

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
    apartes = r.notes.filter(n => n.k === 'codex' || (n.k === 'obj' && n.d));
    run.meta.lu[r.scene.id] = 1;
    run.view = { blocs: r.blocs.map(b => r.scene.blocs.indexOf(b)), dejaVu };
    run.combat = null;
    sauver(); afficher(true);
    r.notes.filter(n => !apartes.includes(n)).forEach((n, i) => setTimeout(() => note(n.k, n.t), 250 + i * 450));
  }

  /* Aucun rappel à l'écran : ce qui change passe une fois, le reste est dans la tête du lecteur (ou dans son carnet). */
  let apartes = [];
  const allure = r => r > .75 ? '' : r > .5 ? 'Des marques apparaissent.' : r > .25 ? 'L\'assaut se fait moins sûr.' : 'Cela chancelle.';

  function jauges() {
    const s = run.st;
    $('#jauges').innerHTML = `<span class="jauge">❤<b><i style="width:${100 * s.pv / s.pvmax}%"></i></b>${s.pv}/${s.pvmax}</span>
      <span class="jauge encre">✒<b><i style="width:${100 * s.encre / s.encremax}%"></i></b>${s.encre}/${s.encremax}</span><span>🪙 ${s.or}</span><span>Niv. ${s.niveau}</span>`;
  }

  function afficher(haut) {
    const s = book.scenes[run.st.scene];
    jauges(); Son.ambiance(s.son || run.son); if (s.son) run.son = s.son;
    if (run.combat) return combat();
    const mort = run.st.pv <= 0 ? { texte: 'Une blessure de trop. Personne n\'a noté laquelle.' } : s.actions.find(a => a.type === 'mort'), fin = s.actions.find(a => a.type === 'fin'),
      cbt = s.actions.find(a => a.type === 'combat'), saisie = s.actions.find(a => a.type === 'saisie');
    const blocs = run.view.blocs.map(i => s.blocs[i]).filter(Boolean);
    let html = (s.decor ? `<figure>${Art.scene(s.decor)}</figure>` : '') + '<article>' + (s.titre ? `<h2>${md(s.titre)}</h2>` : '') +
      blocs.map((b, i) => b.type === 'sys' ? `<div class="sys" style="animation-delay:${i * .18}s">${md(b.text)}</div>` : `<p style="animation-delay:${i * .18}s">${md(b.text)}</p>`).join('') +
      apartes.map(n => `<div class="sys"><b>${esc(n.t)}</b>${n.d ? '<br>' + md(n.d) : ''}</div>`).join('');
    html += '<div class="choix">';
    const st = run.st;
    if (!mort && st.points) {
      html += '<p class="petit centre">Quelque chose s\'affermit en toi.</p>' + [['vigueur', 'Vigueur'], ['adresse', 'Adresse'], ['esprit', 'Esprit']].map(([k, n]) => `<button data-point="${k}">${n} : ${st[k]} → ${st[k] + 1}</button>`).join('');
    } else if (mort) html += `<button class="principal" data-mort>…</button>`;
    else if (fin) html += `<button class="principal" data-fin>Clore le registre</button>`;
    else if (cbt) html += `<button class="principal" data-combat>⚔ Combattre : ${esc(book.ennemis[cbt.ennemi].nom)}</button>`;
    else {
      if (saisie) html += `<input id="saisie" autocomplete="off" autocapitalize="characters" placeholder="Écris ta réponse…"><button class="principal" data-saisie>Inscrire</button>`;
      s.choix.forEach((c, i) => {
        if (!E.test(c.cond, run.st, run.meta)) return;
        const cout = c.prix ? `<small>${c.prix} sous</small>` : '';
        html += `<button data-choix="${i}">${md(c.label)}${cout}</button>`;
      });
    }
    vue.innerHTML = html + '</div></article>';
    const m = vue.querySelector('[data-mort]'); if (m) m.textContent = 'Et le noir se referme…';
    if (haut) scrollTo({ top: 0 });
  }

  function choisir(i) {
    const s = book.scenes[run.st.scene], c = s.choix[i];
    if (c.prix > run.st.or) return note('mal', 'Tu fouilles tes poches : pas assez.');
    run.st.or -= c.prix;
    if (!c.jet) return aller(c.to);
    const a = 1 + Math.floor(Math.random() * 6), b = 1 + Math.floor(Math.random() * 6), total = a + b + run.st[c.jet.stat], ok = total >= c.jet.diff;
    /* le résultat est appliqué et sauvegardé avant l'animation : pas de relance en rechargeant */
    const cible = ok ? c.to : c.ko;
    aller(cible);
    Son.fx('de');
    ouvrir(`<div class="des">${'⚀⚁⚂⚃⚄⚅'[a - 1]}${'⚀⚁⚂⚃⚄⚅'[b - 1]}</div><h2>${ok ? 'Réussite' : 'Échec'}</h2><div class="choix"><button class="principal" data-ui="fermer">Continuer</button></div>`);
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
    const b = (a, n) => `<button data-action="${a}">${n}</button>`;
    jauges();
    vue.innerHTML = `<figure id="ennemi">${Art.ennemi(e.art)}</figure><div class="combat"><h2>${esc(e.nom)}</h2>
      <p class="centre petit">${allure(c.pv / e.pv)}</p>
      <p class="intention">${esc(c.intent.tell)}</p>
      <div class="actions">${b('frapper', 'Frapper')}${b('feinter', 'Feinter')}${b('parer', 'Parer')}${b('esquiver', 'Esquiver')}
      ${s.classe ? b('talent', talent) : ''}${s.objets.tonique ? b('potion', 'Tonique ×' + s.objets.tonique) : ''}${s.objets.sel ? b('sel', 'Sel béni ×' + s.objets.sel) : ''}${c.fuite ? b('fuir', 'Fuir') : ''}</div>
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
    E.die(run); apartes = [];
    const gagne = id => E.apply({ op: 'succes', args: [id] }, run.st, run.meta, '', book).forEach(n => note(n.k, n.t));
    gagne('mort1'); if (run.meta.morts >= 10) gagne('mort10');
    Son.fx('mort');
    /* on repart de la veilleuse : la scène est réaffichée sans réappliquer ses effets */
    const s = book.scenes[run.st.scene];
    run.view = { blocs: s.blocs.map((b, i) => E.test(b.cond, run.st, run.meta) ? i : -1).filter(i => i >= 0), dejaVu: true };
    run.combat = null; sauver();
    vue.innerHTML = `<div class="mort"><h2>Tu es mort</h2><p><em>${esc(texte || '')}</em></p><div class="sys">Mort n° ${run.meta.morts}. La veilleuse se souvient de toi. Tes Échos restent gravés, le reste est repris.</div>
      <div class="choix"><button class="principal" data-ui="revenir">Rouvrir les yeux</button></div></div>`;
    scrollTo(0, 0);
  }

  function rapport() {
    const m = run.meta;
    return `RAPPORT DE LECTURE — ${book.titre}\nMorts : ${m.morts} · Niveau ${run.st.niveau} · Voie : ${run.st.classe}\nFins : ${Object.values(m.fins).join(', ') || 'aucune'}\nSuccès : ${Object.keys(m.succes).join(', ')}\nMes remarques :\n${m.remarques}`;
  }

  function terminer() {
    const a = book.scenes[run.st.scene].actions.find(x => x.type === 'fin');
    run.meta.fins[a.id] = a.titre; sauver();
    vue.innerHTML = `<figure>${Art.scene(book.scenes[run.st.scene].decor)}</figure><article><h2>Fin : ${esc(a.titre)}</h2>
      <p class="centre">${Object.keys(run.meta.fins).length} fin(s) sur ${book.fins} · ${run.meta.morts} mort(s) · niveau ${run.st.niveau}</p>
      <h3>Tes remarques pour le prochain tome</h3><textarea id="remarques">${esc(run.meta.remarques)}</textarea>
      <div class="rangee"><button data-ui="copier">Copier le rapport pour Claude</button></div>
      <div class="choix">${run.check ? '<button data-ui="veilleuse">Revenir à la dernière veilleuse</button>' : ''}<button data-neuf="${book.id}">Recommencer (en gardant les Échos)</button><button data-ui="biblio">Bibliothèque</button></div></article>`;
    scrollTo(0, 0);
  }

  /* ---------- Grimoire ---------- */
  function ouvrir(html) { $('#panneau').innerHTML = html; $('#voile').hidden = false; }
  function fermer() { $('#voile').hidden = true; }
  function grimoire(onglet = 'perso') {
    const m = run.meta, s = run.st;
    const stat = (k, n) => `<div class="ligne"><span>${n}</span><span>${s[k]}</span></div>`;
    const perso = () => `<p><b>${s.classe ? esc(book.classes[s.classe].nom) : 'Sans voie'}</b> · niveau ${s.niveau} · ${s.xp}/${E.seuil(s.niveau)} XP</p>` +
      `<div class="ligne"><span>PV</span><span>${s.pv}/${s.pvmax}</span></div><div class="ligne"><span>Encre</span><span>${s.encre}/${s.encremax}</span></div>` +
      stat('vigueur', 'Vigueur') + stat('adresse', 'Adresse') + stat('esprit', 'Esprit') + stat('or', 'Sous') + `<p class="petit">Morts : ${m.morts}</p>`;
    const sac = () => Object.entries(s.objets).map(([k, n]) => { const o = book.objets[k] || { nom: k, d: '' }; return `<div class="ligne"><span>${esc(o.nom)}${n > 1 ? ' ×' + n : ''}<span class="petit">${esc(o.d)}</span></span>${k === 'tonique' && !run.combat ? '<button data-ui="boire">Boire</button>' : ''}</div>`; }).join('') || '<p>Vide. Comme ta ligne au Registre.</p>';
    const c = onglet === 'perso' ? perso() : onglet === 'sac' ? sac() : onglet === 'options'
      ? `<div class="rangee"><button data-ui="moins">A−</button><button data-ui="plus">A+</button></div><div class="rangee">${run.check && !run.combat ? '<button data-ui="veilleuse">Revenir à la veilleuse</button>' : ''}<button data-ui="biblio">Bibliothèque</button><button data-ui="effacer">Effacer ce tome (tout)</button></div><h3>Pour le prochain tome</h3><textarea id="remarques">${esc(m.remarques)}</textarea><div class="rangee"><button data-ui="copier">Copier le rapport pour Claude</button></div>`
      : `<textarea id="carnet" style="min-height:55vh">${esc(m.notes)}</textarea>`;
    ouvrir(`<div class="onglets">${[['perso', 'Âme'], ['sac', 'Sac'], ['carnet', 'Carnet'], ['options', '⚙']].map(([k, n]) => `<button data-onglet="${k}" class="${onglet === k ? 'on' : ''}">${n}</button>`).join('')}<button data-ui="fermer">✕</button></div>${c}`);
  }

  function note(k, t) {
    const d = document.createElement('div'); d.className = 'note ' + k; d.textContent = t; $('#notes').append(d); setTimeout(() => d.remove(), 3400);
    Son.fx(k === 'niveau' || k === 'succes' ? 'niveau' : k === 'mal' ? 'mal' : 'note');
  }

  const taille = d => { memoire.taille = Math.max(15, Math.min(24, (memoire.taille || 18) + d)); document.documentElement.style.setProperty('--taille', memoire.taille + 'px'); sauver(); };

  const ui = {
    menu: () => { sauver(); accueil(); }, biblio: () => { fermer(); sauver(); accueil(); }, fermer,
    grimoire: () => grimoire(),
    boire: () => { if (!run.st.objets.tonique) return; if (!--run.st.objets.tonique) delete run.st.objets.tonique; run.st.pv = Math.min(run.st.pvmax, run.st.pv + 14); sauver(); jauges(); grimoire('sac'); },
    son: () => { $('#btnSon').textContent = Son.bascule() ? '🔊' : '🔇'; },
    revenir: () => afficher(true),
    veilleuse: () => { if (!confirm('Revenir à la veilleuse ? Cela ne compte pas comme une mort.')) return; run.st = E.clone(run.check); fermer(); const s = book.scenes[run.st.scene]; run.view = { blocs: s.blocs.map((b, i) => E.test(b.cond, run.st, run.meta) ? i : -1).filter(i => i >= 0), dejaVu: true }; run.combat = null; sauver(); afficher(true); },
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
    else if (d.point && run.st.points) { run.st.points--; run.st[d.point]++; sauver(); afficher(false); }
  });
  document.addEventListener('input', e => { const champ = { carnet: 'notes', remarques: 'remarques' }[e.target.id]; if (champ && run) { run.meta[champ] = e.target.value; sauver(); } });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'saisie') repondre(); if (e.key === 'Escape') fermer(); });

  (async () => {
    if (memoire.taille) document.documentElement.style.setProperty('--taille', memoire.taille + 'px');
    try { biblio = await fichier('books/index.json', true); } catch (e) { vue.textContent = 'Bibliothèque introuvable : ' + e.message; return; }
    if (memoire.cle) await tirer(memoire.cle).catch(() => { });
    accueil();
  })();
})();
