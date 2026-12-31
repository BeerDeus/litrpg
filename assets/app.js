/* Interface : titre, lecture au toucher, fouille, combat, menus, sauvegarde. */
import { Monde } from './3d/monde.js';

const E = window.Engine, Son = window.Son, $ = s => document.querySelector(s), vue = $('#vue'), corps = document.body;
const BASE = 'books/zone-blanche/', CLE = 'zone-blanche-v1';
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/* typographie : apostrophes, points de suspension, espaces insécables */
const typo = t => t.replace(/'/g, '’').replace(/\.\.\./g, '…').replace(/« /g, '«\u00a0').replace(/ »/g, '\u00a0»').replace(/ ([?!;])/g, '\u202f$1').replace(/ :/g, '\u00a0:').replace(/(\d) (?=(\d{3}\b|€|mana|PV))/g, '$1\u202f');
const md = t => esc(typo(String(t))).replace(/\{nom\}/g, esc(run?.st.nom || 'toi')).replace(/\*([^*]+)\*/g, '<em>$1</em>');
const COUL = { 'Inès': '#8fb4ff', 'Yanis': '#ffab7a', 'Mado': '#ffc46a', 'Théo': '#9fe08a', 'Bertrand': '#ffe9b8', 'Le Commis': '#b8a4ff' };
let book = null, run = null, memoire = lire(), timerSync = 0;
let file = [], etat = '', verrou = 0; /* etat : titre | texte | choix | combat | mort | carton */

function lire() { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch (e) { return {}; } }
const metaNeuve = () => ({ morts: 0, echos: {}, notes: '', remarques: '', lu: {} });
function sauver() {
  if (run) memoire.partie = { st: run.st, check: run.check, start: run.start, view: run.view, combat: run.combat, son: run.son, decor: run.decor, meta: run.meta };
  memoire.maj = Date.now();
  try { localStorage.setItem(CLE, JSON.stringify(memoire)); } catch (e) { }
  if (memoire.cle) { clearTimeout(timerSync); timerSync = setTimeout(envoyer, 1500); }
}
async function api(body) { const r = await fetch('save.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), j = await r.json(); if (!r.ok) throw new Error(j.erreur || r.status); return j; }
function envoyer() { const { cle, ...d } = memoire; return api({ action: 'ecrire', cle, donnees: d }).catch(() => note('mal', 'Synchro impossible, partie gardée sur cet appareil')); }
async function tirer(cle, force) { const { donnees } = await api({ action: 'lire', cle }); if (force || (donnees.maj || 0) > (memoire.maj || 0)) { memoire = { ...donnees, cle }; localStorage.setItem(CLE, JSON.stringify(memoire)); return true; } return false; }
async function hacher(code) { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('zoneblanche:' + code)); return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join(''); }

/* ---------- Chargement par épisode ---------- */
const fichier = async (u, json) => { const r = await fetch(BASE + u, { cache: 'no-cache' }); if (!r.ok) throw new Error(u + ' : ' + r.status); return json ? r.json() : r.text(); };
const numero = id => +(/^e(\d+)_/.exec(id || '') || [0, 1])[1];
const charges = {};
const assurer = id => { const n = numero(id), ep = book.episodes[n - 1]; if (!ep) return Promise.reject(new Error('épisode ' + n + ' absent')); return charges[n] || (charges[n] = Promise.all(ep.fichiers.map(f => fichier(f))).then(l => l.forEach(t => E.parse(t, book.scenes))).catch(e => { delete charges[n]; throw e; })); };

/* ---------- Titre ---------- */
const mode = (...c) => { corps.className = c.join(' '); };
function accueil() {
  sauver(); run = null; etat = 'titre'; mode('titre'); $('#barre').hidden = true; Monde.neutre(); Monde.mode('lecture'); Monde.perso(); Monde.cacher(); Monde.decor('france'); Son.ambiance('titre');
  const p = memoire.partie, ep = p && book.episodes[numero(p.st.scene) - 1];
  vue.innerHTML = `<div class="accueil"><h1>Zone <span>blanche</span></h1><p>${p ? `Épisode ${numero(p.st.scene)} · ${esc(ep ? ep.titre : '')}` : esc(book.synopsis)}</p>
    <div class="choix">${p ? '<button class="fort" data-ui="reprendre">Reprendre</button>' : '<button class="fort" data-ui="nouvelle">Commencer</button>'}</div>
    <div class="rang" style="margin-top:9px">${p ? '<button class="btn" data-ui="recommencer">Recommencer</button>' : ''}<button class="btn" data-ui="reglages">Réglages</button><button class="btn" data-ui="son">Son : ${Son.actif ? 'oui' : 'non'}</button></div></div>`;
}
async function lancer(neuve) {
  if (memoire.son && !Son.actif) Son.bascule();
  const s = memoire.partie;
  run = s && !neuve ? { ...s, meta: Object.assign(metaNeuve(), s.meta) } : { st: E.newState(book.debut), check: null, start: book.debut, meta: Object.assign(metaNeuve(), neuve && s ? { notes: '' } : {}) };
  if (!run.st.vu[run.start] && !run.st.objets.badge) { run.st.or = book.argent; book.depart.forEach(o => { run.st.objets[o] = 1; if (E.EMPL.includes(book.objets[o].type)) run.st.equip[book.objets[o].type] = o; }); }
  try { await assurer(run.st.scene); if (run.check) await assurer(run.check.scene); } catch (e) { return panne(e); }
  $('#barre').hidden = false;
  if (!run.view || !book.scenes[run.st.scene]) return aller(book.scenes[run.st.scene] ? run.st.scene : run.check?.scene || book.debut);
  if (run.view.n !== book.scenes[run.st.scene].blocs.length) vueSeuil(); /* le texte a été retouché depuis la sauvegarde */
  afficher(false);
}
const panne = e => { mode(); vue.innerHTML = `<div class="flux"><p>Le chargement a échoué (${esc(e.message)}). Vérifie ta connexion.</p><div class="choix"><button class="fort" data-ui="recharger">Réessayer</button></div></div>`; };

/* ---------- Lecture ---------- */
const etat3d = () => ({ flags: run.st.flags, cendre: run.meta.morts, nom: run.st.nom });
async function aller(id) {
  try { await assurer(id); } catch (e) { return panne(e); }
  const r = E.enter(id, run, book);
  run.meta.lu[r.scene.id] = 1; run.view = { blocs: r.blocs.map(b => r.scene.blocs.indexOf(b)), n: r.scene.blocs.length }; run.combat = null;
  run.butin = r.notes.filter(n => n.k === 'obj');
  sauver(); afficher(true);
  r.notes.filter(n => n.k !== 'obj').forEach((n, i) => setTimeout(() => { note(n.k, n.t); if (/^Niveau/.test(n.t)) Monde.fx('niveau'); }, 300 + i * 450));
}
function jauges() {
  const s = run.st, j = (c, n, v, m) => `<div class="jauge ${c}"><span><span>${n}</span><span>${v}/${m}</span></span><b><i style="width:${100 * v / m}%"></i></b></div>`;
  $('#jauges').innerHTML = j('', 'PV', s.pv, s.pvmax) + (s.niveau ? j('m', 'Mana', s.mana, s.manamax) : ''); $('#btnSon').classList.toggle('on', !!Son.actif);
}
const HTML = b => ({
  p: () => `<p>${md(b.text)}</p>`, sys: () => `<div class="sys">${md(b.text)}</div>`, pale: () => `<p class="pale">${md(b.text)}</p>`,
  dit: () => `<div class="dit${b.qui === 'Toi' ? ' toi' : ''}" style="--c:${COUL[b.qui] || '#a9b4d0'}"><b>${esc(b.qui === 'Toi' ? run.st.nom || 'Toi' : b.qui)}</b>${md(b.text)}</div>`,
  sms: () => `<div class="sms${b.qui === 'Toi' ? ' toi' : ''}"><b>${esc(b.qui)}</b>${md(b.text)}</div>`
}[b.type] || (() => ''))();

function effet(t) {
  const [n, ...a] = t.split(/\s+/), r = a.join(' ');
  if (n === 'decor') { run.decor = r; Monde.decor(r); } else if (n === 'perso') Monde.perso(...(r === '-' ? [] : r.split('+'))); else if (n === 'objet') r === '-' ? Monde.cacher() : Monde.montrer(r, etat3d());
  else if (n === 'monstre') { const [id, p] = a; Monde.monstre((book.ennemis[id] || {}).corps || id, (book.ennemis[id] || {}).taille); if (p) Monde.pose(p); } else if (n === 'pose') Monde.pose(r); else if (n === 'son') { run.son = r; Son.ambiance(r); } else if (n === 'bruit') Son.fx(r); else if (n === 'plan') Monde.plan(r || 'normal');
  else Monde.fx(n, a[0]);
}
function ajouter(html, anime = true) {
  const f = vue.querySelector('.flux'), t = document.createElement('div'); t.innerHTML = html; const el = t.firstElementChild; if (!el) return;
  if (anime) el.classList.add('ne'); f.insertBefore(el, f.querySelector('.suite')); if (!corps.classList.contains('pose')) requestAnimationFrame(() => f.scrollTo({ top: f.scrollHeight, behavior: anime ? 'smooth' : 'auto' })); return el;
}
function afficher(neuf) {
  const s = book.scenes[run.st.scene], enFouille = corps.classList.contains('fouille') && s.rythme === 'note' && neuf;
  jauges(); fermer();
  if (run.combat) return combat(true);
  if (s.decor) run.decor = s.decor; if (s.son) run.son = s.son; Son.ambiance(run.son || 'silence');
  if (!enFouille) { mode(s.rythme === 'pose' ? 'pose' : ''); Monde.neutre(); Monde.mode('lecture'); Monde.perso(); Monde.cacher(); } else mode('fouille', 'annot');
  if (run.decor) Monde.decor(run.decor);
  vue.innerHTML = `<div class="flux">${s.titre ? `<h2 class="t">${md(s.titre)}</h2>` : ''}<span class="suite" hidden></span></div>`;
  file = run.view.blocs.map(i => s.blocs[i]).filter(Boolean); etat = 'texte';
  if (s.rythme === 'pose' || !neuf) { let i = 0; while (file.length) { const b = file.shift(); if (b.type === 'fx') { if (neuf || /^(decor|perso|son|monstre|plan)/.test(b.text)) effet(b.text); continue; } if (b.type === 'dit') Monde.parle(b.qui); const el = ajouter(HTML(b), neuf); if (el && neuf) el.style.animationDelay = Math.min(i++ * .16, 2) + 's'; } vue.querySelector('.flux').scrollTop = neuf ? 0 : 1e6; finTexte(); }
  else suite();
}
/* révèle le bloc suivant ; les fenêtres qui s'enchaînent viennent ensemble */
function suite() {
  if (etat !== 'texte') return;
  while (file.length && file[0].type === 'fx') effet(file.shift().text);
  if (file.length) { const b = file.shift(); if (b.type === 'dit') Monde.parle(b.qui); ajouter(HTML(b)); if (b.type === 'sys' || b.type === 'pale') Son.fx('sys'); if (b.type === 'sms') Son.fx('sms'); }
  if (file.every(x => x.type === 'fx')) while (file.length) effet(file.shift().text);
  const m = vue.querySelector('.suite'); if (m) m.hidden = !file.length; if (!file.length) finTexte();
}
function finTexte() {
  const s = book.scenes[run.st.scene], st = run.st, act = t => s.actions.find(a => a.type === t); etat = 'choix'; verrou = Date.now() + 260; vue.querySelector('.suite')?.remove();
  const butin = run.butin || []; run.butin = null;
  butin.forEach(n => { const o = book.objets[n.id] || {}, tr = Monde.actif && Monde.aObjet(n.id); ajouter(`<div class="butin"><div>${esc(o.nom || n.id)}<small>${md(o.d || '')}</small></div>${tr ? `<button class="btn" data-examiner="${n.id}">Prendre en main</button>` : ''}</div>`); Son.fx('note'); });
  if (butin[0] && Monde.aObjet(butin[0].id) && !corps.classList.contains('fouille')) Monde.montrer(butin[0].id, etat3d());
  let h = ''; const mort = st.pv <= 0 ? { texte: 'Une blessure de trop.' } : act('mort');
  if (mort) h = '<button class="fort danger" data-mort>…</button>';
  else if (st.points) h = `<p class="petit">Le Système attend ${st.points} affectation${st.points > 1 ? 's' : ''}.</p>` + E.STATS.map(k => `<button data-point="${k}">${E.NOMS[k]} ${st[k]} → ${st[k] + 1}</button>`).join('');
  else if (st.offre) h = '<p class="petit">Tu n’en garderas qu’une.</p>' + st.offre.map(id => { const c = book.competences[id]; return `<button data-offre="${id}"><b>${esc(c.nom)}</b><br>${esc(c.d)}</button>`; }).join('');
  else if (act('episode')) h = '<button class="fort" data-ui="carton">Fin de l’épisode</button>';
  else if (act('asuivre')) h = '<button class="fort" data-ui="asuivre">Fin de l’épisode</button>';
  else if (act('fin')) h = '<button class="fort" data-ui="asuivre">Fin</button>';
  else if (act('nom')) h = '<input id="saisie" autocomplete="off" maxlength="16" placeholder="Prénom"><button class="fort" data-nom>Signer</button>';
  else if (act('combat')) h = '<button class="fort danger" data-combat>Faire face</button>';
  else {
    if (act('saisie')) h += '<input id="saisie" autocomplete="off" placeholder="Ta réponse"><button class="fort" data-saisie>Valider</button>';
    if (!Monde.actif) s.points.forEach((p, i) => { if (E.test(p.cond, st, run.meta)) h += `<button data-point3d="${i}">${esc(p.id.replace(/_/g, ' '))}</button>`; });
    s.choix.forEach((c, i) => { if (E.test(c.cond, st, run.meta)) h += `<button data-choix="${i}">${md(c.label)}${c.prix ? `<small>${c.prix.toLocaleString('fr-FR')} €</small>` : ''}</button>`; });
  }
  const fouille = s.points.length && !mort && !st.points && !st.offre && Monde.actif;
  if (fouille) attendreDecor(() => { if (etat !== 'choix' || run?.st.scene !== s.id) return; if (Monde.explorable()) { mode('fouille'); aide('regard', 'Glisse pour tourner la tête, touche pour t’approcher.'); vue.querySelectorAll('.flux > :not(.choix):not(.butin)').forEach(x => x.remove()); Monde.mode('fouille'); } });
  ajouter(`<div class="choix">${h}</div>`); if (mort) vue.querySelector('[data-mort]').textContent = 'Tomber';
}
const attendreDecor = f => { let n = 0; const v = () => (Monde.pret(run?.decor) || n++ > 40) ? f() : setTimeout(v, 60); v(); };
Monde.surPoint((nom, x, y) => {
  if (!run || etat === 'combat' || !corps.classList.contains('fouille')) return;
  const o = document.createElement('div'); o.className = 'onde'; o.style.left = x + 'px'; o.style.top = y + 'px'; corps.append(o); setTimeout(() => o.remove(), 520);
  if (corps.classList.contains('annot')) { const s = book.scenes[run.st.scene], c = s.choix.filter(c => E.test(c.cond, run.st, run.meta)); if (etat === 'texte') return suite(); if (c.length === 1 && !c[0].jet && !c[0].prix && !s.actions.length && Date.now() > verrou) return aller(c[0].to); return; }
  const p = nom && book.scenes[run.st.scene].points.find(p => p.id === nom && E.test(p.cond, run.st, run.meta)); if (p) { Son.fx('declic'); aller(p.to); }
});

function choisir(i) {
  const c = book.scenes[run.st.scene].choix[i]; if (c.prix > run.st.or) return note('mal', 'Tu n’as pas cette somme.');
  run.st.or -= c.prix; if (!c.jet) return aller(c.to);
  const d = () => 1 + Math.floor(Math.random() * 6); aller(d() + d() + E.stat(c.jet.stat, run.st, book) >= c.jet.diff ? c.to : c.ko);
}
function repondre() { const a = book.scenes[run.st.scene].actions.find(x => x.type === 'saisie'), v = E.norm($('#saisie').value); if (v) aller(E.repond(a, v, run.meta) ? a.to : a.ko); }
function nommer() { const v = $('#saisie').value.trim().replace(/[^\p{L}\p{M}' -]/gu, '').slice(0, 16); if (!v) return; run.st.nom = v[0].toUpperCase() + v.slice(1); aller(book.scenes[run.st.scene].actions.find(x => x.type === 'nom').to); }

/* ---------- Combat ---------- */
const allure = r => r > .8 ? 'Intact' : r > .55 ? 'Entamé' : r > .28 ? 'Blessé' : 'Au bord de la chute';
function commencer() { const a = book.scenes[run.st.scene].actions.find(x => x.type === 'combat'), { e, ...f } = E.startFight(a.ennemi, book); run.combat = { ...f, log: [], to: a.to, fuite: a.fuite }; sauver(); combat(true); }
function combat(entree) {
  const c = run.combat, e = book.ennemis[c.id], s = run.st; etat = 'combat'; mode('combat'); jauges();
  if (entree) { if (run.decor) Monde.decor(run.decor); attendreDecor(() => { if (!run?.combat) return; Monde.neutre(); Monde.cacher(); Monde.perso(); Monde.mode('combat'); Monde.monstre(e.corps || c.id, e.taille); Monde.pose(c.intent.type); }); Son.ambiance('combat'); } else Monde.pose(c.intent.type);
  const b = (a, n, x = '', cl = '') => `<button class="btn ${cl}" data-action="${a}" ${x}>${n}</button>`;
  vue.innerHTML = `<div class="flux"><div class="adv"><b>${esc(e.nom)}</b><span>${allure(c.pv / e.pv)}</span></div><p class="geste">${md(c.intent.tell)}</p><div class="coups">${b('frapper', 'Frapper')}${b('feinter', 'Feinter')}${b('parer', 'Parer')}${b('esquiver', 'Esquiver')}
    ${s.actives.map(k => { const q = book.competences[k], r = (c.recharge || {})[k] || 0; return b('comp:' + k, `${esc(q.nom)}<small>${r ? 'dans ' + r : q.mana + ' mana'}</small>`, r || s.mana < q.mana ? 'disabled' : '', 'c'); }).join('')}
    ${Object.keys(s.objets).filter(k => (book.objets[k] || {}).type === 'conso').map(k => b('objet:' + k, `${esc(book.objets[k].nom)}<small>× ${s.objets[k]}</small>`)).join('')}${c.fuite ? b('fuir', 'Fuir') : ''}</div><div class="log">${c.log.map(esc).join('<br>')}</div></div>`;
}
let occupe = false;
async function agir(action) {
  if (occupe || !run.combat) return; const c = run.combat, f = { ...c, e: book.ennemis[c.id] }, r = E.turn(f, action, run.st, book); if (r.refus) return note('', r.log[0]);
  occupe = true; const { e, ...reste } = f; Object.assign(c, reste, { log: r.log }); vue.querySelectorAll('.coups button').forEach(b => b.disabled = true); vue.querySelector('.log').innerHTML = r.log.map(esc).join('<br>');
  const comp = action.startsWith('comp:') && book.competences[action.slice(5)]; Son.fx(comp ? 'competence' : r.deal ? 'coup' : 'parade');
  /* l'issue est enregistrée avant l'animation : recharger la page ne relance pas les dés */
  let puis; if (r.lose) { E.die(run); puis = () => mourir(e.epitaphe, true); } else if (r.fled) puis = () => aller(c.fuite); else if (r.win) puis = () => { E.apply({ op: 'xp', args: [String(e.xp)] }, run.st, run.meta, '', book).forEach((n, i) => setTimeout(() => note(n.k, n.t), 200 + i * 400)); aller(c.to); };
  if (r.lose) { run.combat = null; vueSeuil(); } else if (r.win || r.fled) run.combat = { ...c, fini: 1 }; if (!r.win && !r.fled) sauver();
  if (r.take) setTimeout(() => { Son.fx('mal'); if (!r.lose) jauges(); }, r.deal ? 500 : 170); else jauges();
  await Monde.echange({ deal: r.deal, take: r.take, couleur: comp?.couleur, meurt: r.win }); if (r.win) Son.fx('victoire'); occupe = false; if (!run) return;
  if (puis) { if (r.win || r.fled) run.combat = null; return puis(); } combat();
}
function vueSeuil() { const s = book.scenes[run.st.scene]; run.view = { blocs: s.blocs.map((b, i) => E.test(b.cond, run.st, run.meta) ? i : -1).filter(i => i >= 0), n: s.blocs.length }; run.butin = null; run.decor = s.decor || run.decor; }
function mourir(texte, deja) {
  if (!deja) { E.die(run); vueSeuil(); } run.combat = null; sauver(); etat = 'mort'; mode('mort'); Son.ambiance('silence'); Son.fx('mort'); Monde.fx('rouge'); Monde.fx('gris'); Monde.fx('coeur', 2);
  const n = run.meta.morts, m = book.morts[Math.min(n, book.morts.length) - 1];
  vue.innerHTML = `<div class="flux"><h1>Tu es mort</h1><p class="ne">${md(texte || '')}</p>${m.map((t, i) => `<div class="sys ne" style="animation-delay:${.9 + i * .7}s">${md(t)}</div>`).join('')}<div class="choix ne" style="animation-delay:${1.2 + m.length * .7}s"><button class="fort danger" data-ui="revenir">Rouvrir les yeux</button></div></div>`;
}

/* ---------- Fin d'épisode ---------- */
function carton() {
  const s = book.scenes[run.st.scene], to = s.actions.find(a => a.type === 'episode').to, n = numero(to), ep = book.episodes[n - 1]; etat = 'carton'; mode('titre'); Monde.cacher(); Monde.perso(); Son.fx('cloche');
  vue.innerHTML = `<div class="accueil"><div class="carton ne"><div class="n">Épisode ${n}</div><h1>${esc(ep.titre)}</h1></div><div class="choix"><button class="fort" data-vers="${to}">Continuer</button><button data-ui="titre">S’arrêter là pour l’instant</button></div></div>`;
}
function rapport() { const m = run.meta, s = run.st; return `RAPPORT DE LECTURE : Zone blanche\nÉpisode ${numero(s.scene)} · morts : ${m.morts} · niveau ${s.niveau} · rang ${s.rang || '—'}\nÉtat (codé, pour Claude) : ${btoa(unescape(encodeURIComponent(JSON.stringify({ f: Object.keys(s.flags), v: s.vars, o: Object.keys(s.objets), c: s.comps }))))}\nMes remarques :\n${m.remarques}`; }
function asuivre() {
  etat = 'carton'; mode('titre'); Monde.cacher(); Monde.perso(); Monde.decor('france'); Son.ambiance('titre');
  vue.innerHTML = `<div class="accueil"><div class="carton bas ne"><div class="n">À suivre</div><h1>La suite arrive</h1><p>Ta partie est gardée. Le prochain épisode reprendra exactement ici.</p></div><h2 class="t" style="margin-bottom:.5em">Ce qui t’a plu, ennuyé, frustré</h2><textarea id="remarques">${esc(run.meta.remarques)}</textarea><div class="choix"><button class="fort" data-ui="copier">Copier le rapport pour Claude</button><button data-ui="titre">Retour au titre</button></div></div>`;
}

/* ---------- Menus ---------- */
function ouvrir(html) { $('#panneau').innerHTML = html; $('#voile').hidden = false; }
function fermer() { $('#voile').hidden = true; }
let onglet = 'sac';
function menu(o = onglet) {
  if (!run) return reglages(); const s = run.st; if (!s.niveau && (o === 'statut' || o === 'comp')) o = 'sac'; onglet = o; const S = k => { const v = E.stat(k, s, book); return `${v}${v !== s[k] ? ` <small>+${v - s[k]}</small>` : ''}`; };
  const T = {
    statut: () => `<div class="fiche"><div><h3>${esc(s.nom)} Vidal</h3><span class="petit">Niveau ${s.niveau} · ${s.xp}/${E.seuil(s.niveau)} XP</span></div><span class="r">${s.rang || '–'}</span></div>` + [['PV', `${s.pv}/${s.pvmax}`], ['Mana', `${s.mana}/${s.manamax}`], ...E.STATS.map(k => [E.NOMS[k], S(k)])].map(([a, b]) => `<div class="ligne"><span>${a}</span><span class="val">${b}</span></div>`).join('') + (s.titres.length ? '<h4>Titres</h4>' + s.titres.map(t => `<div class="ligne"><span>${esc(book.titres[t].nom)}<small>${esc(book.titres[t].d)}</small></span></div>`).join('') : ''),
    comp: () => `<p class="petit">Trois à la fois.</p>` + s.comps.map(k => { const c = book.competences[k], a = s.actives.includes(k); return `<div class="ligne"><span>${esc(c.nom)}<small>${esc(c.d)}</small><small>${c.mana} mana${c.recharge ? ` · repos ${c.recharge}` : ''}</small></span>${run.combat ? '' : `<button class="btn ${a ? 'fort' : ''}" data-active="${k}">${a ? 'Prête' : 'Préparer'}</button>`}</div>`; }).join(''),
    sac: () => `<div class="ligne"><span>Argent</span><span class="val">${s.or.toLocaleString('fr-FR')} €</span></div>` + Object.entries(s.objets).map(([k, n]) => { const q = book.objets[k] || { nom: k, d: '' }, p = E.EMPL.includes(q.type), bt = []; if (Monde.actif && Monde.aObjet(k) && !run.combat) bt.push(`<button class="btn" data-examiner="${k}">Prendre en main</button>`); if (p && !run.combat) bt.push(`<button class="btn ${s.equip[q.type] === k ? 'fort' : ''}" data-porter="${k}">${s.equip[q.type] === k ? 'Porté' : 'Porter'}</button>`); if (q.type === 'conso' && q.soin && !run.combat) bt.push(`<button class="btn" data-boire="${k}">Utiliser</button>`); return `<div class="ligne"><span>${esc(q.nom)}${n > 1 ? ' × ' + n : ''}<small>${md(q.d)}</small></span><span>${bt.join(' ')}</span></div>`; }).join(''),
    carnet: () => `<textarea id="carnet" placeholder="Rien n’est noté à ta place.">${esc(run.meta.notes)}</textarea>`, reglages: () => htmlReglages()
  };
  const O = [...(s.niveau ? [['statut', 'Statut'], ['comp', 'Capacités']] : []), ['sac', 'Sac'], ['carnet', 'Carnet'], ['reglages', 'Réglages']];
  ouvrir(`<div class="onglets">${O.map(([k, n]) => `<button data-onglet="${k}" class="${o === k ? 'on' : ''}">${n}</button>`).join('')}<button data-ui="fermer" aria-label="Fermer">✕</button></div>${T[o]()}`);
}
const htmlReglages = () => `<div class="reg"><h4>Texte</h4><div class="rang"><button class="btn" data-ui="moins">Plus petit</button><button class="btn" data-ui="plus">Plus grand</button></div>
  <h4>Qualité 3D</h4><div class="rang">${['Légère', 'Moyenne', 'Haute'].map((n, i) => `<button class="btn ${Monde.actif && Monde.qualite() === i ? 'fort' : ''}" data-qualite="${i}">${n}</button>`).join('')}</div>
  <h4>Retrouver ta partie sur un autre appareil</h4><p class="petit">Choisis un code secret d’au moins 8 caractères, puis entre le même ailleurs.${memoire.cle ? ' Synchronisation active.' : ''}</p><input id="code" type="password" placeholder="Code secret" autocomplete="off"><button class="btn" data-ui="lier">Activer</button>
  ${run ? `<h4>Tes remarques pour la suite</h4><textarea id="remarques">${esc(run.meta.remarques)}</textarea><button class="btn" data-ui="copier">Copier le rapport pour Claude</button><button class="btn" data-ui="titre">Retour au titre</button>` : ''}</div>`;
function reglages() { ouvrir(`<div class="onglets"><button class="on" data-ui="rien">Réglages</button><button data-ui="fermer">✕</button></div>${htmlReglages()}`); }

function examiner(id) {
  const o = book.objets[id] || {}; if (!Monde.examiner(id, etat3d(), evenement)) return; corps.classList.add('examen');
  $('#examen').innerHTML = `<b>${esc(o.nom || id)}</b><button class="btn" data-ui="poser">Reposer</button>`; $('#examen').hidden = false; aide('main', 'Glisse pour tourner, écarte deux doigts pour voir de près.');
}
/* un objet manipulé peut changer la partie (meta.evenements : liste d'effets) */
function evenement(n) {
  const l = (book.evenements || {})[n]; if (!l || !run || run.st.done['ev#' + n]) return; run.st.done['ev#' + n] = 1;
  l.forEach(t => { const [op, ...args] = t.split(' '); E.apply({ op, args }, run.st, run.meta, '', book).forEach((x, i) => setTimeout(() => note(x.k, x.k === 'obj' ? 'Dans ton sac : ' + x.t : x.t), 400 + i * 400)); }); sauver();
}
function poser() { Monde.poser(); corps.classList.remove('examen'); $('#examen').hidden = true; if (!$('#voile').hidden) return menu(); if (etat === 'choix') { vue.querySelector('.choix')?.remove(); vue.querySelectorAll('.butin').forEach(x => x.remove()); run.butin = null; finTexte(); } }

function note(k, t) { const d = document.createElement('div'); d.className = 'note ' + k; d.textContent = t; $('#notes').append(d); setTimeout(() => d.remove(), 3000); Son.fx(k === 'niveau' ? 'niveau' : k === 'mal' ? 'mal' : 'note'); if (run && etat !== 'combat') jauges(); }
/* gestes de l'interface, dits une seule fois */
function aide(k, t) { const v = memoire.aides = memoire.aides || {}; if (v[k]) return; v[k] = 1; const d = document.createElement('div'); d.className = 'aide'; d.textContent = t; corps.append(d); setTimeout(() => d.remove(), 5000); }
const tailleTexte = d => { memoire.taille = Math.max(15, Math.min(25, (memoire.taille || 18) + d)); document.documentElement.style.setProperty('--taille', memoire.taille + 'px'); sauver(); };
const ui = {
  rien() { }, recharger: () => location.reload(), titre: () => { fermer(); accueil(); }, fermer, menu: () => menu(), reglages, poser, carton, asuivre,
  reprendre: () => lancer(false), nouvelle: () => lancer(true), recommencer: () => { if (confirm('Tout recommencer depuis le premier épisode ? Ta partie actuelle sera effacée.')) lancer(true); },
  son: () => { memoire.son = Son.bascule(); sauver(); if (etat === 'titre') accueil(); else jauges(); }, revenir: () => { Monde.neutre(); afficher(false); }, moins: () => tailleTexte(-1), plus: () => tailleTexte(1),
  copier: () => { const t = rapport(); navigator.clipboard.writeText(t).then(() => note('niveau', 'Rapport copié'), () => ouvrir(`<div class="onglets"><button data-ui="fermer">Fermer</button></div><textarea style="min-height:50dvh">${esc(t)}</textarea>`)); },
  lier: async () => { const code = $('#code').value.trim(); if (code.length < 8) return note('mal', 'Au moins 8 caractères'); try { const cle = await hacher(code); let prise = false; try { prise = await tirer(cle, !memoire.partie || confirm('Reprendre la partie déjà en ligne sous ce code, s’il y en a une ?\nAnnuler : la plus récente des deux est gardée.')); } catch (e) { if (!/Aucune/.test(e.message)) throw e; } memoire.cle = cle; if (prise) { run = null; localStorage.setItem(CLE, JSON.stringify(memoire)); fermer(); accueil(); } else { sauver(); fermer(); } note('niveau', 'Synchronisation active'); } catch (e) { note('mal', 'Synchro impossible : ' + e.message); } }
};
document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) { if (e.target.id === 'voile') return fermer(); if (etat === 'texte' && !e.target.closest('#voile,input,textarea') && !corps.classList.contains('examen') && !(corps.classList.contains('fouille') && e.target.id === 'scene3d')) suite(); return; }
  const d = b.dataset; if (vue.contains(b) && etat === 'choix' && Date.now() < verrou) return;
  if (d.ui) ui[d.ui](); else if (d.examiner) examiner(d.examiner); else if (d.onglet) menu(d.onglet); else if (d.qualite) { Monde.qualite(+d.qualite); run ? menu() : reglages(); }
  else if (d.choix !== undefined) choisir(+d.choix); else if (d.point3d !== undefined) aller(book.scenes[run.st.scene].points[+d.point3d].to); else if ('saisie' in d) repondre(); else if ('nom' in d) nommer(); else if ('combat' in d) commencer(); else if (d.action) agir(d.action); else if (d.vers) aller(d.vers);
  else if ('mort' in d) mourir((run.st.pv > 0 && book.scenes[run.st.scene].actions.find(a => a.type === 'mort') || { texte: 'Une blessure de trop.' }).texte);
  else if (d.point && run.st.points) { run.st.points--; run.st[d.point]++; if (d.point === 'volonte') { run.st.manamax++; run.st.mana++; } if (d.point === 'force') { run.st.pvmax += 2; run.st.pv += 2; } sauver(); jauges(); Son.fx('note'); vue.querySelector('.choix').remove(); finTexte(); }
  else if (d.offre && run.st.offre) { E.apprendre(d.offre, run.st); run.st.offre = null; sauver(); Son.fx('niveau'); vue.querySelector('.choix').remove(); finTexte(); }
  else if (d.active) { const a = run.st.actives, i = a.indexOf(d.active); if (i >= 0) a.splice(i, 1); else { if (a.length >= 3) return note('', 'Trois à la fois.'); a.push(d.active); } sauver(); menu(); }
  else if (d.porter) { const o = book.objets[d.porter]; run.st.equip[o.type] = run.st.equip[o.type] === d.porter ? '' : d.porter; sauver(); menu(); }
  else if (d.boire) { const o = book.objets[d.boire]; if (!run.st.objets[d.boire] || run.st.pv >= run.st.pvmax) return note('', 'Pas besoin.'); if (!--run.st.objets[d.boire]) delete run.st.objets[d.boire]; run.st.pv = Math.min(run.st.pvmax, run.st.pv + o.soin); sauver(); jauges(); menu(); }
});
document.addEventListener('input', e => { const c = { carnet: 'notes', remarques: 'remarques' }[e.target.id]; if (c && run) { run.meta[c] = e.target.value; sauver(); } });
document.addEventListener('keydown', e => { if (e.target.matches('textarea')) return; if (e.key === 'Enter' && e.target.id === 'saisie') { const n = book.scenes[run.st.scene].actions.some(a => a.type === 'nom'); n ? nommer() : repondre(); } else if (e.key === 'Escape') { corps.classList.contains('examen') ? poser() : fermer(); } else if ((e.key === ' ' || e.key === 'Enter') && !e.target.matches('button,input') && etat === 'texte') { e.preventDefault(); suite(); } });

(async () => {
  if (memoire.taille) document.documentElement.style.setProperty('--taille', memoire.taille + 'px');
  try { book = await fichier('meta.json', true); book.scenes = {}; } catch (e) { return panne(e); }
  await Monde.init($('#scene3d')); if (memoire.cle) await tirer(memoire.cle).catch(() => { }); accueil();
  if (location.hostname === 'localhost') window.ZB = { aller, suite, get etat() { return etat; }, get run() { return run; }, book };
})();
